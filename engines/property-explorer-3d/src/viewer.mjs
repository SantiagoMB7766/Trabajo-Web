import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { fetchGLB,mapNodes } from './glb.mjs';
import { matches } from './state.mjs';
import { frameOrthographic } from './camera-fit.mjs';

const statuses={available:0x709a7b,reserved:0xc2a06c,sold:0x8e8d88,unknown:0x8e8d88};
const accent=new T.Color(0x66bce8);
export async function mountViewer(host,catalog,onSelect,onFailure,signal){
  let renderer,controls,root,observer,frame=0,dead=false;
  const scene=new T.Scene(),perspective=new T.PerspectiveCamera(42,1,.1,500),orthographic=new T.OrthographicCamera(-1,1,1,-1,.01,500);
  let camera=perspective,viewportAspect=1;
  const disposers=[],materials=new Set(),geometries=new Set(),textures=new Set();
  function track(r){r.traverse(n=>{if(n.geometry)geometries.add(n.geometry);for(const m of (Array.isArray(n.material)?n.material:n.material?[n.material]:[])){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});}
  function release(){for(const x of materials)x.dispose();for(const x of geometries)x.dispose();for(const x of textures){x.dispose();if(typeof x.source?.data?.close==='function')x.source.data.close();}materials.clear();geometries.clear();textures.clear();}
  const hemisphere=new T.HemisphereLight(0xfffaf0,0x89968e,2.2),sun=new T.DirectionalLight(0xffe6c6,3);
  function destroy(){if(dead)return;dead=true;cancelAnimationFrame(frame);observer?.disconnect();controls?.dispose();for(const f of disposers.splice(0))f();release();sun.shadow.map?.dispose();renderer?.dispose();renderer?.domElement.remove();renderer?.forceContextLoss();}
  try{
    if(signal?.aborted||!catalog.modelUrl)throw Error('Modelo no configurado');
    renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'default'});
    const modest=(navigator.deviceMemory||8)<=4||matchMedia("(max-width:600px)").matches;renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,modest?1.2:1.6));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
    const canvas=renderer.domElement;canvas.setAttribute('aria-hidden','true');host.append(canvas);
    const failure=e=>{e.preventDefault();destroy();onFailure('Contexto gráfico perdido. Puedes seguir utilizando el catálogo.');};
    canvas.addEventListener('webglcontextlost',failure);disposers.push(()=>canvas.removeEventListener('webglcontextlost',failure));
    const abort=()=>destroy();signal?.addEventListener('abort',abort,{once:true});disposers.push(()=>signal?.removeEventListener('abort',abort));
    scene.add(hemisphere,sun,sun.target);sun.castShadow=true;sun.shadow.mapSize.setScalar(modest?512:1024);
    const data=await fetchGLB(catalog.modelUrl,signal);
    root=(await new GLTFLoader().parseAsync(data,'' )).scene;
    track(root);if(dead||signal?.aborted){release();throw Error('Carga cancelada');}
    scene.add(root);
    const mapping=mapNodes(root,catalog), bounds=new T.Box3().setFromObject(root), center=bounds.getCenter(new T.Vector3()),radius=bounds.getSize(new T.Vector3()).length()/2;
    if(!Number.isFinite(radius)||radius<.01||radius>1000)throw Error('Dimensiones no admitidas');
    sun.position.copy(center).add(new T.Vector3(-radius,radius*1.8,radius));sun.target.position.copy(center);
    Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:.1,far:radius*5});sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00015;
    camera.near=Math.max(.01,radius/300);camera.far=radius*20;camera.updateProjectionMatrix();
    controls=new OrbitControls(camera,canvas);controls.enableDamping=false;controls.enablePan=false;controls.maxPolarAngle=Math.PI*.48;
    let current=null,down=null;
    const floorBases=new Map([...mapping.floors].map(([id,node])=>[id,node.position.y]));
    const hitMap=new Map(),roomMap=new Map(),roomNodes=new Map(),unitMats=new Map(),ray=new T.Raycaster(),pointer=new T.Vector2(),allMeshes=[],originalVisibility=new Map(),shellMeshes=new Set(),ceilingNodes=new Set();
    root.traverse(n=>{
      originalVisibility.set(n,n.visible);
      if(n.userData.role==='ceiling')ceilingNodes.add(n);
      if(n.isMesh){allMeshes.push(n);n.castShadow=true;n.receiveShadow=true;let p=n;while(p){if(p.userData.role==='shell'){shellMeshes.add(n);break;}p=p.parent;}}
    });
    for(const [id,node] of mapping.units){
      const entries=[],groups=new Map();
      const clone=(m,key)=>{if(!groups.has(key))groups.set(key,new Map());const clones=groups.get(key);if(clones.has(m))return clones.get(m);const copy=m.clone();materials.add(copy);entries.push({key,m:copy,base:copy.color?.clone(),opacity:copy.opacity,transparent:copy.transparent,depthWrite:copy.depthWrite});clones.set(m,copy);return copy;};
      node.traverse(n=>{
        if(n.userData.role==='room'&&typeof n.userData.roomId==='string')roomNodes.set(id+'/'+n.userData.roomId,n);
        if(!n.isMesh)return;
        hitMap.set(n,id);
        for(let p=n;p&&p!==node;p=p.parent)if(p.userData.role==='room'&&typeof p.userData.roomId==='string'){roomMap.set(n,p.userData.roomId);break;}
        n.material=Array.isArray(n.material)?n.material.map(m=>clone(m,roomMap.get(n))):clone(n.material,roomMap.get(n));
      });
      unitMats.set(id,entries);
    }
    const unitById=new Map(catalog.units.map(u=>[u.id,u]));
    function render(){if(!dead&&!document.hidden&&current?.view!=='plan')renderer.render(scene,camera);}
    function fit(){
      const selected=current?.interior?mapping.units.get(current.selected):null;
      const floor=current?.floor!=='all'&&current?.floor?mapping.floors.get(current.floor):null;
      const focused=selected&&current.room?roomNodes.get(current.selected+'/'+current.room):null;
      const b=focused?new T.Box3().setFromObject(focused):selected?new T.Box3().setFromObject(selected):floor?new T.Box3().setFromObject(floor):bounds.clone();
      if(!selected&&!floor&&current?.exploded)b.max.y+=(Math.max(...catalog.floors.map(f=>f.level))-Math.min(...catalog.floors.map(f=>f.level)))*radius*.10;
      const c=b.getCenter(new T.Vector3()),r=b.getSize(new T.Vector3()).length()/2;
      if(!Number.isFinite(r)||r<=0)return;
      camera=selected?orthographic:perspective;
      controls.object=camera;controls.target.copy(c);
      controls.minDistance=r*.7;controls.maxDistance=r*6;controls.minZoom=.65;controls.maxZoom=4.5;
      const direction=selected&&current.view==="top"?new T.Vector3(0,1,.00001):new T.Vector3(1,selected?1.7:.74,1).normalize();
      if(selected){
        direction.applyQuaternion(selected.getWorldQuaternion(new T.Quaternion()));
        const framed=frameOrthographic(orthographic,b,viewportAspect,direction);
        controls.maxDistance=Math.max(controls.maxDistance,framed.distance*1.4);
      }else{
        const aspect=Math.max(.35,perspective.aspect),vFov=T.MathUtils.degToRad(perspective.fov),hFov=2*Math.atan(Math.tan(vFov/2)*aspect);
        const distance=r/Math.sin(Math.min(hFov,vFov)/2)*1.12;
        controls.maxDistance=Math.max(controls.maxDistance,distance*1.4);
        perspective.position.copy(c).addScaledVector(direction,distance);
      }
      // A closer shadow frustum gives the individual apartment more useful detail.
      const lightBounds=selected?new T.Box3().setFromObject(selected):bounds;
      const lightCenter=lightBounds.getCenter(new T.Vector3()),lightRadius=lightBounds.getSize(new T.Vector3()).length()/2;
      sun.position.copy(lightCenter).add(new T.Vector3(-lightRadius,lightRadius*1.8,lightRadius));sun.target.position.copy(lightCenter);
      Object.assign(sun.shadow.camera,{left:-lightRadius,right:lightRadius,top:lightRadius,bottom:-lightRadius,near:.1,far:lightRadius*5});
      sun.shadow.camera.updateProjectionMatrix();renderer.shadowMap.needsUpdate=true;
      controls.update();render();
    }
    let sized=false;
    const resize=()=>{
      const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
      renderer.setSize(w,h,false);
      const aspect=w/h,changed=Math.abs(viewportAspect-aspect)>.02;viewportAspect=aspect;
      perspective.aspect=aspect;perspective.updateProjectionMatrix();
      if(!sized||(changed&&current?.interior)){sized=true;fit();}else render();
    };
    observer=new ResizeObserver(resize);observer.observe(host);controls.addEventListener('change',render);
    document.addEventListener('visibilitychange',render);disposers.push(()=>document.removeEventListener('visibilitychange',render));
    const start=e=>{if(e.isPrimary&&e.button===0)down={x:e.clientX,y:e.clientY,id:e.pointerId};else down=null;};
    const visible=n=>{for(let p=n;p;p=p.parent)if(!p.visible)return false;return true;};
    const end=e=>{
      if(!down||e.pointerId!==down.id||Math.hypot(e.clientX-down.x,e.clientY-down.y)>6){down=null;return;}down=null;
      if(!current)return;
      const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;
      pointer.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);ray.setFromCamera(pointer,camera);
      // Non-selectable opaque structure occludes units. Filtered transparent units
      // are intentionally ignored. Hidden geometry can never be selected.
      const meshes=allMeshes.filter(n=>visible(n)&&(!hitMap.has(n)||matches(unitById.get(hitMap.get(n)),current)));
      const hit=ray.intersectObjects(meshes,false)[0];if(hit&&hitMap.has(hit.object)){const id=hitMap.get(hit.object);if(current.interior){const room=roomMap.get(hit.object);if(room)onSelect(id,room);}else onSelect(id,null);}
    };
    const cancel=()=>{down=null;};
    for(const [event,fn] of [['pointerdown',start],['pointerup',end],['pointercancel',cancel]]){canvas.addEventListener(event,fn);disposers.push(()=>canvas.removeEventListener(event,fn));}
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const lowest=Math.min(...catalog.floors.map(f=>f.level));
    function update(state){
      if(dead)return;const previous=current;current=state;cancelAnimationFrame(frame);
      scene.background=new T.Color(state.night?0x25333d:0xeef6fb);hemisphere.intensity=state.night?.75:2.2;sun.intensity=state.night?.45:3;
      for(const [n,v] of originalVisibility)n.visible=v;
      for(const u of catalog.units){
        const selected=u.id===state.selected,match=matches(u,state),tint=selected?accent:new T.Color(statuses[u.status]);
        for(const entry of unitMats.get(u.id)){
          const {m,base,opacity,transparent,depthWrite}=entry;
          if(base&&m.color)m.color.copy(base).lerp(tint,state.interior?(selected&&state.room&&entry.key===state.room ? .18 : 0):selected?.68:match&&state.colorMode?.56:0);
          m.opacity=match?opacity:opacity*.19;
          const nextTransparent=match?transparent:true;
          if(m.transparent!==nextTransparent){m.transparent=nextTransparent;m.needsUpdate=true;}
          m.depthWrite=match?depthWrite:false;
        }
      }
      for(const f of catalog.floors){const n=mapping.floors.get(f.id);n.visible=originalVisibility.get(n)&&(state.floor==='all'||state.floor===f.id);}
      if(state.exploded||state.floor!=='all')for(const n of ceilingNodes)n.visible=false;
      if(state.interior&&state.selected){
        const selectedUnit=unitById.get(state.selected);
        for(const f of catalog.floors)mapping.floors.get(f.id).visible=f.id===selectedUnit.floorId&&originalVisibility.get(mapping.floors.get(f.id));
        for(const n of allMeshes)n.visible=originalVisibility.get(n)&&hitMap.get(n)===state.selected&&!shellMeshes.has(n);
      }
      const starts=new Map([...mapping.floors].map(([id,node])=>[id,node.position.y])),targets=new Map();
      for(const f of catalog.floors)targets.set(f.id,floorBases.get(f.id)+(state.exploded&&state.floor==='all'?(f.level-lowest)*radius*.10:0));
      const modeChanged=!previous||previous.view!==state.view||previous.interior!==state.interior||previous.floor!==state.floor||(state.interior&&(previous.selected!==state.selected||previous.room!==state.room));
      if(previous&&previous.exploded!==state.exploded&&!modeChanged)fit();
      const changed=[...targets].some(([id,target])=>Math.abs(starts.get(id)-target)>1e-5);
      if(!changed||reduced.matches||modeChanged){for(const [id,n] of mapping.floors)n.position.y=targets.get(id);renderer.shadowMap.needsUpdate=true;if(modeChanged)fit();else render();return;}
      const begin=performance.now();
      const tick=now=>{if(dead)return;const t=Math.min(1,(now-begin)/320),eased=1-(1-t)**3;for(const [id,n] of mapping.floors)n.position.y=T.MathUtils.lerp(starts.get(id),targets.get(id),eased);renderer.shadowMap.needsUpdate=true;render();if(t<1)frame=requestAnimationFrame(tick);};tick(begin);
    }
    resize();if(!sized)fit();
    return {update,reset:fit,rotate(angle){const v=camera.position.clone().sub(controls.target).applyAxisAngle(new T.Vector3(0,1,0),angle);camera.position.copy(controls.target).add(v);controls.update();render();},zoom(factor){if(camera.isOrthographicCamera){camera.zoom=T.MathUtils.clamp(camera.zoom/factor,controls.minZoom,controls.maxZoom);camera.updateProjectionMatrix();}else{const v=camera.position.clone().sub(controls.target);v.setLength(T.MathUtils.clamp(v.length()*factor,controls.minDistance,controls.maxDistance));camera.position.copy(controls.target).add(v);}controls.update();render();},destroy};
  }catch(e){destroy();throw e;}
}
