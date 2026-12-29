import {test,expect} from '@playwright/test';
test('catalog, filter, selection and comparison',async({page})=>{
  await page.goto('/');await expect(page.locator('.unit:visible')).toHaveCount(16);
  await page.getByLabel('Planta',{exact:true}).selectOption('f1');await expect(page.locator('.unit:visible')).toHaveCount(4);
  await page.locator('.unit:visible').first().click();await expect(page.locator('#detail-title')).toContainText('Vivienda');
  await page.getByRole('button',{name:'Guardar para comparar'}).click();await expect(page.locator('#comparison table')).toBeVisible();
  await page.getByLabel('Planta',{exact:true}).selectOption('f2');await expect(page.locator('#detail-title')).toHaveText('Selecciona una vivienda');
});
test('fallback keeps catalog functional',async({page})=>{
  await page.route('**/viewer.mjs',r=>r.abort());await page.goto('/');await page.getByRole('button',{name:'Activar 3D'}).click();await expect(page.locator('#viewer-status')).toContainText('no disponible');await expect(page.locator('.unit:visible')).toHaveCount(16);
});
test('WebGL scene loads, controls and close',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/');await page.getByRole('button',{name:'Activar 3D'}).click();await expect(page.locator('#camera')).toBeVisible({timeout:20000});await expect(page.locator('canvas')).toHaveCount(1);await page.getByRole('button',{name:'Despiece'}).click();await expect(page.getByRole('button',{name:'Despiece'})).toHaveAttribute('aria-pressed','true');await page.getByRole('button',{name:'Girar a la izquierda'}).click();await page.getByRole('button',{name:'Cerrar 3D'}).click();await expect(page.locator('canvas')).toHaveCount(0);expect(errors).toEqual([]);
});
for(const width of [320,390,768,1440])test('no horizontal overflow '+width,async({page})=>{await page.setViewportSize({width,height:900});await page.goto('/');expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);});

test('GLB loading, cutaway and status controls',async({page})=>{
  const external=[];page.on('request',req=>{if(!req.url().startsWith('http://127.0.0.1:8000/')&&!req.url().startsWith('blob:'))external.push(req.url());});
  await page.goto('/?unit=u1');await expect(page.locator('#detail-title')).toContainText('B-01');
  const model=page.waitForResponse(r=>r.url().endsWith('/models/patio-norte.glb')&&r.status()===200);
  await page.getByRole('button',{name:'Activar 3D'}).click();await model;await expect(page.locator('#camera')).toBeVisible({timeout:20000});
  await expect(page.locator('#workspace')).toHaveClass(/is-unit/);
  await page.getByRole('button',{name:'Volver al edificio',exact:true}).click();
  await page.getByRole('button',{name:'Estados',exact:true}).click();await expect(page.locator('#legend')).toBeVisible();
  await page.getByRole('button',{name:'Distribución 3D',exact:true}).click();await expect(page.getByRole('button',{name:'Volver al edificio',exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#legend')).toBeHidden();expect(external).toEqual([]);
});
test('URL navigation and budget',async({page})=>{
  await page.goto('/');await page.locator('.unit:visible').first().click();await expect(page).toHaveURL(/unit=u1/);await page.getByLabel('Precio máximo').selectOption('245000');await expect(page.locator('.unit:visible')).toHaveCount(2);await page.goBack();await expect(page.locator('#budget')).toHaveValue('all');
});
test('catalog remains readable without JavaScript',async({browser})=>{
  const context=await browser.newContext({javaScriptEnabled:false});const page=await context.newPage();await page.goto('http://127.0.0.1:8000/');await expect(page.locator('#static-catalog li')).toHaveCount(16);await context.close();
});

test('catalog remains visible if application fails to load',async({page})=>{
  await page.route('**/app.mjs',r=>r.abort());await page.goto('/');await expect(page.locator('#static-catalog li')).toHaveCount(16);await expect(page.getByRole('button',{name:'Activar 3D'})).toBeDisabled();
});

test('raycast selects the visible unit from the GLB',async({page})=>{
  await page.setViewportSize({width:1440,height:960});
  await page.goto('/');await page.getByRole('button',{name:'Activar 3D'}).click();await expect(page.locator('#camera')).toBeVisible({timeout:20000});
  await page.locator('canvas').scrollIntoViewIfNeeded();
  const target=await page.evaluate(async()=>{
    const T=await import('/vendor/three/build/three.module.js');
    const {GLTFLoader}=await import('/vendor/three/examples/jsm/loaders/GLTFLoader.js');
    const response=await fetch('/models/patio-norte.glb');
    const {scene}=await new GLTFLoader().parseAsync(await response.arrayBuffer(),'');
    scene.updateMatrixWorld(true);
    const rect=document.querySelector('canvas').getBoundingClientRect(),box=new T.Box3().setFromObject(scene);
    const center=box.getCenter(new T.Vector3()),radius=box.getSize(new T.Vector3()).length()/2;
    const camera=new T.PerspectiveCamera(42,rect.width/rect.height,Math.max(.01,radius/300),radius*20);
    const vf=T.MathUtils.degToRad(camera.fov),hf=2*Math.atan(Math.tan(vf/2)*Math.max(.35,camera.aspect));
    camera.position.copy(center).addScaledVector(new T.Vector3(1,.74,1).normalize(),radius/Math.sin(Math.min(hf,vf)/2)*1.12);
    camera.lookAt(center);camera.updateMatrixWorld(true);
    const ray=new T.Raycaster(),meshes=[],units=[];
    scene.traverse(n=>{if(n.isMesh)meshes.push(n);if(/^unit_\d+$/.test(n.name))units.push(n);});
    const pick=(x,y)=>{ray.setFromCamera(new T.Vector2(x,y),camera);const hit=ray.intersectObjects(meshes,false)[0];let node=hit?.object;while(node){if(/^unit_\d+$/.test(node.name))return 'u'+node.name.slice(5);node=node.parent;}return null;};
    const candidates=units.map(n=>new T.Box3().setFromObject(n).getCenter(new T.Vector3()).project(camera));
    for(let x=-.6;x<=.6;x+=.12)for(let y=-.6;y<=.6;y+=.12)candidates.push(new T.Vector3(x,y,0));
    for(const p of candidates){
      if(Math.abs(p.x)>.95||Math.abs(p.y)>.95)continue;
      const id=pick(p.x,p.y);if(!id||pick(p.x+.012,p.y)!==id||pick(p.x-.012,p.y)!==id)continue;
      const x=rect.left+(p.x+1)*rect.width/2,y=rect.top+(1-p.y)*rect.height/2;
      if(x>0&&y>0&&x<innerWidth&&y<innerHeight)return {id,x,y};
    }
    return null;
  });
  expect(target).not.toBeNull();await page.mouse.click(target.x,target.y);
  await expect(page.locator('[data-unit="'+target.id+'"]')).toHaveAttribute('aria-pressed','true');
  await expect(page).toHaveURL(new RegExp('unit='+target.id+'(?:&|$)'));
});
test('capture desktop and mobile architectural previews',async({page})=>{
  await page.setViewportSize({width:1440,height:960});await page.goto('/?unit=u1');
  await page.getByRole('button',{name:'Activar 3D'}).click();await expect(page.locator('#camera')).toBeVisible({timeout:20000});
  await page.screenshot({path:'test-results/preview/desktop.png',fullPage:true,animations:'disabled'});
  await page.locator('[data-room="living"]').click();
  await page.screenshot({path:'test-results/preview/cutaway.png',fullPage:true,animations:'disabled'});
  await page.getByRole('button',{name:'Plano 2D',exact:true}).click();
  await page.screenshot({path:'test-results/preview/plan.png',fullPage:true,animations:'disabled'});
  await page.setViewportSize({width:390,height:844});await page.goto('/?unit=u1');
  await page.getByRole('button',{name:'Activar 3D'}).click();await expect(page.locator('#camera')).toBeVisible({timeout:20000});
  await page.screenshot({path:'test-results/preview/mobile.png',fullPage:true,animations:'disabled'});
});

test('apartment first: selection, accessible plan, room navigation and reset',async({page})=>{
  await page.goto('/');await page.locator('[data-unit="u1"]').click();
  await expect(page.locator('#visual-title')).toHaveText('Vivienda B-01');
  await expect(page.locator('#plan-stage')).toBeVisible();
  await expect(page.locator('#room-list button')).toHaveCount(7);
  const bedroom=page.locator('#plan-stage [data-plan-room="bed1"]');
  await bedroom.focus();await bedroom.press('Enter');
  await expect(page.locator('[data-room="bed1"]')).toHaveAttribute('aria-pressed','true');
  await expect(page).toHaveURL(/room=bed1/);
  await page.locator('#room-reset').click();await expect(page.locator('[data-room="bed1"]')).toHaveAttribute('aria-pressed','false');
  await page.getByRole('button',{name:'Vivienda siguiente'}).click();await expect(page.locator('#visual-title')).toHaveText('Vivienda B-02');
  await expect(page.locator('#room-list button')).toHaveCount(8);await expect(page.locator('[data-room="bed3"]')).toBeVisible();await expect(page.locator('[data-room="kitchen"]')).toBeVisible();
  await page.getByRole('button',{name:'Volver al edificio',exact:true}).click();await expect(page.locator('#workspace')).not.toHaveClass(/is-unit/);
  await expect(page).toHaveURL(/mode=building/);
});
test('3D unit remains isolated while switching room and plan',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/?unit=u2');await page.getByRole('button',{name:'Activar 3D'}).click();await expect(page.locator('#camera')).toBeVisible({timeout:20000});
  await expect(page.locator('#visual-title')).toHaveText('Vivienda B-02');
  await page.locator('[data-room="kitchen"]').click();await expect(page.locator('#room-info')).toContainText('Cocina abierta');
  await page.getByRole('button',{name:'Plano 2D',exact:true}).click();await expect(page.locator('#plan-stage')).toBeVisible();await expect(page.locator('canvas')).toBeHidden();
  await page.locator('#plan-stage [data-plan-room="bed3"]').click();await expect(page.locator('[data-room="bed3"]')).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Vivienda 3D',exact:true}).click();await expect(page.locator('canvas')).toBeVisible();await expect(page.locator('#plan-stage')).toBeHidden();
  await page.getByRole('button',{name:'Cerrar 3D'}).click();await expect(page.locator('#plan-stage')).toBeVisible();await expect(page.locator('[data-room="bed3"]')).toHaveAttribute('aria-pressed','true');expect(errors).toEqual([]);
});
for(const width of [320,390,768,1440])test('apartment layout fits '+width,async({page})=>{
  await page.setViewportSize({width,height:900});await page.goto('/?unit=u2&view=plan&room=bed3');
  await expect(page.locator('#plan-stage')).toBeVisible();await expect(page.locator('[data-room="bed3"]')).toHaveAttribute('aria-pressed','true');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
});

test('raycast inside the isolated apartment selects a room, not another apartment',async({page})=>{
  await page.setViewportSize({width:1440,height:960});
  await page.goto('/?unit=u1');await page.getByRole('button',{name:'Activar 3D'}).click();await expect(page.locator('#camera')).toBeVisible({timeout:20000});
  await page.locator('canvas').scrollIntoViewIfNeeded();
  const target=await page.evaluate(async()=>{
    const T=await import('/vendor/three/build/three.module.js');
    const {GLTFLoader}=await import('/vendor/three/examples/jsm/loaders/GLTFLoader.js');
    const {frameOrthographic}=await import('/camera-fit.mjs');
    const response=await fetch('/models/patio-norte.glb'),{scene}=await new GLTFLoader().parseAsync(await response.arrayBuffer(),'');
    scene.updateMatrixWorld(true);
    const unit=scene.getObjectByName('unit_1'),rect=document.querySelector('canvas').getBoundingClientRect();
    const camera=new T.OrthographicCamera(),bounds=new T.Box3().setFromObject(unit),direction=new T.Vector3(1,1.7,1).applyQuaternion(unit.getWorldQuaternion(new T.Quaternion()));
    frameOrthographic(camera,bounds,rect.width/rect.height,direction);camera.updateMatrixWorld(true);
    const ray=new T.Raycaster(),meshes=[],roomNodes=[];
    unit.traverse(n=>{
      if(n.userData.role==='room')roomNodes.push(n);
      if(!n.isMesh)return;
      for(let p=n;p&&p!==unit;p=p.parent)if(p.userData.role==='shell')return;
      meshes.push(n);
    });
    function pick(x,y){
      ray.setFromCamera(new T.Vector2(x,y),camera);
      const hit=ray.intersectObjects(meshes,false)[0];let node=hit?.object;
      while(node){if(node.userData.role==='room')return node.userData.roomId;node=node.parent;}
      return null;
    }
    const candidates=roomNodes.map(n=>new T.Box3().setFromObject(n).getCenter(new T.Vector3()).project(camera));
    for(let x=-.7;x<=.7;x+=.10)for(let y=-.7;y<=.7;y+=.10)candidates.push(new T.Vector3(x,y,0));
    for(const p of candidates){
      if(Math.abs(p.x)>.95||Math.abs(p.y)>.95)continue;
      const id=pick(p.x,p.y);if(!id||pick(p.x+.01,p.y)!==id||pick(p.x-.01,p.y)!==id)continue;
      const x=rect.left+(p.x+1)*rect.width/2,y=rect.top+(1-p.y)*rect.height/2;
      if(x>0&&y>0&&x<innerWidth&&y<innerHeight)return {id,x,y};
    }
    return null;
  });
  expect(target).not.toBeNull();await page.mouse.click(target.x,target.y);
  await expect(page.locator('[data-room="'+target.id+'"]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#visual-title')).toHaveText('Vivienda B-01');await expect(page).toHaveURL(new RegExp('room='+target.id+'(?:&|$)'));
  await page.getByRole('button',{name:'Acercar'}).click();await page.getByRole('button',{name:'Restablecer'}).click();
  await page.getByRole('button',{name:'Ver todas'}).click();await expect(page.locator('#room-info')).toContainText('Selecciona una estancia');
});
