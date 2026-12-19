import {test,expect} from '@playwright/test';
test('opens India map by default, with arbitrary point selection',async({page})=>{
 await page.goto('/');await expect(page.locator('#map-view')).toBeVisible();await expect(page.locator('#plan-view')).toBeHidden();
 await page.locator('.coordinate-panel summary').click();await page.locator('#map-latitude').fill('8.0883');await page.locator('#map-longitude').fill('77.5385');await page.getByRole('button',{name:'Show on map'}).click();await expect(page.locator('#map-point-coordinates')).toContainText('8.08830, 77.53850');
});
test('saves emergency contact and prepares location SOS without sending',async({page,context})=>{
 await context.grantPermissions(['geolocation']);await context.setGeolocation({latitude:16.3067,longitude:80.4365,accuracy:20});
 await page.goto('/');await page.locator('#emergency-open').click();await page.locator('#emergency-name').fill('Test trusted contact');await page.locator('#emergency-phone').fill('+919876543210');await page.getByRole('button',{name:'Save on this device'}).click();await expect(page.locator('#emergency-status')).toContainText('saved');
 await page.getByRole('button',{name:'Add current location',exact:true}).click();await expect(page.locator('#emergency-message')).toHaveValue(/16.3067,80.4365/);await expect(page.locator('#emergency-status')).toContainText('Nothing has been sent');await expect(page.locator('#sos-activate')).toBeVisible();await expect(page.locator('#sos-incident')).toBeEmpty();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('daari-emergency-v2')).incidents)).toEqual([]);await expect(page.locator('#emergency-message')).toHaveValue(/SOS has not been activated/);
 await expect(page.getByRole('link',{name:'Call 112'})).toHaveAttribute('href','tel:112');await page.getByRole('button',{name:'Close',exact:true}).click();await page.reload();await page.locator('#emergency-open').click();await expect(page.locator('#emergency-phone')).toHaveValue('+919876543210');await page.getByRole('button',{name:'Remove contact',exact:true}).click();await expect(page.locator('#emergency-phone')).toHaveValue('');
});
test('multiple contacts retain one primary and editing does not duplicate contacts',async({page})=>{
 await page.goto('/');await page.locator('#emergency-open').click();
 for(const [name,phone]of [['First','+919999999999'],['Second','+918888888888']]){await page.locator('#emergency-new').click();await page.locator('#emergency-name').fill(name);await page.locator('#emergency-phone').fill(phone);await page.getByRole('button',{name:'Save on this device'}).click()}
 await page.locator('#emergency-primary').click();await page.reload();await page.locator('#emergency-open').click();await expect(page.locator('#emergency-phone')).toHaveValue('+918888888888');await page.locator('#emergency-name').fill('Second edited');await page.getByRole('button',{name:'Save on this device'}).click();await expect(page.locator('#emergency-contact-select option')).toHaveCount(2);
 await page.locator('#emergency-remove').click();await expect(page.locator('#emergency-phone')).toHaveValue('+919999999999');await expect(page.locator('#emergency-contact-select')).toContainText('Primary');
});
test('SOS countdown cancels and survives refresh without sending network alerts',async({page})=>{
 let alerts=0;page.on('request',r=>{if(r.url().includes('/api/safety/incidents')&&r.method()==='POST')alerts++});
 await page.goto('/');await page.locator('#emergency-open').click();await page.locator('#sos-activate').click();await expect(page.locator('#sos-incident')).toContainText('SOS in');await page.locator('#sos-cancel').click();await expect(page.locator('#sos-history')).toContainText('cancelled');
 await page.locator('#sos-activate').click();await page.reload();await page.locator('#emergency-open').click();await expect(page.locator('#sos-incident')).toContainText('SOS activated',{timeout:8000});await expect(page.locator('#emergency-message')).toHaveValue(/Incident:/);expect(alerts).toBe(0);await expect(page.getByRole('link',{name:'Call 112'})).toHaveAttribute('href','tel:112');await page.locator('#sos-cancel').click();await expect(page.locator('#sos-history')).toContainText('resolved');
});
test('medical details are shared only after consent and disconnected services remain actionable',async({page})=>{
 await page.goto('/');await page.locator('#emergency-open').click();await page.locator('.emergency-profile summary').click();await page.locator('#sos-allergies').fill('Peanuts');await page.locator('#sos-profile-form button').click();await page.locator('#sos-activate').click();await expect(page.locator('#emergency-message')).not.toHaveValue(/Peanuts/);await page.locator('#sos-consent-medical').check();await page.locator('#sos-profile-form button').click();await expect(page.locator('#emergency-message')).toHaveValue(/Peanuts/);
 await page.locator('.safety-cloud summary').click();await page.locator('#safety-check').click();await expect(page.locator('#safety-status')).toContainText('Not connected');await expect(page.getByRole('link',{name:'Call 112'})).toHaveAttribute('href','tel:112');
});
test('plain-language user manual is reachable, readable on phones and cached offline',async({page,context})=>{
 await page.goto('/');await page.getByRole('link',{name:'User guide',exact:true}).click();await expect(page.getByRole('heading',{name:'Daari user manual',exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:'Travelling by train',exact:true})).toBeVisible();await expect(page.locator('body')).toContainText('railway station');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.goto('/');await expect.poll(()=>page.evaluate(async()=>{const r=await navigator.serviceWorker.ready;return !!r.active})).toBe(true);await context.setOffline(true);await page.goto('/user-manual.html');await expect(page.getByRole('heading',{name:'Daari user manual',exact:true})).toBeVisible();
});
