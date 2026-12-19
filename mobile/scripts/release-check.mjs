import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const checks=[];
const check=(name,ok,detail)=>checks.push({name,ok:!!ok,detail});
const [major,minor]=process.versions.node.split('.').map(Number);
check('Node runtime',(major>22||major===22&&minor>=13),'Use Node 22.13 or newer for Expo builds.');
try{process.env.DAARI_RELEASE_BUILD='true';require('../app.config.js')();check('Production app configuration',true,'HTTPS providers, privacy/support pages and Expo project ID present.')}catch(error){check('Production app configuration',false,error.message)}
const evidence=['DAARI_ANDROID_DEVICE_TESTED','DAARI_IOS_DEVICE_TESTED','DAARI_PRIVACY_REVIEWED','DAARI_STORE_ACCOUNTS_READY','DAARI_CLOUD_DEPLOYED','DAARI_AI_EVALUATED','DAARI_PUBLIC_AUTH_READY'];
if(process.env.EXPO_PUBLIC_DAARI_PHONE_AUTH_ENABLED==='true')evidence.push('DAARI_PHONE_AUTH_TESTED');
if(process.env.EXPO_PUBLIC_DAARI_APPLE_AUTH_ENABLED==='true')evidence.push('DAARI_APPLE_AUTH_TESTED');
for(const key of evidence)check(key,process.env[key]==='true','Set only after collecting and reviewing evidence; see docs/AI-CLOUD-RELEASE.md.');
console.log(JSON.stringify({ready:checks.every(c=>c.ok),checks},null,2));
process.exitCode=checks.every(c=>c.ok)?0:1;
