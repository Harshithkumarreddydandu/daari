import {test} from 'node:test';
import assert from 'node:assert/strict';
import {appleCallbackCode} from '../src/apple-auth-model.mjs';
test('Apple callback rejects unsolicited origins, mismatched flows, injected tokens and duplicate parameters',()=>{
 assert.equal(appleCallbackCode('daari://auth/callback?flow=expected&code=verified','expected'),'verified');
 for(const url of ['https://evil.test/auth/callback?flow=expected&code=evil','daari://auth/callback?flow=other&code=evil','daari://auth/callback?flow=expected&code=ok#access_token=evil','daari://auth/callback?flow=expected&flow=other&code=ok','daari://auth/callback?flow=expected&code=one&code=two','daari://auth/callback?flow=expected&error=denied','daari://auth/callback?flow=expected'])assert.throws(()=>appleCallbackCode(url,'expected'));
});
