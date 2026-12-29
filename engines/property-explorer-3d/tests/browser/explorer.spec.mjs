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
  await page.getByRole('button',{name:'Estados',exact:true}).click();await expect(page.locator('#legend')).toBeVisible();
  await page.getByRole('button',{name:'Distribución 3D'}).click();await expect(page.getByRole('button',{name:'Volver al edificio'})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Volver al edificio'}).click();await expect(page.getByRole('button',{name:'Distribución 3D'})).toBeVisible();expect(external).toEqual([]);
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
