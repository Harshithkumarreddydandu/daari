import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publicConfiguration} from './public-config.mjs';
import {inspectCloud} from '../scripts/cloud-checks.mjs';
test('public configuration exposes only the publishable key and operator details',()=>{
 const env={SUPABASE_URL:'https://identity.test',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture',SUPABASE_SECRET_KEY:'sb_secret_never-expose',OPENAI_API_KEY:'model-never-expose',DAARI_OPERATOR_NAME:'Test Operator',DAARI_SUPPORT_EMAIL:'support@operator.test',DAARI_POLICY_EFFECTIVE_DATE:'2026-12-18',DAARI_BACKUP_RETENTION_NOTICE:'Fixture retention notice'};
 const d=publicConfiguration(env);assert.equal(d.policyConfigured,true);assert.equal(d.accountDeletion.publishableKey,'sb_publishable_fixture');assert.ok(!JSON.stringify(d).includes('never-expose'));
 assert.equal(publicConfiguration({...env,DAARI_POLICY_EFFECTIVE_DATE:'2026-02-31'}).policyConfigured,false);
 assert.equal(publicConfiguration({...env,DAARI_SUPPORT_EMAIL:'bad\r\nemail@operator.test'}).supportEmail,null);
 assert.equal(publicConfiguration({}).accountDeletion.enabled,false);
 assert.equal(publicConfiguration({...env,DAARI_PHONE_AUTH_ENABLED:'true'}).accountDeletion.phoneEnabled,true);
 assert.equal(publicConfiguration({DAARI_PHONE_AUTH_ENABLED:'true'}).accountDeletion.phoneEnabled,false);
 assert.equal(publicConfiguration({DAARI_SUPPORT_PHONE:'+919876543210'}).supportPhone,'+919876543210');
 for(const phone of ['112','+91 9876543210','+919876543210?x=1','+0123456789'])assert.equal(publicConfiguration({DAARI_SUPPORT_PHONE:phone}).supportPhone,null);
});
test('cloud doctor performs only read requests and never prints secrets or backup contents',async()=>{
 const calls=[];const fetcher=async(url,opts)=>{calls.push({url,opts});if(url.endsWith('/api/health'))return Response.json({status:'ok'});if(url.endsWith('/api/cloud/capabilities'))return Response.json({authentication:'supabase-email-otp',savedPlaceBackup:true});if(url.endsWith('/api/public-config'))return Response.json({policyConfigured:true,accountDeletion:{enabled:true}});if(url.endsWith('/api/cloud/account'))return new Response('{}',{status:401});if(url.endsWith('/api/cloud/places'))return Response.json({revision:1,places:[{label:'private-destination'}]});return new Response('<!doctype html>',{headers:{'content-type':'text/html','content-security-policy':"default-src 'none'"}})};
 const report=await inspectCloud('https://daari.test',{fetcher,accessToken:'private-token'});assert.equal(report.ready,true);assert.ok(!JSON.stringify(report).includes('private-token'));assert.ok(!JSON.stringify(report).includes('private-destination'));
 assert.ok(calls.every(call=>call.opts.method===undefined));assert.equal(calls.filter(c=>c.opts.headers.Authorization).length,1);
 const denied=await inspectCloud('https://user:secret@daari.test',{fetcher});assert.equal(denied.ready,false);assert.ok(!JSON.stringify(denied).includes('secret@'));
});
test('cloud doctor rejects unconfigured or unreachable services honestly',async()=>{
 const report=await inspectCloud('http://localhost:4173',{allowLocal:true,fetcher:async()=>{throw Error('sensitive-provider-error')}});assert.equal(report.ready,false);assert.ok(!JSON.stringify(report).includes('sensitive-provider-error'));
 assert.equal((await inspectCloud('http://localhost:4173')).ready,false);
});
