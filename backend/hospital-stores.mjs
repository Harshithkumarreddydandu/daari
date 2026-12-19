import {mkdir,readFile,writeFile,open,rename,readdir,unlink} from 'node:fs/promises';
import path from 'node:path';
export function createFileHospitalStore(directory){
 const file=id=>{if(!/^[a-f0-9-]{36}$/i.test(id))throw Error('Invalid request ID');return path.join(directory,id+'.json')};
 const get=async id=>{try{return JSON.parse(await readFile(file(id),'utf8'))}catch(error){if(error.code==='ENOENT')return null;throw error}};
 async function put(id,record){const temporary=file(id)+'.tmp';await writeFile(temporary,JSON.stringify(record),{mode:0o600});await rename(temporary,file(id))}
 return {
  async create(record){await mkdir(directory,{recursive:true,mode:0o700});await writeFile(file(record.id),JSON.stringify(record),{flag:'wx',mode:0o600})},get,
  async claim(id,now){let lock;try{lock=await open(file(id)+'.lock','wx',0o600)}catch(error){if(error.code==='EEXIST')return false;throw error}await lock.close();const record=await get(id);if(!record||record.status!=='ready')return false;await put(id,{...record,status:'sending',updatedAt:now,message:'Awaiting receiving-service acknowledgement.'});return true},
  async finish(id,result){const record=await get(id);if(!record)throw Error('Request missing');await put(id,{...record,...result})},
  async cleanup(now){await mkdir(directory,{recursive:true,mode:0o700});for(const name of (await readdir(directory)).filter(n=>/^[a-f0-9-]{36}\.json$/i.test(n)).slice(0,1000)){const id=name.slice(0,-5),record=await get(id);if(record&&now-record.createdAt>86400000){await unlink(file(id));await unlink(file(id)+'.lock').catch(()=>{})}}}
 };
}
