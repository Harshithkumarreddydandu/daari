import {test,expect} from '@playwright/test';

async function plan(page,{start='0',destination='NIMS Hospital'}={}){
  await page.locator('#origin').selectOption(start);
  await page.locator('#destination').fill(destination);
  await page.locator('#suggestions button').first().click();
  await page.locator('#find').click();
}
async function start(page,options){await plan(page,options);await page.locator('#start').click()}

test('plans reverse routes, saves destinations, and swaps stops',async({page})=>{
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/?sample=1');
  await plan(page,{start:'6',destination:'Secunderabad'});
  await expect(page.locator('#results h2')).toContainText('NIMS Hospital → Secunderabad Railway Station');
  await expect(page.locator('.route-stops span')).toHaveText(['NIMS Hospital','Panjagutta','Greenlands','Begumpet','Paradise','Patny Centre','Secunderabad Railway Station']);
  await page.locator('#save').click();await page.getByRole('button',{name:'Saved places',exact:true}).click();
  await expect(page.locator('#saved-list')).toContainText('Secunderabad Railway Station');
  await page.reload();await page.getByRole('button',{name:'Saved places',exact:true}).click();
  await page.getByRole('button',{name:'Plan to Secunderabad Railway Station'}).click();
  await expect(page.locator('#find')).toBeEnabled();
  await page.locator('#swap').click();await page.locator('#find').click();
  await expect(page.locator('#results h2')).toContainText('Secunderabad Railway Station → NIMS Hospital');
  expect(errors).toEqual([]);
});

test('rejects identical stops and supports keyboard destination search',async({page})=>{
  await page.goto('/?sample=1');await page.locator('#destination').fill('Secunderabad');
  await page.locator('#destination').press('ArrowDown');await page.keyboard.press('Enter');
  await expect(page.locator('#find')).toBeDisabled();
  await expect(page.locator('#planner-error')).toContainText('different');
  await page.locator('#origin').selectOption('6');await expect(page.locator('#find')).toBeEnabled();
  await page.locator('#destination').fill('<img src=x onerror=alert(1)>');
  await expect(page.locator('#suggestions')).toContainText('No sample stop');
  await expect(page.locator('#suggestions img')).toHaveCount(0);
});

test('restores progress, resumes from another view, and records arrived journeys',async({page})=>{
  await page.goto('/?sample=1');await page.locator('#alerts').click();
  await start(page,{destination:'Paradise'});
  await page.locator('#next').click();await page.reload();
  await expect(page.locator('#journey-view')).toContainText('Patny Centre');
  await expect(page.locator('#journey-progress')).toHaveAttribute('value','1');
  await page.getByRole('button',{name:'Sample bus demo',exact:true}).click();
  await expect(page.locator('#resume')).toBeVisible();await page.locator('#resume').click();
  await expect(page.locator('#resume')).toBeHidden();await page.locator('#next').click();
  await expect(page.locator('.journey-hero')).toContainText('This is your stop.');
  await expect(page.locator('#resume')).toBeHidden();await page.locator('#end').click();
  await expect(page.locator('#history-list')).toContainText('Arrived');
  await expect(page.locator('#resume')).toBeHidden();
  await page.reload();await page.getByRole('button',{name:'Journey history',exact:true}).click();
  await expect(page.locator('.history-item')).toHaveCount(1);
  await page.getByRole('button',{name:'Plan again to Paradise'}).click();
  await expect(page.locator('#results h2')).toContainText('Secunderabad Railway Station → Paradise');
});

test('handles missed stops and history clearing',async({page})=>{
  await page.goto('/?sample=1');await page.locator('#alerts').click();await start(page,{destination:'Patny'});
  await page.locator('#next').click();await page.locator('#next').click();
  await expect(page.locator('.journey-hero')).toContainText('Missed your stop?');
  await expect(page.locator('#next')).toBeDisabled();await page.locator('#end').click();
  await expect(page.locator('#history-list')).toContainText('Passed destination');
  page.once('dialog',dialog=>dialog.dismiss());await page.locator('#clear-history').click();
  await expect(page.locator('.history-item')).toHaveCount(1);
  page.once('dialog',dialog=>dialog.accept());await page.locator('#clear-history').click();
  await expect(page.locator('.history-item')).toHaveCount(0);
  await page.reload();await page.getByRole('button',{name:'Journey history',exact:true}).click();
  await expect(page.locator('#history-list')).toContainText('finished sample journeys');
});

test('downloads the app and restores a journey after an offline reload',async({page,context})=>{
  await page.goto('/?sample=1');await page.evaluate(async()=>{await navigator.serviceWorker.ready});
  await expect(page.locator('#connection')).toContainText('ready offline');
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
  await page.locator('#alerts').click();await start(page,{destination:'Begumpet'});await page.locator('#next').click();
  await context.setOffline(true);await page.reload();
  await expect(page.locator('#connection')).toContainText('You’re offline.');
  await expect(page.locator('#journey-progress')).toHaveAttribute('value','1');
  await page.locator('#next').click();await expect(page.locator('#journey-progress')).toHaveAttribute('value','2');
  await page.locator('#end').click();await expect(page.locator('.history-item')).toHaveCount(1);
  await page.getByRole('button',{name:'Plan again to Begumpet'}).click();
  await expect(page.locator('#results h2')).toContainText('Begumpet');
  await context.setOffline(false);
});

test('recovers malformed storage and persists language preferences',async({page})=>{
  await page.goto('/?sample=1');
  await page.evaluate(()=>{
    localStorage.setItem('daari-journey',JSON.stringify({start:20,destination:1,position:0}));
    localStorage.setItem('daari-saved','{}');localStorage.setItem('daari-history',JSON.stringify([{start:0,destination:1,position:1,status:'arrived',endedAt:1e20}]));
  });
  await page.reload();await expect(page.locator('#plan-view')).toBeVisible();
  await page.locator('#language').click();await page.locator('#alerts').click();await page.reload();
  await expect(page.locator('#language')).toContainText('Telugu');
  await expect(page.locator('#alerts')).toHaveAttribute('aria-checked','false');
  await page.getByRole('button',{name:'Journey history',exact:true}).click();await expect(page.locator('.history-item')).toHaveCount(0);
});

test('mobile layout fits the viewport across planner, journey and history',async({page})=>{
  await page.setViewportSize({width:360,height:780});await page.goto('/?sample=1');
  const noOverflow=async()=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await noOverflow();await start(page);await noOverflow();
  await expect(page.locator('#welcome')).toBeHidden();
  await page.screenshot({path:test.info().outputPath('journey-mobile.png'),fullPage:true});
  await page.locator('#end').click();await noOverflow();
  await expect(page.getByRole('button',{name:'Journey history',exact:true})).toBeVisible();
});

test('serves a valid install manifest and blocks private project files',async({request})=>{
  const manifestResponse=await request.get('/manifest.webmanifest');expect(manifestResponse.headers()['content-type']).toContain('application/manifest+json');
  const manifest=await manifestResponse.json();expect(manifest.display).toBe('standalone');
  for(const icon of manifest.icons){const response=await request.get('/'+icon.src);expect(response.ok()).toBe(true);expect(response.headers()['content-type']).toBe('image/png')}
  expect((await request.get('/package.json')).status()).toBe(404);
  expect((await request.get('/storage.mjs')).status()).toBe(404);
});

test('migrates an existing journey and archives replacement only after confirmation',async({page})=>{
  await page.goto('/?sample=1');await page.evaluate(()=>localStorage.setItem('daari-journey',JSON.stringify({start:0,destination:'NIMS Hospital',position:2})));
  await page.reload();await expect(page.locator('#journey-progress')).toHaveAttribute('value','2');
  await page.getByRole('button',{name:'Sample bus demo',exact:true}).click();await plan(page,{destination:'Begumpet'});
  page.once('dialog',dialog=>dialog.dismiss());await page.locator('#start').click();
  await page.locator('#resume').click();await expect(page.locator('.journey-title')).toContainText('NIMS');
  await page.getByRole('button',{name:'Sample bus demo',exact:true}).click();await plan(page,{destination:'Begumpet'});
  page.once('dialog',dialog=>dialog.accept());await page.locator('#start').click();
  await expect(page.locator('.journey-title')).toContainText('Begumpet');
  await page.getByRole('button',{name:'Journey history',exact:true}).click();
  await expect(page.locator('.history-item')).toHaveCount(1);await expect(page.locator('#history-list')).toContainText('Ended early');
});

test('remains usable when browser storage is blocked',async({page})=>{
  await page.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Blocked','SecurityError')}})});
  await page.goto('/?sample=1');await start(page,{destination:'Paradise'});
  await page.locator('#next').click();await expect(page.locator('#journey-progress')).toHaveAttribute('value','1');
  await page.locator('#end').click();await expect(page.locator('.history-item')).toHaveCount(1);
});

async function openIndiaMap(page){
  await page.route('https://tile.openstreetmap.org/**',route=>route.fulfill({path:'icons/icon-192.png',contentType:'image/png'}));
  await page.getByRole('button',{name:'Explore India map',exact:true}).first().click();
  await expect(page.locator('#india-map .leaflet-tile-loaded').first()).toBeVisible();
}

test('explores cities outside Hyderabad and selects street-level coordinates without arming alarms',async({page})=>{
  const errors=[];page.on('pageerror',error=>errors.push(error.message));await page.goto('/?sample=1');await openIndiaMap(page);
  await page.locator('#map-city-search').fill('Mumbai');await page.locator('#map-city-search').press('Enter');
  await expect(page.locator('#map-point-name')).toHaveText('Mumbai');
  await expect(page.locator('#map-point-coordinates')).toContainText('19.07283, 72.88261');
  await page.locator('.coordinate-panel summary').click();await page.locator('#map-latitude').fill('12.9716');await page.locator('#map-longitude').fill('77.5946');
  await page.getByRole('button',{name:'Show on map'}).click();
  await expect(page.locator('#map-center')).toContainText('Zoom 17');
  await expect(page.locator('#map-point-coordinates')).toContainText('12.97160, 77.59460');
  await expect(page.locator('#map-selection')).toContainText('NO ALARM ARMED');
  await expect(page.locator('#map-native-link')).toHaveAttribute('href',/daari:\/\/destination\?latitude=12.97160&longitude=77.59460/);
  expect(await page.evaluate(()=>localStorage.getItem('daari-journey'))).toBeNull();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:test.info().outputPath('india-map.png'),fullPage:true});expect(errors).toEqual([]);
});

test('shows map failures and separates map connectivity from offline sample support',async({page,context})=>{
  await page.route('https://tile.openstreetmap.org/**',route=>route.abort());await page.goto('/?sample=1');
  await page.getByRole('button',{name:'Explore India map',exact:true}).first().click();
  await expect(page.locator('#map-status')).toContainText('unavailable');
  await page.locator('#map-city-search').fill('unlisted village');await expect(page.locator('#map-city-empty')).toBeVisible();
  await context.setOffline(true);await expect(page.locator('#map-status')).toContainText('offline');
  await page.getByRole('button',{name:'Sample bus demo',exact:true}).click();
  await expect(page.locator('#plan-view')).toBeVisible();await context.setOffline(false);
});


test('bundled city search supports aliases and typos while offline',async({page,context})=>{
  await page.goto('/');
  await page.locator('#map-city-search').fill('Bombay');
  await page.locator('#map-city-search').press('Enter');
  await expect(page.locator('#map-point-name')).toHaveText('Mumbai');
  await context.setOffline(true);
  await page.locator('#map-city-search').fill('Hyderbad');
  await page.locator('#map-city-search').press('Enter');
  await expect(page.locator('#map-point-name')).toHaveText('Hyderabad');
  await expect(page.locator('#map-selection')).toContainText('NO ALARM ARMED');
});
