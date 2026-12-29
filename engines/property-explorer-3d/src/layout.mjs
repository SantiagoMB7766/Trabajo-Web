// Original synthetic apartment types. All coordinates are local X/Z metres;
// areas are nominal conceptual footprints, not certified usable surfaces.
const item=(kind,x,z,w,d)=>({kind,x,z,w,d});
function furnish(r){
  const {x,z,w,d,kind}=r;
  const at=(k,dx,dz,fw,fd)=>item(k,x+dx,z+dz,fw,fd);
  switch(kind){
    case 'bed':return [
      at('bed',(w-1.42)/2,.22,1.42,2.0),
      at('nightstand',.14,.28,.40,.42),
      at('wardrobe',.12,d-.56,Math.min(w-.24,1.65),.44)
    ];
    case 'bath':return [
      at('shower',.13,.14,Math.min(1.05,w-.26),1.04),
      at('vanity',w-.63,d-.79,.49,.65),
      at('toilet',w-.76,.26,.58,.67)
    ];
    case 'living':return [
      at('sofa',.17,d-.91,Math.min(2.42,w*.50),.76),
      at('coffee',.56,d-1.71,1.02,.52),
      at('media',.19,.13,Math.min(1.8,w*.42),.34),
      at('dining',w-1.45,.78,1.2,.82)
    ];
    case 'kitchen':return [
      at('kitchen',w-.67,.13,.54,d-.26)
    ];
    case 'hall':return [at('console',.17,.12,.88,.25)];
    case 'terrace':return [at('outdoor',.46,.36,1.28,.72),at('planter',w-.82,.13,.65,.38)];
    default:return [];
  }
}
export function layoutFor(rooms) {
  if (rooms !== 2 && rooms !== 3) throw Error('Tipología de demostración no admitida');
  const w=rooms===2?9:10,d=7.4,rear=3.2,hall=1.15,front=rear+hall;
  const a=w*.35,b=w*.70;
  const spaces=[
    {id:'bed1',label:'Dormitorio principal',kind:'bed',x:0,z:0,w:a,d:rear},
    {id:'bed2',label:'Dormitorio 2',kind:'bed',x:a,z:0,w:b-a,d:rear},
    {id:'bath',label:'Baño',kind:'bath',x:b,z:0,w:w-b,d:rear},
    {id:'hall',label:'Distribuidor',kind:'hall',x:0,z:rear,w,d:hall}
  ];
  if(rooms===3){
    const kitchenStart=b-1.7;
    spaces.push(
      {id:'living',label:'Salón-comedor',kind:'living',x:0,z:front,w:kitchenStart,d:d-front},
      {id:'kitchen',label:'Cocina abierta',kind:'kitchen',x:kitchenStart,z:front,w:b-kitchenStart,d:d-front},
      {id:'bed3',label:'Dormitorio 3',kind:'bed',x:b,z:front,w:w-b,d:d-front}
    );
  }else{
    spaces.push(
      {id:'living',label:'Salón-comedor',kind:'living',x:0,z:front,w:b,d:d-front},
      {id:'kitchen',label:'Cocina',kind:'kitchen',x:b,z:front,w:w-b,d:d-front}
    );
  }
  spaces.push({id:'terrace',label:'Terraza',kind:'terrace',x:.325,z:d+.055,w:w-.65,d:1.65,external:true});
  const walls=[],doors=[];
  const h=(z,start,end,door)=>{
    if(door===undefined)walls.push({x1:start,z1:z,x2:end,z2:z});
    else{
      walls.push({x1:start,z1:z,x2:door-.45,z2:z},{x1:door+.45,z1:z,x2:end,z2:z});
      doors.push({x:door-.45,z,width:.9,direction:z===rear?-1:1});
    }
  };
  const v=(x,start,end)=>walls.push({x1:x,z1:start,x2:x,z2:end});
  v(a,0,rear);v(b,0,rear);v(b,front,d);
  h(rear,0,a,a*.55);h(rear,a,b,(a+b)/2);h(rear,b,w,(b+w)/2);
  h(front,0,b,b*.50);h(front,b,w,(b+w)/2);
  for(const r of spaces){r.area=Math.round(r.w*r.d*10)/10;r.furniture=furnish(r);}
  return {w,d,area:Math.round(w*d),spaces,walls,doors};
}
export function roomFor(unit,id){
  if(!unit||![2,3].includes(unit.rooms))return null;
  return layoutFor(unit.rooms).spaces.find(r=>r.id===id)||null;
}
