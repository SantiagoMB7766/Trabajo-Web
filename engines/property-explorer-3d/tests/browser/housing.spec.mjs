import {test,expect} from '@playwright/test';
test('project home plan, room, 3D and history share one selection',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto('/housing.html?project=patio-example&unit=u1');
 await expect(page.locator('#housing-workspace')).toBeVisible();await expect(page.locator('#housing-plan svg')).toBeVisible();
 const room=await page.locator('#housing-room option').nth(1).getAttribute('value');
 await page.selectOption('#housing-level','f1');await expect(page).toHaveURL(/unit=u1/);await expect(page).toHaveURL(/level=f1/);
 await page.selectOption('#housing-room',room);await expect(page).toHaveURL(new RegExp('room='+room));
 await page.screenshot({path:'test-results/preview/housing-plan.png',fullPage:true});
 await page.click('#housing-3d');await expect(page.locator('#housing-canvas canvas')).toBeVisible({timeout:30000});
 await expect(page.locator('#housing-3d')).toHaveAttribute('aria-pressed','true');await page.screenshot({path:'test-results/preview/housing-flow.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:'test-results/preview/housing-mobile.png',fullPage:true});
 await page.goBack();await expect(page.locator('#housing-plan svg')).toBeVisible();await page.goForward();await expect(page.locator('#housing-canvas canvas')).toBeVisible();
 await page.selectOption('#housing-unit','u2');await expect(page.locator('#housing-title')).toContainText('B-02');await expect(page).toHaveURL(/unit=u2/);expect(errors).toEqual([]);
});
test('bad home URL fails visibly and model network failure returns to plan',async({page})=>{
 await page.goto('/housing.html?project=patio-example&unit=absent');await expect(page.locator('#housing-status')).toContainText('No encontramos');
 await page.route('**/*.glb',r=>r.abort());await page.goto('/housing.html?project=patio-example&unit=u1');await expect(page.locator('#housing-workspace')).toBeVisible();await page.click('#housing-3d');
 await expect(page.locator('#housing-status')).toContainText('No se pudo');await expect(page.locator('#housing-plan svg')).toBeVisible();
});
