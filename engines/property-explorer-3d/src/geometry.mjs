import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { layoutFor } from './layout.mjs';
import { furnishRoom } from './furniture.mjs';

const mat=(color,roughness=.8,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
export function makeDemo(catalog){
  const root=new T.Group();
  const M={stone:mat(0xe4ddcd),slab:mat(0xb9b5aa),dark:mat(0x424945),glass:mat(0x769ca3,.24,.22),wood:mat(0xb19570),grass:mat(0x829174),soil:mat(0x9c9b8d),white:mat(0xf8f5eb),plant:mat(0x536e4a),trunk:mat(0x6a5140),cloth:mat(0xc3b7a5),path:mat(0xcdc6b6),asphalt:mat(0x777c78),linen:mat(0xede8de),accent:mat(0x768c79),tile:mat(0xb9c6c2,.47),counter:mat(0xe4e0d7,.42),metal:mat(0xa6ada9,.30,.65),screen:mat(0x253436,.35),wall:mat(0xf4f0e7),plank:mat(0xa98b68)};
  const boxGeo=new T.BoxGeometry(1,1,1),crownGeo=new T.IcosahedronGeometry(1,2);
  const sourceGeometries=[boxGeo,crownGeo];
  const group=(parent,name,role)=>{const g=new T.Group();g.name=name;if(role)g.userData.role=role;parent.add(g);return g;};
  function box(parent,x,y,z,w,h,d,m){if(!(w>0&&h>0&&d>0))return;const obj=new T.Mesh(boxGeo,m);obj.position.set(x,y,z);obj.scale.set(w,h,d);parent.add(obj);return obj;}
  function mergeDirect(parent){
    const buckets=new Map();
    for(const obj of [...parent.children]){
      if(!obj.isMesh)continue;
      obj.updateMatrix();
      const bucket=buckets.get(obj.material)||[];bucket.push(obj.geometry.clone().applyMatrix4(obj.matrix));buckets.set(obj.material,bucket);parent.remove(obj);
    }
    for(const [material,parts] of buckets){const geometry=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());if(!geometry)throw Error('No se pudo agrupar geometría');const mesh=new T.Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);}
  }
  const site=group(root,'site','site');
  box(site,0,-.35,0,38,.7,32,M.soil);
  box(site,0,.025,0,35,.05,29,M.grass);
  box(site,0,.08,0,27,.12,22,M.path);
  box(site,0,.12,12,35,.08,2.4,M.asphalt);
  for(let i=0;i<8;i++){box(site,-10.5+i*3,.17,12,1.8,.02,.08,M.white);}
  for(const [x,z,r] of [[-16,-11,1.4],[-16,-3,1.05],[-16,6,1.3],[16,-11,1.25],[16,-2,1.45],[16,7,1.1],[-9,-13,1.15],[9,-13,1.15]]){
    box(site,x,.95,z,.24,1.9,.24,M.trunk);
    const tree=new T.Mesh(crownGeo,M.plant);tree.position.set(x,2.25,z);tree.scale.set(r,r*1.35,r);site.add(tree);
  }
  mergeDirect(site);
  for(const f of catalog.floors){
    const floor=group(root,f.node);floor.position.y=f.level*3.35+.24;
    const structure=group(floor,'structure_'+f.id,'structure');
    box(structure,0,.13,0,24,.26,19.1,M.stone);
    box(structure,0,1.55,0,2.1,2.85,17.4,M.dark);
    box(structure,0,1.55,0,22.2,2.85,1.65,M.dark);
    // Core / stair volumes; separate from individual units.
    box(structure,0,1.52,0,2.4,2.6,2.7,M.slab);
    mergeDirect(structure);
    const units=catalog.units.filter(u=>u.floorId===f.id);
    for(const [i,u] of units.entries()){
      const layout=layoutFor(u.rooms),{w,d}=layout,globalSide=i%2?1:-1,frontSide=i<2?1:-1;
      const unit=group(floor,u.node);unit.position.set(globalSide*(w/2+1.15),0,frontSide*(d/2+.92));if(frontSide<0)unit.rotation.y=Math.PI;
      const localSide=globalSide*frontSide;
      const shell=group(unit,'shell_'+u.id,'shell'), inside=group(unit,'inside_'+u.id,'inside'), deck=group(unit,'deck_'+u.id,'deck');
      const X=x=>x-w/2,Z=z=>z-d/2;
      // Interior structure: shortened cutaway walls, door frames and room groups.
      // Every room surface and furniture footprint is shared with the SVG plan.
      box(inside,0,.24,0,w,.22,d,M.slab);
      for(const wall of layout.walls){
        const x=(wall.x1+wall.x2)/2,z=(wall.z1+wall.z2)/2,dx=wall.x2-wall.x1,dz=wall.z2-wall.z1;
        box(inside,X(x),.89,Z(z),Math.abs(dx)||.13,1.08,Math.abs(dz)||.13,M.wall);
        box(inside,X(x),.43,Z(z),Math.abs(dx)||.155,.10,Math.abs(dz)||.155,M.wood);
      }
      for(const door of layout.doors){
        for(const x of [door.x,door.x+door.width])box(inside,X(x),.87,Z(door.z),.075,1.03,.19,M.wood);
        // Open door leaf. Position is identical to the plan's swing direction.
        box(inside,X(door.x+.025),.85,Z(door.z+door.direction*.42),.055,1.02,.84,M.wood);
      }
      for(const r of layout.spaces){
        const room=group(r.external?deck:inside,'room_'+u.id+'_'+r.id,'room');room.userData.roomId=r.id;
        const material=r.kind==='bath'?M.tile:r.external?M.slab:M.wood;
        box(room,X(r.x+r.w/2),.375,Z(r.z+r.d/2),r.w-.025,.045,r.d-.025,material);
        // Subtle plank joints, or larger tile joints. Merged per room/material.
        const step=r.kind==='bath'||r.external?.58:.24;
        for(let x=r.x+step;x<r.x+r.w-.04;x+=step)box(room,X(x),.400,Z(r.z+r.d/2),.012,.008,r.d-.035,r.kind==='bath'||r.external?M.white:M.plank);
        if(r.kind==='bath'||r.external)for(let z=r.z+step;z<r.z+r.d-.04;z+=step)box(room,X(r.x+r.w/2),.400,Z(z),r.w-.035,.008,.012,M.white);
        furnishRoom(box,room,r,layout,M);mergeDirect(room);
      }
      // Low external boundary makes the isolated cutaway readable.
      box(inside,0,.68,-d/2,w,.65,.15,M.wall);
      box(inside,-w/2,.68,0,.15,.65,d,M.wall);
      box(inside,w/2,.68,0,.15,.65,d,M.wall);
      // Balcony slab and paving stay visible in the cutaway.
      box(deck,0,.29,d/2+.88,w-.65,.24,1.65,M.slab);
      box(deck,0,.94,d/2+1.7,w-.65,1.05,.08,M.glass);
      box(deck,0,1.48,d/2+1.7,w-.65,.055,.10,M.dark);
      for(const x of [-(w-.65)/2,0,(w-.65)/2])box(deck,x,.94,d/2+1.7,.06,1.1,.08,M.dark);
      box(shell,0,1.6,-d/2,w,2.5,.20,M.stone);
      box(shell,-localSide*w/2,1.6,0,.20,2.5,d,M.stone);
      // Deep facade reveals, terraced loggias, frames and vertical brise-soleil.
      for(let j=0;j<3;j++){
        const step=w/3,x=-w/2+step*(j+.5);
        box(shell,x,1.59,d/2,step-.60,2.28,.13,M.glass);
        box(shell,x-step/2+.17,1.59,d/2+.15,.34,2.65,.45,M.stone);
        box(shell,x,1.59,d/2+.09,.045,2.28,.08,M.dark);
        box(shell,x,2.74,d/2+.15,step-.48,.16,.24,M.dark);
        for(let l=0;l<3;l++)box(shell,x+step/2-.37-l*.12,1.65,d/2+.3,.045,2.55,.16,M.wood);
      }
      for(let j=0;j<3;j++){
        const step=d/3,z=-d/2+step*(j+.5);
        box(shell,localSide*w/2,1.59,z,.13,2.26,step-.5,M.glass);
        box(shell,localSide*(w/2+.13),1.59,z-step/2+.15,.38,2.6,.30,M.stone);
        box(shell,localSide*(w/2+.08),1.59,z,.08,2.26,.045,M.dark);
      }
      box(shell,0,2.97,d/2,w,.29,.45,M.stone);
      box(shell,localSide*w/2,2.97,0,.45,.29,d,M.stone);
      // Balcony dividers and planters articulate the repeated floors.
      box(shell,(w-.8)/2,.72,d/2+.88,.18,.74,1.68,M.stone);
      mergeDirect(inside);mergeDirect(shell);mergeDirect(deck);
    }
    const ceiling=group(floor,'ceiling_'+f.id,'ceiling');
    box(ceiling,0,3.15,0,24,.25,19.1,M.stone);mergeDirect(ceiling);
  }
  const top=root.children.find(n=>n.name===catalog.floors.at(-1).node);
  const roof=group(top,'roof','ceiling');
  box(roof,0,3.42,0,23.5,.31,18.6,M.slab);
  for(const z of [-9.18,9.18])box(roof,0,3.92,z,23.5,.70,.2,M.stone);
  for(const x of [-11.68,11.68])box(roof,x,3.92,0,.20,.70,18.4,M.stone);
  box(roof,0,4.0,0,4.2,1.0,3.1,M.dark);
  for(const x of [-8,-4,4,8]){box(roof,x,3.73,-5,2.8,.34,1.6,M.dark);box(roof,x,4.02,-5,2.65,.25,1.45,M.plant);}
  for(const x of [4,8])for(const z of [3,6])box(roof,x,4.46,z,.14,1.8,.14,M.wood);
  for(let j=0;j<7;j++)box(roof,4+j*.66,5.33,4.5,.12,.15,3.4,M.wood);
  mergeDirect(roof);
  sourceGeometries.forEach(g=>g.dispose());
  return root;
}
