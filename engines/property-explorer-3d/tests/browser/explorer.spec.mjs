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
