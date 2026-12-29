import {layoutFor} from './layout.mjs';
const NS='http://www.w3.org/2000/svg';
const colors={bed:'#e6dfd0',bath:'#d4e0df',hall:'#f2eee4',living:'#e4d7bd',kitchen:'#d9ddd1',terrace:'#d5d9c8'};
function svgNode(tag,attrs={},text){
  const n=document.createElementNS(NS,tag);
  for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value);
  if(text!==undefined)n.textContent=text;
  return n;
}
export function makePlan(unit,selected,onRoom){
  const l=layoutFor(unit.rooms),scale=42,margin=35,px=x=>x*scale+margin,pz=z=>z*scale+margin;
  const svg=svgNode('svg',{viewBox:'0 0 '+(l.w*scale+margin*2)+' '+((l.d+1.78)*scale+margin*2),role:'group','aria-label':'Plano conceptual interactivo de '+unit.ref,class:'architectural-plan'});
  const rect=(parent,x,z,w,d,attrs={})=>parent.append(svgNode('rect',{x:px(x),y:pz(z),width:w*scale,height:d*scale,...attrs}));
  const line=(parent,x1,z1,x2,z2,attrs={})=>parent.append(svgNode('line',{x1:px(x1),y1:pz(z1),x2:px(x2),y2:pz(z2),...attrs}));
  const label=(parent,x,z,text,attrs={})=>parent.append(svgNode('text',{x:px(x),y:pz(z),'text-anchor':'middle','font-size':10,fill:'#2b3630',...attrs},text));
  function furniture(parent,f){
    const {x,z,w,d,kind}=f;
    const stroke='#716a5c',ink={stroke,'stroke-width':.9,fill:'#f6f1e7',rx:2};
    const sub=(a,b,c,e,style={})=>rect(parent,x+a*w,z+b*d,c*w,e*d,{...ink,...style});
    sub(0,0,1,1,{fill:kind==='kitchen'||kind==='vanity'?'#f7f6f0':kind==='wardrobe'||kind==='media'||kind==='console'?'#c5ad8b':'#f6f1e7'});
    if(kind==='bed'){
      sub(.08,.09,.38,.22);sub(.54,.09,.38,.22);sub(.05,.40,.90,.54,{fill:'#bdcabb'});
    }else if(kind==='sofa'){
      sub(.08,.12,.38,.66);sub(.54,.12,.38,.66);sub(.06,.79,.88,.17,{fill:'#d0c3b0'});
    }else if(kind==='dining'){
      sub(.22,.20,.56,.60,{fill:'#c5ad8b'});for(const a of [.04,.77])for(const b of [.08,.66])sub(a,b,.19,.25);
    }else if(kind==='kitchen'){
      sub(.15,.13,.70,.22,{fill:'#aebcb8'});sub(.15,.59,.70,.21,{fill:'#515956'});for(const a of [.30,.66])for(const b of [.64,.75])parent.append(svgNode('circle',{cx:px(x+a*w),cy:pz(z+b*d),r:2,fill:'#dadbd5'}));
    }else if(kind==='toilet'){
      parent.append(svgNode('ellipse',{cx:px(x+w*.5),cy:pz(z+d*.62),rx:w*scale*.28,ry:d*scale*.26,fill:'#c9d6d3',stroke,'stroke-width':.7}));
    }else if(kind==='shower'){sub(.12,.12,.76,.76,{fill:'#dbe5e1'});}
    else if(kind==='vanity'){sub(.12,.18,.76,.65,{fill:'#dbe5e1'});}
    else if(kind==='planter'){sub(.10,.10,.80,.80,{fill:'#82967b'});}
  }
  for(const r of l.spaces){
    const active=selected===r.id;
    const room=svgNode('g',{class:'plan-room'+(active?' is-selected':''),'data-plan-room':r.id,role:'button',tabindex:'0','aria-label':r.label+', '+r.area.toLocaleString('es-ES')+' metros cuadrados conceptuales','aria-pressed':String(active)});
    rect(room,r.x,r.z,r.w,r.d,{class:'room-fill',fill:active?'#e4c997':colors[r.kind],stroke:'#b6b9ad','stroke-width':.7});
    // Furniture and labels are pointer-transparent; the entire room is selectable.
    const symbols=svgNode('g',{'pointer-events':'none','aria-hidden':'true'});
    for(const f of r.furniture)furniture(symbols,f);
    const ly=r.kind==='hall'?r.z+r.d*.52:r.z+r.d*.53;
    const lx=r.x+r.w*.5;
    label(symbols,lx,ly,r.label,{'font-weight':'600','font-size':r.w<2?8:10,stroke:'#faf8f1','stroke-width':3,'paint-order':'stroke'});
    if(r.kind!=='hall')label(symbols,lx,ly+.27,r.area.toLocaleString('es-ES',{maximumFractionDigits:1})+' m²',{'font-size':9,stroke:'#faf8f1','stroke-width':3,'paint-order':'stroke'});
    room.append(symbols);
    const select=()=>onRoom(r.id);
    room.addEventListener('click',select);
    room.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select();}});
    svg.append(room);
  }
  const walls=svgNode('g',{'pointer-events':'none','aria-hidden':'true'});
  rect(walls,0,0,l.w,l.d,{fill:'none',stroke:'#37433c','stroke-width':5});
  for(const wall of l.walls)line(walls,wall.x1,wall.z1,wall.x2,wall.z2,{stroke:'#37433c','stroke-width':4,'stroke-linecap':'square'});
  for(const door of l.doors){
    line(walls,door.x,door.z,door.x,door.z+door.direction*door.width,{stroke:'#857351','stroke-width':1.7});
    walls.append(svgNode('path',{d:'M '+px(door.x+door.width)+' '+pz(door.z)+' A '+door.width*scale+' '+door.width*scale+' 0 0 '+(door.direction>0?1:0)+' '+px(door.x)+' '+pz(door.z+door.direction*door.width),stroke:'#857351','stroke-width':1,'stroke-dasharray':'3 2',fill:'none'}));
  }
  const dim={stroke:'#707b70','stroke-width':.8};
  line(walls,0,-.38,l.w,-.38,dim);
  for(const x of [0,l.w])line(walls,x,-.50,x,-.26,dim);
  label(walls,l.w/2,-.48,l.w.toLocaleString('es-ES')+' m',{'font-size':11});
  line(walls,-.40,0,-.40,l.d,dim);
  for(const z of [0,l.d])line(walls,-.50,z,-.30,z,dim);
  walls.append(svgNode('text',{x:px(-.55),y:pz(l.d/2),transform:'rotate(-90 '+px(-.55)+' '+pz(l.d/2)+')','text-anchor':'middle','font-size':11,fill:'#58615b'},l.d.toLocaleString('es-ES')+' m'));
  svg.append(walls);
  return svg;
}
