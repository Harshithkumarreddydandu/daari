import {mkdir,readFile,writeFile,rename} from 'node:fs/promises';
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import path from 'node:path';
// Schema migration v1: encrypted document store, one Node process per directory.
export function createSafetyStore(directory,key){
 if(!/^[a-f0-9]{64}$/i.test(key||''))return null;
 const secret=Buffer.from(key,'hex'),file=path.join(directory,'safety-v1.enc');let queue=Promise.resolve();
 async function read(){try{const raw=JSON.parse(await readFile(file,'utf8'));const decipher=createDecipheriv('aes-256-gcm',secret,Buffer.from(raw.iv,'hex'));decipher.setAuthTag(Buffer.from(raw.tag,'hex'));const db=JSON.parse(Buffer.concat([decipher.update(Buffer.from(raw.data,'base64')),decipher.final()]).toString());if(db.schema!==1)throw Error('Unsupported safety schema');return db}catch(e){if(e.code==='ENOENT')return {schema:1,accounts:{},shares:{},jobs:{},webhookEvents:{}};throw e}}
 async function write(db){await mkdir(directory,{recursive:true,mode:0o700});const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',secret,iv);const data=Buffer.concat([cipher.update(JSON.stringify(db)),cipher.final()]);const temp=file+'.tmp';await writeFile(temp,JSON.stringify({iv:iv.toString('hex'),tag:cipher.getAuthTag().toString('hex'),data:data.toString('base64')}),{mode:0o600});await rename(temp,file)}
 return {transaction(action){const task=queue.then(async()=>{const db=await read();const result=await action(db);await write(db);return result});queue=task.catch(()=>{});return task}};
}
export function memorySafetyStore(){let db={schema:1,accounts:{},shares:{},jobs:{},webhookEvents:{}};let queue=Promise.resolve();return {transaction(action){const task=queue.then(async()=>{const copy=structuredClone(db),result=await action(copy);db=copy;return result});queue=task.catch(()=>{});return task}}}
