import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { layoutFor } from './layout.mjs';

const mat=(color,roughness=.8,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
export function makeDemo(catalog){
  const root=new T.Group();
  const M={stone:mat(0xe4ddcd),slab:mat(0xb9b5aa),dark:mat(0x424945),glass:mat(0x769ca3,.24,.22),wood:mat(0xb19570),grass:mat(0x829174),soil:mat(0x9c9b8d),white:mat(0xf8f5eb),plant:mat(0x536e4a),trunk:mat(0x6a5140),cloth:mat(0xc3b7a5),path:mat(0xcdc6b6),asphalt:mat(0x777c78)};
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
      box(inside,0,.29,0,w,.22,d,M.wood);
      // The room geometry and the plan use the same local coordinates.
      for(const wall of layout.walls){const x=(wall.x1+wall.x2)/2,z=(wall.z1+wall.z2)/2,dx=wall.x2-wall.x1,dz=wall.z2-wall.z1;box(inside,X(x),1.25,Z(z),Math.abs(dx)||.13,1.9,Math.abs(dz)||.13,M.white);}
      for(const r of layout.spaces){
        const x=X(r.x+r.w/2),z=Z(r.z+r.d/2);
        if(r.kind==='bed'){
          box(inside,x,.58,z-.2,1.35,.44,1.95,M.cloth);box(inside,x,.85,z-.62,1.2,.11,.45,M.white);
          box(inside,X(r.x+r.w-.28),.93,z,.45,1.1,Math.min(1.7,r.d-.2),M.wood);
          box(inside,x-.95,.53,z-.75,.45,.43,.45,M.wood);
        }else if(r.kind==='living'){
          box(inside,x-1.0,.62,z+.72,2.3,.52,.85,M.cloth);box(inside,x-1.0,.96,z+1.02,2.3,.35,.22,M.cloth);
          box(inside,x-1,.64,z-.25,1.12,.52,.65,M.wood);
          box(inside,x+1.55,.88,z,1.35,.12,.8,M.wood);
          for(const a of [-.57,.57])for(const b of [-.57,.57])box(inside,x+1.55+a,.57,z+b,.4,.48,.4,M.white);
        }else if(r.kind==='bath'){
          box(inside,x-.45,.55,z-.7,.7,.5,1.05,M.white);box(inside,x+.5,.67,z+.4,.65,.7,.5,M.white);
        }else if(r.kind==='kitchen'){
          box(inside,X(r.x+r.w-.35),.76,z,.6,.75,r.d-.3,M.white);box(inside,X(r.x+r.w-.35),1.18,z,.65,.09,r.d-.25,M.dark);
        }
      }
      // Balcony slab and paving stay visible in the cutaway.
      box(deck,0,.29,d/2+.88,w-.65,.24,1.65,M.slab);
      box(shell,0,.94,d/2+1.7,w-.65,1.05,.08,M.glass);
      box(shell,0,1.48,d/2+1.7,w-.65,.055,.10,M.dark);
      for(const x of [-(w-.65)/2,0,(w-.65)/2])box(shell,x,.94,d/2+1.7,.06,1.1,.08,M.dark);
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
      for(const x of [-w*.30,w*.24]){box(deck,x,.56,d/2+1.21,.85,.30,.42,M.dark);box(deck,x,.79,d/2+1.21,.72,.24,.36,M.plant);}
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
