import {test} from 'node:test';
import assert from 'node:assert/strict';
import {supportChannels,supportReport} from '../src/support-model.mjs';
test('support contacts allow only explicit email, international phone and credential-free HTTPS links',()=>{
 assert.deepEqual(supportChannels(),{email:null,phone:null,url:null,privacy:null});
 assert.deepEqual(supportChannels({email:' help@daari.test ',phone:'+919876543210',url:'https://daari.test/support',privacy:'https://daari.test/privacy'}),{email:'help@daari.test',phone:'+919876543210',url:'https://daari.test/support',privacy:'https://daari.test/privacy'});
 for(const phone of ['112','100','108','919876543210','+91 9876543210','+0123456789','+919876543210?x=1'])assert.equal(supportChannels({phone}).phone,null);
 for(const url of ['javascript:alert(1)','http://daari.test','https://user:secret@daari.test','file:///tmp/support'])assert.equal(supportChannels({url}).url,null);
 for(const email of ['a@b.test?bcc=x@y.test','a@b.test\r\nBcc:x@y.test','bad'])assert.equal(supportChannels({email}).email,null);
});
test('issue draft includes only specified app and OS metadata, with no automatic personal-data attachment',()=>{
 const report=supportReport({version:'0.3.0',platform:'android',os:'37',token:'private',location:'private-location'});
 assert.match(report,/App: 0.3.0/);assert.match(report,/Device: android 37/);assert.doesNotMatch(report,/private/);assert.match(report,/Steps to reproduce/);
});
