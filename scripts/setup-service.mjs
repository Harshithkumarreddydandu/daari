import {randomBytes} from 'node:crypto';
import {writeFile,readFile} from 'node:fs/promises';
import {serverOrigin} from '../mobile/src/server-origin.mjs';
const value=process.argv[2];
if(!value){console.error('Usage: node scripts/setup-service.mjs https://your-domain.example\nCreates a private .env without printing credentials. Existing files are never overwritten.');process.exit(1)}
try{
 const origin=serverOrigin(value);
 if(!origin||new URL(origin).port)throw Error('Use a public domain with standard HTTPS port 443.');
 const domain=new URL(origin).hostname;
 const template=await readFile(new URL('../.env.example',import.meta.url),'utf8');
 const output=template.replace(/^SAFETY_PUBLIC_ORIGIN=.*$/m,'SAFETY_PUBLIC_ORIGIN='+origin).replace(/^SAFETY_ENCRYPTION_KEY=.*$/m,'SAFETY_ENCRYPTION_KEY='+randomBytes(32).toString('hex')).replace(/^SAFETY_ENROLLMENT_CODE=.*$/m,'SAFETY_ENROLLMENT_CODE='+randomBytes(24).toString('hex'))+'\nDAARI_DOMAIN='+domain+'\n';
 await writeFile(new URL('../.env',import.meta.url),output,{mode:0o600,flag:'wx'});
 console.log('Created private .env. Back it up securely; keys are not printed.\nNext: docker compose --env-file .env -f deploy/compose.yaml up -d --build\nSMS remains disabled until an authorized gateway is configured.');
}catch(error){console.error(error.code==='EEXIST'?'Existing .env preserved. Edit it privately to configure your domain/gateway.':error.message);process.exitCode=1}
