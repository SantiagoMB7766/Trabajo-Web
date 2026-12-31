"""Offline floor-plan preparation. SVG rooms are exact paths; raster rooms are candidates."""
from pathlib import Path
import argparse,json,re,xml.etree.ElementTree as ET,hashlib

def prepare(source,out,page=0):
 source=Path(source);out=Path(out);out.mkdir(parents=True,exist_ok=False)
 if source.stat().st_size>30*1024*1024:raise ValueError('Plan exceeds 30 MiB')
 suffix=source.suffix.lower();rooms=[];openings=[];issues=['Confirm scale from a known dimension.','Set wall height and review room boundaries, doors and windows.'];width=height=0
 if suffix=='.svg':
  raw=source.read_text(encoding='utf-8')
  if len(raw)>2*1024*1024 or re.search(r'<!DOCTYPE|<!ENTITY',raw,re.I):raise ValueError('Unsupported SVG')
  root=ET.fromstring(raw);view=[float(v) for v in re.split('[ ,]+',root.get('viewBox','0 0 1000 1000').strip())];width,height=view[2:]
  for n in list(root):
   if n.get('data-opening'):
    if n.get('transform'):raise ValueError('Flatten transformed openings')
    openings.append({'kind':n.get('data-opening'),'a':[float(n.get('x1','0')),float(n.get('y1','0'))],'b':[float(n.get('x2','0')),float(n.get('y2','0'))],'bottom':float(n.get('data-bottom','0')),'top':float(n.get('data-top','0'))})
   if 'data-room' not in n.attrib:continue
   if n.get('transform'):raise ValueError('Flatten transformed SVG rooms before importing')
   tag=n.tag.split('}')[-1]
   if tag=='rect':
    x,y,w,h=[float(n.get(k,'0')) for k in ['x','y','width','height']];polygon=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]
   elif tag=='polygon':
    values=[float(v) for v in re.split('[ ,]+',n.get('points','').strip())];polygon=[values[i:i+2] for i in range(0,len(values),2)]
   else:continue
   rooms.append({'id':n.get('data-room'),'label':n.get('data-label',n.get('data-room')),'kind':n.get('data-kind','room'),'polygon':polygon})
  issues.append('Only direct annotated rect/polygon rooms imported. Other SVG geometry was not interpreted.')
 else:
  from PIL import Image,ImageFilter,ImageDraw
  Image.MAX_IMAGE_PIXELS=25000000
  if suffix=='.pdf':
   import fitz
   with fitz.open(source) as document:
    if not 0<=page<len(document):raise ValueError('Page out of range')
    p=document[page];scale=min(2,1800/max(p.rect.width,p.rect.height));pix=p.get_pixmap(matrix=fitz.Matrix(scale,scale),alpha=False)
    image=Image.frombytes('RGB',[pix.width,pix.height],pix.samples)
  elif suffix in ['.png','.jpg','.jpeg','.webp']:
   with Image.open(source) as im:image=im.convert('RGB')
  else:raise ValueError('Use SVG, PDF, PNG, JPG or WebP')
  image.thumbnail((900,900));image.save(out/'plan.png');width,height=image.size
  gray=image.convert('L');wall=gray.point(lambda v:255 if v<120 else 0).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))
  w,h=image.size;pixels=wall.load();seen=bytearray(w*h);candidates=[]
  for y in range(h):
   for x in range(w):
    pos=y*w+x
    if seen[pos] or pixels[x,y]>0:continue
    seen[pos]=1;queue=[(x,y)];points=[];edge=False
    while queue:
     a,b=queue.pop();points.append((a,b));edge|=a==0 or b==0 or a==w-1 or b==h-1
     for nx,ny in [(a-1,b),(a+1,b),(a,b-1),(a,b+1)]:
      if 0<=nx<w and 0<=ny<h and not seen[ny*w+nx] and pixels[nx,ny]==0:seen[ny*w+nx]=1;queue.append((nx,ny))
    if not edge and len(points)>w*h*.006:
     xs,ys=zip(*points);candidates.append((min(xs),min(ys),max(xs),max(ys)))
  draw=ImageDraw.Draw(image)
  for i,(x,y,xx,yy) in enumerate(sorted(candidates,key=lambda b:(b[1],b[0]))[:100]):
   rid='room-'+str(i+1);rooms.append({'id':rid,'label':'Estancia '+str(i+1),'kind':'room','polygon':[[x,y],[xx,y],[xx,yy],[x,yy]],'candidate':True});draw.rectangle((x,y,xx,yy),outline='#167aa8',width=2);draw.text((x+4,y+4),str(i+1),fill='#153c55')
  image.save(out/'candidates.png');issues.append('Raster extraction returns bounding boxes, not reliable architectural outlines. Review every candidate.')
 if not rooms:issues.append('No rooms recognised. Trace their outlines in the draft before building.')
 draft={'version':1,'id':'new-project','title':'Nuevo proyecto','source':'reconstruction','reviewed':False,'metresPerUnit':None,'wallThickness':.14,'sourceFile':source.name,'sourceSHA256':hashlib.sha256(source.read_bytes()).hexdigest(),'issues':issues,'imageSize':[width,height],
 'floors':[{'id':'ground','label':'Planta baja','elevation':0,'height':None}], 'units':[{'id':'home','label':'Vivienda','levels':[{'floorId':'ground','rooms':rooms,'openings':openings}]}]}
 (out/'draft.json').write_text(json.dumps(draft,ensure_ascii=False,indent=2),encoding='utf-8');return draft
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('plan');p.add_argument('--out',required=True);p.add_argument('--page',type=int,default=0);a=p.parse_args()
 d=prepare(a.plan,a.out,a.page);print(len(d['units'][0]['levels'][0]['rooms']),'rooms/candidates. Review draft.json before generating 3D.')
