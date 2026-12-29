// Original conceptual layout. Coordinates are local X/Z metres, not legal measurements.
// Every visual representation consumes this same definition.
export function layoutFor(rooms) {
  if (rooms !== 2 && rooms !== 3) throw Error('Tipología de demostración no admitida');
  const w = rooms === 2 ? 9 : 10, d = 7.4, rear = 3.2, hall = 1.15, front = rear+hall;
  const a = w*.35, b = w*.70;
  const spaces = [
    {id:'bed1',label:'Dormitorio 1',kind:'bed',x:0,z:0,w:a,d:rear},
    {id:'bed2',label:'Dormitorio 2',kind:'bed',x:a,z:0,w:b-a,d:rear},
    {id:'bath',label:'Baño',kind:'bath',x:b,z:0,w:w-b,d:rear},
    {id:'hall',label:'Distribuidor',kind:'hall',x:0,z:rear,w,d:hall},
    {id:'living',label:'Salón',kind:'living',x:0,z:front,w:b,d:d-front},
    {id:rooms===3?'bed3':'kitchen',label:rooms===3?'Dormitorio 3':'Cocina',kind:rooms===3?'bed':'kitchen',x:b,z:front,w:w-b,d:d-front}
  ];
  const walls=[];
  const h=(z,start,end,door)=>{if(door===undefined)walls.push({x1:start,z1:z,x2:end,z2:z});else{walls.push({x1:start,z1:z,x2:door-.45,z2:z},{x1:door+.45,z1:z,x2:end,z2:z});}};
  const v=(x,start,end)=>walls.push({x1:x,z1:start,x2:x,z2:end});
  v(a,0,rear);v(b,0,rear);v(b,front,d);
  h(rear,0,a,a*.55);h(rear,a,b,(a+b)/2);h(rear,b,w,(b+w)/2);
  h(front,0,b,b*.50);h(front,b,w,(b+w)/2);
  return {w,d,area:Math.round(w*d),spaces,walls};
}
