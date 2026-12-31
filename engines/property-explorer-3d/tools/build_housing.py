"""Generate a 2D plan, GLB and housing manifest from a reviewed, calibrated plan."""
from pathlib import Path
import argparse,json,math,struct,re,hashlib,copy,html
ID=re.compile(r'^[a-zA-Z0-9_-]{1,64}$')
def require(ok,message):
 if not ok:raise ValueError(message)
def number(n):return type(n) in (float,int) and math.isfinite(n)
def area(poly):return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(poly,poly[1:]+poly[:1]))/2

def triangles(poly):
 # Ear clipping supports concave simple polygons. Self intersections are rejected below.
 pts=list(poly)
 if area(pts)<0:pts.reverse()
 idx=list(range(len(pts)));out=[]
 def cross(a,b,c):return (b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])
 while len(idx)>3:
  found=False
  for j,b in enumerate(idx):
   a,c=idx[j-1],idx[(j+1)%len(idx)]
   if cross(pts[a],pts[b],pts[c])<=1e-8:continue
   def inside(p):return cross(pts[a],pts[b],p)>=-1e-8 and cross(pts[b],pts[c],p)>=-1e-8 and cross(pts[c],pts[a],p)>=-1e-8
   if any(inside(pts[k]) for k in idx if k not in [a,b,c]):continue
   out.append([a,b,c]);idx.pop(j);found=True;break
  require(found,'Polygon cannot be triangulated')
 out.append(idx);return pts,out

def validate(d):
 require(d.get('version')==1 and d.get('reviewed') is True,'Review the draft before building')
 require(d.get('source') in ['synthetic','reconstruction'],'Unknown provenance')
 require(isinstance(d.get('id'),str) and ID.fullmatch(d['id']),'Invalid project ID')
 require(isinstance(d.get('title'),str) and 0<len(d['title'])<=200,'Invalid title')
 scale=d.get('metresPerUnit');require(number(scale) and 0<scale<=100,'Calibrate metresPerUnit')
 require(number(d.get('wallThickness',.14)) and .05<=d.get('wallThickness',.14)<=1,'Invalid wall thickness')
 floors=d.get('floors');units=d.get('units');require(isinstance(floors,list) and 0<len(floors)<=50 and isinstance(units,list) and 0<len(units)<=100,'Invalid collections')
 ids=set();part_ids=set()
 for f in floors:
  require(isinstance(f.get('id'),str) and ID.fullmatch(f['id']) and len(f['id'])<=58 and f['id'] not in ids,'Invalid floor ID');ids.add(f['id'])
  require(number(f.get('height')) and 1.8<=f['height']<=8 and number(f.get('elevation')) and abs(f['elevation'])<500,'Confirm level heights')
 uid=set()
 for u in units:
  require(isinstance(u.get('id'),str) and ID.fullmatch(u['id']) and u['id'] not in uid,'Invalid home ID');uid.add(u['id']);level_ids=set()
  require(isinstance(u.get('levels'),list) and u['levels'],'Missing levels')
  for l in u['levels']:
   require(l.get('floorId') in ids and l['floorId'] not in level_ids,'Missing or repeated floor');level_ids.add(l['floorId'])
   part=u['id']+'-'+l['floorId'];require(len(part)<=59 and part not in part_ids,'Invalid render part ID');part_ids.add(part)
   rooms=l.get('rooms');require(isinstance(rooms,list) and 0<len(rooms)<=100,'Trace rooms first');rid=set()
   for opening in l.get('openings',[]):
    require(opening.get('kind') in ['door','window'],'Unknown opening')
    for key in ['a','b']:require(isinstance(opening.get(key),list) and len(opening[key])==2 and all(number(v) for v in opening[key]),'Invalid opening coordinates')
    require(number(opening.get('bottom')) and number(opening.get('top')) and 0<=opening['bottom']<opening['top']<=next(f['height'] for f in floors if f['id']==l['floorId']),'Opening height outside level')
   for r in rooms:
    require(isinstance(r.get('id'),str) and ID.fullmatch(r['id']) and r['id'] not in rid,'Invalid room ID');rid.add(r['id'])
    require(isinstance(r.get('label'),str) and 0<len(r['label'])<=200,'Invalid room label')
    p=r.get('polygon');require(isinstance(p,list) and 3<=len(p)<=128 and all(isinstance(v,list) and len(v)==2 and all(number(c) and abs(c*scale)<1000 for c in v) for v in p),'Invalid outline')
    require(abs(area(p))*scale*scale>.2,'Room too small')
    # Reject strict intersections of non-adjacent edges and duplicate points.
    require(len({tuple(v) for v in p})==len(p),'Repeated polygon vertex')
    def turn(a,b,c):return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    for i,(a,b) in enumerate(zip(p,p[1:]+p[:1])):
     for j,(c,e) in enumerate(zip(p,p[1:]+p[:1])):
      if j<=i+1 or i==0 and j==len(p)-1:continue
      require(not (turn(a,b,c)*turn(a,b,e)<0 and turn(c,e,a)*turn(c,e,b)<0),'Self-intersecting outline')
    triangles(p)
 return d

class GLB:
 def __init__(self):
  self.nodes=[];self.meshes=[];self.views=[];self.access=[];self.data=bytearray()
  colors=['e9e5db','c2a887','d4e5e8','f8f6ef','567e8c','8faa8a']
  self.mats=[{'name':str(i),'pbrMetallicRoughness':{'baseColorFactor':[(lambda v:v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4)(int(c[j:j+2],16)/255) for j in [0,2,4]]+[1],'roughnessFactor':.8,'metallicFactor':0}} for i,c in enumerate(colors)]
  verts=[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]]
  self.cubes=[self.mesh(verts,[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[3,7,6],[3,6,2],[0,4,7],[0,7,3],[1,2,6],[1,6,5]],i) for i in range(6)]
 def node(self,name,parent=None,**kw):
  i=len(self.nodes);self.nodes.append(dict(name=name,**kw))
  if parent is not None:self.nodes[parent].setdefault('children',[]).append(i)
  return i
 def accessor(self,raw,typ,count,component,bounds=None):
  while len(self.data)%4:self.data.append(0)
  start=len(self.data);self.data.extend(raw);v=len(self.views);self.views.append({'buffer':0,'byteOffset':start,'byteLength':len(raw)});a={'bufferView':v,'componentType':component,'count':count,'type':typ}
  if bounds:a.update(min=bounds[0],max=bounds[1])
  self.access.append(a);return len(self.access)-1
 def mesh(self,verts,faces,mat):
  # Expand triangles for flat hard normals, with a shared material.
  positions=[];normals=[]
  for tri in faces:
   a,b,c=[verts[i] for i in tri];ab=[b[i]-a[i] for i in range(3)];ac=[c[i]-a[i] for i in range(3)];n=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];length=math.sqrt(sum(v*v for v in n));require(length>1e-12,'Degenerate mesh')
   for v in [a,b,c]:positions.extend(v);normals.extend(x/length for x in n)
  cols=list(zip(*verts));p=self.accessor(struct.pack('<%sf'%len(positions),*positions),'VEC3',len(positions)//3,5126,([min(v) for v in cols],[max(v) for v in cols]));n=self.accessor(struct.pack('<%sf'%len(normals),*normals),'VEC3',len(normals)//3,5126)
  self.meshes.append({'primitives':[{'attributes':{'POSITION':p,'NORMAL':n},'material':mat}]});return len(self.meshes)-1
 def box(self,parent,x,y,z,w,h,d,mat=0,angle=0):
  if min(w,h,d)<=0:return
  return self.node('part_'+str(len(self.nodes)),parent,mesh=self.cubes[mat],translation=[x,y,z],scale=[w,h,d],rotation=[0,math.sin(angle/2),0,math.cos(angle/2)])
 def write(self,path):
  while len(self.data)%4:self.data.append(0)
  obj={'asset':{'version':'2.0'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':self.nodes,'meshes':self.meshes,'materials':self.mats,'buffers':[{'byteLength':len(self.data)}],'bufferViews':self.views,'accessors':self.access}
  text=json.dumps(obj,separators=(',',':')).encode();text+=b' '*((-len(text))%4);blob=self.data
  Path(path).write_bytes(struct.pack('<III',0x46546c67,2,28+len(text)+len(blob))+struct.pack('<II',len(text),0x4e4f534a)+text+struct.pack('<II',len(blob),0x004e4942)+blob)

def build(d,out):
 d=validate(copy.deepcopy(d));out=Path(out);require(not out.exists(),'Output directory already exists');out.mkdir(parents=True)
 g=GLB();root=g.node('project');floor_nodes={};scale=d['metresPerUnit'];thickness=d.get('wallThickness',.14)
 manifest={'version':1,'id':d['id'],'title':d['title'],'source':d['source'],'model':{'path':'model.glb','reviewed':True},'floors':[],'units':[],'note':'Reconstrucción desde plano revisado. Mobiliario ilustrativo.' if d['source']=='reconstruction' else ''}
 for f in d['floors']:
  floor_nodes[f['id']]=g.node('floor_'+f['id'],root,translation=[0,f['elevation'],0]);manifest['floors'].append({'id':f['id'],'node':'floor_'+f['id'],'label':f['label'],'elevation':f['elevation']})
 for u in d['units']:
  unit={'id':u['id'],'label':u['label'],'kind':'unit','levels':[]};manifest['units'].append(unit)
  for l in u['levels']:
   f=next(f for f in d['floors'] if f['id']==l['floorId']);pid=u['id']+'-'+f['id'];part=g.node('home_'+pid,floor_nodes[f['id']]);inside=g.node('inside_'+pid,part);shell=g.node('shell_'+pid,part,extras={'role':'shell'});level={'id':pid,'node':'home_'+pid,'floorId':f['id'],'rooms':[]};unit['levels'].append(level);edges=set()
   for r in l['rooms']:
    polygon=[[x*scale,z*scale] for x,z in r['polygon']];pts,faces=triangles(polygon);room=g.node('room_'+pid+'_'+r['id'],inside,extras={'role':'room','roomId':r['id']})
    # Reverse X/Z winding for an upward-facing floor.
    mesh=g.mesh([[x,.06,z] for x,z in pts],[[c,b,a] for a,b,c in faces],2 if r.get('kind')=='bath' else 1);g.node('floor_surface_'+str(room),room,mesh=mesh)
    level['rooms'].append({'id':r['id'],'label':r['label'],'polygon':polygon,'areaText':str(round(abs(area(polygon)),2))+' m² conceptuales'})
    for a,b in zip(polygon,polygon[1:]+polygon[:1]):
     key=tuple(sorted([tuple(round(v,5) for v in a),tuple(round(v,5) for v in b)]));edges.add(key)
    # Illustration only, placed within the outline bounding box when there is room.
    xs,zs=zip(*polygon);x,z=min(xs),min(zs);w,h=max(xs)-x,max(zs)-z
    rectangular=len(polygon)==4 and len(set(xs))==2 and len(set(zs))==2
    if rectangular and r.get('kind')=='bed' and w>=2.5 and h>=2.5:
     g.box(room,x+w/2,.27,z+1.15,1.5,.42,2.0,1);g.box(room,x+w/2,.54,z+1.15,1.48,.18,1.97,3);g.box(room,x+w/2,.76,z+.2,1.5,.85,.10,1)
    if rectangular and r.get('kind')=='living' and w>=3 and h>=3:
     g.box(room,x+1.35,.35,z+.6,2.3,.55,.88,4);g.box(room,x+1.35,.7,z+.19,2.3,.65,.15,4);g.box(room,x+1.35,.31,z+1.6,1.1,.4,.6,1)
    if rectangular and r.get('kind')=='bath' and w>=1.8 and h>=1.8:g.box(room,x+.62,.09,z+.62,1.1,.09,1.1,3)
   opened=set()
   for a,b in sorted(edges):
    dx,dz=b[0]-a[0],b[1]-a[1];length=math.hypot(dx,dz);angle=-math.atan2(dz,dx)
    intervals=[]
    for oi,opening in enumerate(l.get('openings',[])):
     p=[v*scale for v in opening['a']];q=[v*scale for v in opening['b']]
     if abs(dx*(p[1]-a[1])-dz*(p[0]-a[0]))>1e-5 or abs(dx*(q[1]-a[1])-dz*(q[0]-a[0]))>1e-5:continue
     t1=((p[0]-a[0])*dx+(p[1]-a[1])*dz)/length;t2=((q[0]-a[0])*dx+(q[1]-a[1])*dz)/length;lo,hi=sorted([t1,t2])
     if lo<-.00001 or hi>length+.00001:continue
     require(hi-lo>=.25,'Opening too narrow');intervals.append((max(0,lo),min(length,hi),opening['bottom'],opening['top']));opened.add(oi)
    intervals.sort();require(all(left[1]<=right[0]+1e-6 for left,right in zip(intervals,intervals[1:])),'Overlapping openings')
    breaks=sorted({0,length,*[v for op in intervals for v in op[:2]]})
    for start,end in zip(breaks,breaks[1:]):
     hole=next((op for op in intervals if op[0]<=start+1e-6 and op[1]>=end-1e-6),None)
     for parent,low,high in [(inside,.06,.92),(shell,0,f['height'])]:
      pieces=[(low,high)] if hole is None else [(low,min(high,hole[2])),(max(low,hole[3]),high)]
      for bottom,top in pieces:
       if top<=bottom:continue
       distance=(start+end)/2;g.box(parent,a[0]+dx*distance/length,(bottom+top)/2,a[1]+dz*distance/length,end-start,top-bottom,thickness,0,angle)
   require(len(opened)==len(l.get('openings',[])),'An opening is not on a reviewed wall edge')
   level['openings']=[{**op,'a':[v*scale for v in op['a']],'b':[v*scale for v in op['b']]} for op in l.get('openings',[])]
 for u in manifest['units']:
  for l in u['levels']:
   points=[v for r in l['rooms'] for v in r['polygon']];xs,zs=zip(*points);vx,vz=min(xs)-.3,min(zs)-.3;w,h=max(xs)-vx+.3,max(zs)-vz+.3
   body=''.join('<polygon points="'+ ' '.join(str(x)+','+str(z) for x,z in room['polygon'])+'" fill="#eef6fb" stroke="#153c55" stroke-width=".06"/>' for room in l['rooms'])
   body+=''.join('<line x1="'+str(op['a'][0])+'" y1="'+str(op['a'][1])+'" x2="'+str(op['b'][0])+'" y2="'+str(op['b'][1])+'" stroke="white" stroke-width=".18"/>' for op in l.get('openings',[]))
   svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+str(vx)+' '+str(vz)+' '+str(w)+' '+str(h)+'"><title>'+html.escape(u['label'])+'</title>'+body+'</svg>'
   name='plan-'+l['id']+'.svg';(out/name).write_text(svg,encoding='utf-8');l['document']={'url':name,'label':'Abrir plano de distribución'}
 g.write(out/'model.glb');(out/'project.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
 (out/'provenance.json').write_text(json.dumps({'sourceFile':d.get('sourceFile'),'sourceSHA256':d.get('sourceSHA256'),'reviewed':True,'metresPerUnit':scale,'limitations':['Room outlines and height supplied by the reviewer.','Walls are schematic. Explicit openings are cut; missing doors/windows/ceilings are not inferred.','Furniture is illustrative. No first-person circulation.']},ensure_ascii=False,indent=2),encoding='utf-8')
 return manifest
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('reviewed_json');p.add_argument('--out',required=True);a=p.parse_args();d=json.loads(Path(a.reviewed_json).read_text(encoding='utf-8'));build(d,a.out);print('project.json + model.glb generated. Review geometry before publication.')
