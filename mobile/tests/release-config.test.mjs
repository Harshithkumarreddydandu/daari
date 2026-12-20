import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
const config=createRequire(import.meta.url)('../app.config.js');
test('store configuration rejects missing values and development providers',()=>{
 const fixtures={EXPO_PUBLIC_SUPABASE_URL:'https://identity.release-fixture.dev',EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture',DAARI_RELEASE_BUILD:'true',EXPO_PUBLIC_DAARI_API_URL:'https://api.release-fixture.dev',EXPO_PUBLIC_DAARI_SEARCH_URL:'https://search.release-fixture.dev/api/',EXPO_PUBLIC_MAP_TILE_URL:'https://tiles.release-fixture.dev/{z}/{x}/{y}.png',EXPO_PUBLIC_MAP_ATTRIBUTION:'Licensed test fixture',EXPO_PUBLIC_DAARI_PRIVACY_URL:'https://release-fixture.dev/privacy',EXPO_PUBLIC_DAARI_SUPPORT_URL:'https://release-fixture.dev/support',EAS_PROJECT_ID:'12345678-1234-1234-1234-123456789abc'};
 const original=Object.fromEntries(Object.keys(fixtures).map(key=>[key,process.env[key]]));
 try{
  for(const key of Object.keys(fixtures))delete process.env[key];process.env.DAARI_RELEASE_BUILD='true';assert.throws(()=>config(),/missing/);
  Object.assign(process.env,fixtures);assert.equal(config().extra.eas.projectId,fixtures.EAS_PROJECT_ID);
  process.env.EXPO_PUBLIC_DAARI_SEARCH_URL='https://photon.komoot.io/api/';assert.throws(()=>config(),/production map and search/);
  process.env.EXPO_PUBLIC_DAARI_SEARCH_URL=fixtures.EXPO_PUBLIC_DAARI_SEARCH_URL;
  process.env.EXPO_PUBLIC_DAARI_API_URL='https://your-daari.example';assert.throws(()=>config(),/public HTTPS/);
  process.env.EXPO_PUBLIC_DAARI_API_URL='https://user:secret@api.release-fixture.dev';assert.throws(()=>config(),/public HTTPS/);
 }finally{for(const [key,value] of Object.entries(original))if(value===undefined)delete process.env[key];else process.env[key]=value}
});
test('notification alarm sound and phone intent queries plugin are present in mobile config',()=>{
 const app=createRequire(import.meta.url)('../app.json').expo;
 const notif=app.plugins.find(p=>Array.isArray(p)&&p[0]==='expo-notifications');
 assert.ok(notif&&Array.isArray(notif[1].sounds)&&notif[1].sounds.includes('./assets/sounds/daari_alarm.wav'));
 assert.equal(existsSync(new URL('../assets/sounds/daari_alarm.wav',import.meta.url)),true);
 assert.equal(app.plugins.includes('./plugins/withPhoneQueries'),true);
 assert.equal(existsSync(new URL('../plugins/withPhoneQueries.js',import.meta.url)),true);
});
