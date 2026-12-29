import * as T from 'three';
const mat=(color,roughness=.8,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
export function makeDemo(catalog){
  const root=new T.Group();
  const material={stone:mat(0xe4ddcd),slab:mat(0xb5b0a5),dark:mat(0x444c4b),glass:mat(0x769ca3,.24,.25),wood:mat(0xa78862),grass:mat(0x79866b),soil:mat(0x9c9b8d),white:mat(0xf8f5eb),plant:mat(0x536e4a),trunk:mat(0x6a5140)};
  const boxGeo=new T.BoxGeometry(1,1,1);
  function box(parent,x,y,z,w,h,d,m){const obj=new T.Mesh(boxGeo,m);obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.castShadow=true;obj.receiveShadow=true;parent.add(obj);return obj;}
  box(root,0,-.3,0,31,.6,25,material.soil);
  box(root,0,.03,0,28,.06,22,material.grass);
  box(root,0,.09,0,24,.12,18,material.slab);
  // Four independent units around a circulation core; purely conceptual dimensions.
  for(const f of catalog.floors){
    const floor=new T.Group();floor.name=f.node;floor.position.y=f.level*3.25+.25;root.add(floor);
    box(floor,0,.13,0,21,.26,15,material.stone);
    box(floor,0,1.5,0,1.8,2.7,14,material.dark);
    box(floor,0,1.5,0,19,2.7,1.3,material.dark);
    const units=catalog.units.filter(u=>u.floorId===f.id);
    for(const [i,u] of units.entries()){
      const x=i%2?5.25:-5.25,z=i<2?3.9:-3.9,s=z>0?1:-1,side=x>0?1:-1;
      const group=new T.Group();group.name=u.node;group.position.set(x,0,z);floor.add(group);
      box(group,0,.28,0,8.5,.24,6.1,material.wood);
      box(group,0,1.54,-s*3.02,8.5,2.5,.18,material.stone);
      box(group,-side*4.18,1.54,0,.18,2.5,6.1,material.stone);
      // Recessed glazing and masonry columns on both external faces.
      for(let j=0;j<3;j++){
        const xx=-2.8+j*2.8;
        box(group,xx,1.52,s*3.03,2.22,2.34,.12,material.glass);
        box(group,xx-1.25,1.54,s*3.12,.34,2.5,.34,material.stone);
        box(group,xx,1.52,s*3.13,.045,2.34,.07,material.dark);
      }
      for(let j=0;j<2;j++){const zz=-1.52+j*3.04;box(group,side*4.23,1.53,zz,.12,2.3,2.5,material.glass);box(group,side*4.3,1.55,zz-1.45,.32,2.5,.28,material.stone);}
      box(group,0,2.89,s*3.12,8.7,.28,.35,material.stone);
      box(group,side*4.27,2.89,0,.35,.28,6.3,material.stone);
      box(group,0,.28,s*4.02,7.8,.22,1.85,material.slab);
      box(group,0,.94,s*4.87,7.8,.98,.08,material.glass);
      box(group,0,1.45,s*4.87,7.8,.06,.10,material.dark);
      for(const xx of [-3.88,0,3.88])box(group,xx,.94,s*4.87,.06,1.05,.08,material.dark);
      // Interior partitions and furniture are deliberately schematic.
      box(group,-.8,1.2,-s*.75,.13,1.9,4.0,material.white);
      box(group,2.4,.63,-s*1.35,2.2,.65,1.7,material.white);
      box(group,-2.5,.62,s*1.4,2.1,.55,.92,material.white);
      box(group,-2.5,.95,s*1.78,2.1,.3,.2,material.white);
      box(group,-2.4,.66,s*.1,1.3,.55,.7,material.wood);
      box(group,2.5,.84,s*1.4,1.6,.1,.8,material.wood);
    }
    box(floor,0,3.05,0,21,.25,15,material.stone);
  }
  const last=root.children.find(n=>n.name===catalog.floors.at(-1).node);
  box(last,0,3.35,0,20.5,.3,14.4,material.slab);
  box(last,0,3.68,0,4,.65,3,material.dark);
  for(const [x,z] of [[-13,-8],[-13,0],[-13,8],[13,-8],[13,0],[13,8],[-7,-10],[7,-10]]){
    box(root,x,.9,z,.22,1.8,.22,material.trunk);
    const crown=new T.Mesh(new T.IcosahedronGeometry(1.15,1),material.plant);crown.position.set(x,2.05,z);crown.scale.y=1.35;crown.castShadow=true;root.add(crown);
  }
  return root;
}
