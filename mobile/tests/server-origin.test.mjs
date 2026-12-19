import {test} from 'node:test';
import assert from 'node:assert/strict';
import {serverOrigin} from '../src/server-origin.mjs';
test('server address accepts only a bare HTTPS origin and normalizes it',()=>{
 assert.equal(serverOrigin(' https://DAARI.example:443/ '),'https://daari.example');
 assert.equal(serverOrigin('https://daari.example:8443'),'https://daari.example:8443');
 assert.equal(serverOrigin(''),'');
 for(const value of ['http://daari.example','https://a:b@daari.example','https://daari.example/api','https://daari.example/?token=x','https://daari.example/#x','file:///tmp/server','wrong'])assert.throws(()=>serverOrigin(value));
});
