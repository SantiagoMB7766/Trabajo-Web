import { Vector3 } from 'three';

// Frame the projected eight corners of a box, not its bounding sphere.
// This keeps the orthographic dollhouse legible on both wide and tall displays.
export function frameOrthographic(camera,bounds,aspect,direction,margin=1.14){
  if(!Number.isFinite(aspect)||aspect<=0||bounds.isEmpty()||!Number.isFinite(margin)||margin<1)throw Error('Encuadre inválido');
  const center=bounds.getCenter(new Vector3()),size=bounds.getSize(new Vector3()),radius=size.length()/2;
  if(!Number.isFinite(radius)||radius<=0||direction.lengthSq()<1e-8)throw Error('Dimensiones de cámara inválidas');
  const distance=Math.max(radius*3,5);
  camera.position.copy(center).addScaledVector(direction.clone().normalize(),distance);
  camera.lookAt(center);camera.updateMatrixWorld(true);
  let halfWidth=0,halfHeight=0;
  for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
    const p=new Vector3(x,y,z).applyMatrix4(camera.matrixWorldInverse);
    halfWidth=Math.max(halfWidth,Math.abs(p.x));halfHeight=Math.max(halfHeight,Math.abs(p.y));
  }
  const half=Math.max(halfHeight,halfWidth/aspect,.01)*margin;
  Object.assign(camera,{left:-half*aspect,right:half*aspect,top:half,bottom:-half,near:.01,far:Math.max(distance+radius*8,100),zoom:1});
  camera.updateProjectionMatrix();
  return {center,radius,distance};
}
