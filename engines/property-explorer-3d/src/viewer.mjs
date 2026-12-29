import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeDemo } from './geometry.mjs';
import { fetchGLB,mapNodes } from './glb.mjs';
import { matches } from './state.mjs';

export async function mountViewer(host,catalog,onSelect,onFailure,signal){
  let renderer,controls,root,observer,frame=0,dead=false;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,500);
  const disposers=[];
  const materials=new Set(),geometries=new Set(),textures=new Set();
  function track(r){r.traverse(n=>{if(n.geometry)geometries.add(n.geometry);for(const m of (Array.isArray(n.material)?n.material:n.material?[n.material]:[])){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});}
  function destroy(){if(dead)return;dead=true;cancelAnimationFrame(frame);observer?.disconnect();controls?.dispose();for(const f of disposers.splice(0))f();for(const x of materials)x.dispose();for(const x of geometries)x.dispose();for(const x of textures)x.dispose();renderer?.dispose();renderer?.domElement.remove();}
  try{
    if(signal?.aborted)throw Error('Carga cancelada');
    renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'default'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    renderer.domElement.setAttribute('aria-hidden','true');host.append(renderer.domElement);
    const canvas=renderer.domElement;
    const failure=e=>{e.preventDefault();destroy();onFailure('Contexto gráfico perdido. Puedes seguir utilizando el catálogo.');};
    canvas.addEventListener('webglcontextlost',failure);disposers.push(()=>canvas.removeEventListener('webglcontextlost',failure));
    const hemisphere=new T.HemisphereLight(0xfffaf0,0x89968e,2.1);scene.add(hemisphere);
    const sun=new T.DirectionalLight(0xffe6c6,3);sun.position.set(-20,35,18);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
    if(catalog.modelUrl){const data=await fetchGLB(catalog.modelUrl,signal);root=(await new GLTFLoader().parseAsync(data,'' )).scene;}
    else{if(!catalog.demo)throw Error('Modelo no configurado');root=makeDemo(catalog);}
    track(root);if(dead||signal?.aborted){for(const x of materials)x.dispose();for(const x of geometries)x.dispose();for(const x of textures)x.dispose();throw Error('Carga cancelada');}
    scene.add(root);
    const mapping=mapNodes(root,catalog), bounds=new T.Box3().setFromObject(root), center=bounds.getCenter(new T.Vector3()),radius=bounds.getSize(new T.Vector3()).length()/2;
    if(!Number.isFinite(radius)||radius<.01||radius>1000)throw Error('Dimensiones no admitidas');
    sun.position.copy(center).add(new T.Vector3(-radius,radius*1.8,radius));sun.target.position.copy(center);scene.add(sun.target);
    Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:.1,far:radius*5});sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00015;
    camera.near=Math.max(.01,radius/300);camera.far=radius*20;camera.updateProjectionMatrix();
    controls=new OrbitControls(camera,canvas);controls.enableDamping=false;controls.enablePan=false;controls.minDistance=radius*.6;controls.maxDistance=radius*5;controls.maxPolarAngle=Math.PI*.48;controls.target.copy(center);
    const reset=()=>{camera.position.copy(center).add(new T.Vector3(radius*1.65,radius*1.05,radius*1.65));controls.target.copy(center);controls.update();render();};
    const floorBases=new Map([...mapping.floors].map(([id,node])=>[id,node.position.y]));
    const hitMap=new Map(),unitMats=new Map(),ray=new T.Raycaster(),pointer=new T.Vector2();
    for(const [id,node] of mapping.units){const entries=[];node.traverse(n=>{if(!n.isMesh)return;hitMap.set(n,id);const clone=m=>{const copy=m.clone();materials.add(copy);entries.push({m:copy,base:copy.color?.clone(),opacity:copy.opacity,transparent:copy.transparent,depthWrite:copy.depthWrite});return copy;};n.material=Array.isArray(n.material)?n.material.map(clone):clone(n.material);});unitMats.set(id,entries);}
    let current=null,down=null;
    const statusColors={available:0x7ca58a,reserved:0xc2a06c,sold:0x8e8d88,unknown:0x8e8d88};
    function render(){if(!dead){renderer.render(scene,camera);}}
    const resize=()=>{const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();render();};
    observer=new ResizeObserver(resize);observer.observe(host);controls.addEventListener('change',render);
    const start=e=>{if(e.isPrimary&&e.button===0)down={x:e.clientX,y:e.clientY,id:e.pointerId};else down=null;};
    const end=e=>{if(!down||e.pointerId!==down.id||Math.hypot(e.clientX-down.x,e.clientY-down.y)>6){down=null;return;}down=null;const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);ray.setFromCamera(pointer,camera);const hits=ray.intersectObjects([...hitMap.keys()],false);const hit=hits.find(x=>{const u=catalog.units.find(u=>u.id===hitMap.get(x.object));return u&&current&&matches(u,current)&&mapping.floors.get(u.floorId).visible;});if(hit)onSelect(hitMap.get(hit.object));};
    const cancel=()=>{down=null;};
    for(const [event,fn] of [['pointerdown',start],['pointerup',end],['pointercancel',cancel]]){canvas.addEventListener(event,fn);disposers.push(()=>canvas.removeEventListener(event,fn));}
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    function update(state){
      if(dead)return;current=state;cancelAnimationFrame(frame);
      scene.background=new T.Color(state.night?0x25333d:0xe4e6df);hemisphere.intensity=state.night?.7:2.1;sun.intensity=state.night?.4:3;
      for(const u of catalog.units){const selected=u.id===state.selected,match=matches(u,state);for(const entry of unitMats.get(u.id)){const {m,base,opacity,transparent,depthWrite}=entry;if(base&&m.color)m.color.copy(base).lerp(new T.Color(selected?0xd4a35a:statusColors[u.status]),selected?.65:match&&state.exploded?.3:0);m.opacity=match?opacity:opacity*.19;m.transparent=match?transparent:true;m.depthWrite=match?depthWrite:false;}}
      const starts=new Map([...mapping.floors].map(([id,node])=>[id,node.position.y])),targets=new Map();
      for(const f of catalog.floors){const n=mapping.floors.get(f.id);n.visible=state.floor==='all'||state.floor===f.id;targets.set(f.id,floorBases.get(f.id)+(state.exploded&&state.floor==='all'?(f.level-Math.min(...catalog.floors.map(f=>f.level)))*radius*.10:0));}
      const begin=performance.now();const tick=now=>{if(dead)return;const t=reduced.matches?1:Math.min(1,(now-begin)/320),eased=1-(1-t)**3;for(const [id,n] of mapping.floors)n.position.y=T.MathUtils.lerp(starts.get(id),targets.get(id),eased);render();if(t<1)frame=requestAnimationFrame(tick);};tick(begin);
    }
    reset();resize();
    return {update,reset,rotate(angle){const v=camera.position.clone().sub(controls.target).applyAxisAngle(new T.Vector3(0,1,0),angle);camera.position.copy(controls.target).add(v);controls.update();render();},zoom(factor){const v=camera.position.clone().sub(controls.target);v.setLength(T.MathUtils.clamp(v.length()*factor,controls.minDistance,controls.maxDistance));camera.position.copy(controls.target).add(v);controls.update();render();},destroy};
  }catch(e){destroy();throw e;}
}
