import {test,expect} from '@playwright/test';
const config={operatorName:'Fixture Operator',supportEmail:'support@operator.test',effectiveDate:'2026-12-18',retentionNotice:'Fixture backup retention terms.',policyConfigured:true,accountDeletion:{enabled:true,authOrigin:'https://identity.example.test',publishableKey:'sb_publishable_fixture'}};
async function configure(page){await page.route('**/api/public-config',route=>route.fulfill({json:config}))}
async function verify(page,{badCode=false}={}){
 await configure(page);
 await page.route('https://identity.example.test/auth/v1/otp',async route=>{expect(route.request().postDataJSON()).toEqual({email:'rider@example.test',create_user:false});expect(route.request().headers().authorization).toBeUndefined();await route.fulfill({json:{}})});
 await page.route('https://identity.example.test/auth/v1/verify',route=>route.fulfill(badCode?{status:403,json:{error:'internal-provider-detail'}}:{json:{access_token:'fixture-user-jwt',refresh_token:'must-not-persist',user:{email:'rider@example.test'}}}));
 await page.goto('/delete-account');await page.getByLabel('Account email',{exact:true}).fill('rider@example.test');await page.getByRole('button',{name:'Email me a verification code'}).click();
 await page.getByLabel('Email verification code',{exact:true}).fill('123456');await page.getByRole('button',{name:'Verify my account'}).click();
}
test('deletion page is honest when the account service is not configured',async({page,request})=>{
 const r=await request.get('/delete-account');expect(r.status()).toBe(200);expect(r.headers()['cache-control']).toBe('no-store');expect(r.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
 await page.goto('/delete-account');await expect(page.locator('#connection')).toContainText('not connected');await expect(page.locator('#email-form')).toBeHidden();
 await page.goto('/privacy');await expect(page.locator('#policy-state')).toContainText('Development');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('email verification and explicit confirmation are required before deletion',async({page})=>{
 let deletes=0;await page.route('**/api/cloud/account',async route=>{deletes++;expect(route.request().method()).toBe('DELETE');expect(route.request().headers().authorization).toBe('Bearer fixture-user-jwt');expect(route.request().postDataJSON()).toEqual({confirm:true});await route.fulfill({json:{deleted:true}})});
 await verify(page);await expect(page.locator('#delete-form')).toBeVisible();await expect(page.getByRole('button',{name:'Delete my account permanently'})).toBeDisabled();expect(deletes).toBe(0);
 await page.locator('#confirm-delete').check();await page.getByRole('button',{name:'Delete my account permanently'}).click();await expect(page.locator('#status')).toContainText('were deleted');expect(deletes).toBe(1);
 expect(await page.evaluate(()=>JSON.stringify({...localStorage}))).not.toContain('fixture-user-jwt');expect(await page.evaluate(()=>JSON.stringify({...sessionStorage}))).not.toContain('must-not-persist');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('wrong email codes cannot expose the delete control',async({page})=>{
 await verify(page,{badCode:true});await expect(page.locator('#status')).toContainText('invalid or expired');await expect(page.locator('#delete-form')).toBeHidden();await expect(page.locator('#status')).not.toContainText('internal-provider-detail');
});
test('cancellation and reload clear verification without deleting anything',async({page})=>{
 let deletes=0;await page.route('**/api/cloud/account',route=>{deletes++;return route.fulfill({json:{deleted:true}})});
 await verify(page);await page.getByRole('button',{name:'Cancel and clear this browser session'}).click();await expect(page.locator('#email-form')).toBeVisible();await expect(page.locator('#delete-form')).toBeHidden();expect(deletes).toBe(0);
 await page.reload();await expect(page.locator('#delete-form')).toBeHidden();expect(deletes).toBe(0);
});
test('provider failures do not claim successful account deletion',async({page})=>{
 await page.route('**/api/cloud/account',route=>route.fulfill({status:503,json:{error:'private-provider-error'}}));await verify(page);await page.locator('#confirm-delete').check();await page.getByRole('button',{name:'Delete my account permanently'}).click();
 await expect(page.locator('#status')).toContainText('could not be completed');await expect(page.locator('#delete-form')).toBeVisible();await expect(page.locator('#status')).not.toContainText('private-provider-error');await expect(page.getByRole('button',{name:'Delete my account permanently'})).toBeEnabled();
});
test('operator details render as text and privacy/support stay usable on phones',async({page})=>{
 await page.route('**/api/public-config',route=>route.fulfill({json:{...config,supportPhone:'+919876543210',operatorName:'<img src=x onerror=alert(1)>'}}));
 await page.goto('/support');await expect(page.locator('#operator')).toHaveText('Operated by <img src=x onerror=alert(1)>');await expect(page.locator('img')).toHaveCount(0);await expect(page.locator('#support-email')).toHaveAttribute('href','mailto:support@operator.test');await expect(page.locator('#support-phone')).toHaveAttribute('href','tel:+919876543210');
 await page.goto('/privacy');await expect(page.locator('#retention')).toHaveText(config.retentionNotice);await expect(page.locator('#policy-state')).not.toContainText('Development');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('phone-only users can verify SMS before deleting an existing account without creating a user',async({page})=>{
 await page.route('**/api/public-config',route=>route.fulfill({json:{...config,accountDeletion:{...config.accountDeletion,phoneEnabled:true}}}));
 await page.route('https://identity.example.test/auth/v1/otp',async route=>{expect(route.request().postDataJSON()).toEqual({phone:'+919876543210',channel:'sms',create_user:false});await route.fulfill({json:{}})});
 await page.route('https://identity.example.test/auth/v1/verify',async route=>{expect(route.request().postDataJSON()).toEqual({phone:'+919876543210',token:'123456',type:'sms'});await route.fulfill({json:{access_token:'phone-account-jwt',user:{phone:'+919876543210'}}})});
 await page.route('**/api/cloud/account',async route=>{expect(route.request().headers().authorization).toBe('Bearer phone-account-jwt');await route.fulfill({json:{deleted:true}})});
 await page.goto('/delete-account');await page.getByLabel('Verification method').selectOption('phone');await page.getByLabel('Account phone number (including country code)',{exact:true}).fill('+919876543210');await page.getByRole('button',{name:'Send SMS verification code'}).click();await page.getByLabel('SMS verification code',{exact:true}).fill('123456');await page.getByRole('button',{name:'Verify my account'}).click();await expect(page.locator('#verified-email')).toContainText('+919876543210');await page.locator('#confirm-delete').check();await page.getByRole('button',{name:'Delete my account permanently'}).click();await expect(page.locator('#status')).toContainText('were deleted');
});
