import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
const place={id:'home',label:'Home',destination:{latitude:17,longitude:78},radiusMeters:2000,travelMode:'train'};
test('actual Postgres migration enforces user isolation, revision checks, quotas and cascade deletion',async t=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
   create schema auth; create table auth.users(id uuid primary key);
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   grant usage on schema public,auth to anon,authenticated,service_role;
   grant execute on function auth.uid() to anon,authenticated,service_role;
   insert into auth.users(id) values('${A}'),('${B}');`);
  await db.exec(await readFile(new URL('../supabase/migrations/202612180001_managed_cloud.sql',import.meta.url),'utf8'));
  const asUser=(id,sql,args=[])=>db.transaction(async tx=>{await tx.exec('set local role authenticated');await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[id]);return tx.query(sql,args)});
  const asService=(sql,args=[])=>db.transaction(async tx=>{await tx.exec('set local role service_role');return tx.query(sql,args)});
  await t.test('save validates and strips fields, and backup reads obey RLS',async()=>{
   const saved=await asUser(A,'select public.daari_save_places($1::jsonb,0) as backup',[JSON.stringify([{...place,medical:'never store'}])]);
   assert.equal(saved.rows[0].backup.revision,1);assert.equal(saved.rows[0].backup.places[0].medical,undefined);
   assert.equal((await asUser(A,'select * from public.daari_place_backups')).rows.length,1);
   assert.equal((await asUser(B,'select * from public.daari_place_backups')).rows.length,0);
   await assert.rejects(asUser(A,'select public.daari_save_places($1::jsonb,0)',[JSON.stringify([place])]),e=>e.code==='PT409');
  });
  await t.test('direct writes, anonymous writes and malformed backups are rejected',async()=>{
   await assert.rejects(asUser(B,'insert into public.daari_place_backups(user_id) values($1)',[B]),e=>e.code==='42501');
   await assert.rejects(db.transaction(async tx=>{await tx.exec('set local role anon');await tx.query('select public.daari_save_places($1::jsonb,0)',['[]'])}),e=>e.code==='42501');
   for(const value of [[{...place,radiusMeters:2}],[place,place],[{...place,destination:{latitude:100,longitude:0}}],[{...place,origin:{latitude:1,longitude:2}}]])await assert.rejects(asUser(B,'select public.daari_save_places($1::jsonb,0)',[JSON.stringify(value)]),e=>e.code==='PT400');
  });
  await t.test('AI reservation is server-only and enforces per-user cooldown and deployment budget',async()=>{
   await assert.rejects(asUser(A,'select public.daari_reserve_ai($1,200)',[A]),e=>e.code==='42501');
   await asService('select public.daari_reserve_ai($1,200)',[A]);
   await assert.rejects(asService('select public.daari_reserve_ai($1,200)',[A]),e=>e.code==='PT429');
   await assert.rejects(asService('select public.daari_reserve_ai($1,1)',[B]),e=>e.code==='PT429');
   assert.equal((await db.query('select attempts from public.daari_ai_daily_usage')).rows[0].attempts,1);
  });
  await t.test('deleting the auth user removes their backup and user-linked usage',async()=>{
   await db.query('delete from auth.users where id=$1',[A]);
   assert.equal((await db.query('select * from public.daari_place_backups')).rows.length,0);
   assert.equal((await db.query('select * from public.daari_ai_user_usage')).rows.length,0);
  });
 }finally{await db.close()}
});
