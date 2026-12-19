-- Apply once through Supabase migrations. Public clients can read only their own backup.
-- Mutations go through validated, revision-aware functions; quota reservation is server-only.
create table public.daari_place_backups (
 user_id uuid primary key references auth.users(id) on delete cascade,
 places jsonb not null default '[]'::jsonb,
 revision bigint not null default 0 check (revision >= 0),
 updated_at timestamptz not null default now()
);
alter table public.daari_place_backups enable row level security;
revoke all on public.daari_place_backups from anon, authenticated;
grant select on public.daari_place_backups to authenticated;
create policy own_backup on public.daari_place_backups for select to authenticated using ((select auth.uid())=user_id);

create table public.daari_ai_user_usage (
 user_id uuid primary key references auth.users(id) on delete cascade,
 day date not null,
 attempts integer not null,
 last_at timestamptz not null
);
create table public.daari_ai_daily_usage (
 day date primary key,
 attempts integer not null
);
alter table public.daari_ai_user_usage enable row level security;
alter table public.daari_ai_daily_usage enable row level security;
revoke all on public.daari_ai_user_usage, public.daari_ai_daily_usage from anon, authenticated;

create function public.daari_save_places(p_places jsonb,p_revision bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); item jsonb; entry jsonb; clean jsonb:='[]'; ids text[]:='{}'; result public.daari_place_backups;
begin
 if uid is null then raise sqlstate 'PT401' using message='Sign in required'; end if;
 if p_revision is null or p_revision<0 or p_revision>9007199254740990 or jsonb_typeof(p_places) is distinct from 'array' then raise sqlstate 'PT400' using message='Invalid backup'; end if;
 if jsonb_array_length(p_places)>50 then raise sqlstate 'PT400' using message='Too many places'; end if;
 for item in select value from jsonb_array_elements(p_places) loop
  if jsonb_typeof(item) is distinct from 'object'
   or jsonb_typeof(item->'id') is distinct from 'string' or length(item->>'id') not between 1 and 200
   or (item->>'id')=any(ids)
   or jsonb_typeof(item->'label') is distinct from 'string' or length(item->>'label') not between 1 and 120
   or jsonb_typeof(item->'destination'->'latitude') is distinct from 'number'
   or jsonb_typeof(item->'destination'->'longitude') is distinct from 'number'
   or jsonb_typeof(item->'radiusMeters') is distinct from 'number'
   then raise sqlstate 'PT400' using message='Invalid destination'; end if;
  if (item->'destination'->>'latitude')::numeric not between -90 and 90
   or (item->'destination'->>'longitude')::numeric not between -180 and 180
   or (item->>'radiusMeters')::numeric not between 500 and 100000
   or coalesce(item->>'travelMode','other') not in ('bus','train','other')
   then raise sqlstate 'PT400' using message='Invalid destination settings'; end if;
  -- Keep only supported destination fields. Contacts/history are not part of this backup.
  entry:=jsonb_build_object('id',item->>'id','label',item->>'label','destination',jsonb_build_object('latitude',item->'destination'->'latitude','longitude',item->'destination'->'longitude'),'radiusMeters',item->'radiusMeters','travelMode',coalesce(item->>'travelMode','other'));
  if item ? 'origin' then
   if jsonb_typeof(item->'origin'->'latitude') is distinct from 'number'
    or jsonb_typeof(item->'origin'->'longitude') is distinct from 'number'
    or jsonb_typeof(item->'originLabel') is distinct from 'string' or length(item->>'originLabel') not between 1 and 120
    then raise sqlstate 'PT400' using message='Invalid origin'; end if;
   if (item->'origin'->>'latitude')::numeric not between -90 and 90 or (item->'origin'->>'longitude')::numeric not between -180 and 180 then raise sqlstate 'PT400' using message='Invalid origin coordinates'; end if;
   entry:=entry||jsonb_build_object('origin',jsonb_build_object('latitude',item->'origin'->'latitude','longitude',item->'origin'->'longitude'),'originLabel',item->>'originLabel');
  end if;
  clean:=clean||jsonb_build_array(entry);
  ids:=array_append(ids,item->>'id');
 end loop;
 -- The row lock also serializes first writes from two different devices.
 insert into public.daari_place_backups(user_id) values(uid) on conflict do nothing;
 select * into result from public.daari_place_backups where user_id=uid for update;
 if result.revision<>p_revision then raise sqlstate 'PT409' using message='Backup revision conflict'; end if;
 update public.daari_place_backups set places=clean,revision=p_revision+1,updated_at=now() where user_id=uid returning * into result;
 return jsonb_build_object('places',result.places,'revision',result.revision,'updatedAt',floor(extract(epoch from result.updated_at)*1000));
end $$;
revoke all on function public.daari_save_places(jsonb,bigint) from public,anon;
grant execute on function public.daari_save_places(jsonb,bigint) to authenticated;

create function public.daari_reserve_ai(p_user_id uuid,p_limit integer) returns void
language plpgsql security definer set search_path='' as $$
declare d date:=(now() at time zone 'UTC')::date; total integer; usage public.daari_ai_user_usage;
begin
 if p_limit is null or p_limit not between 1 and 10000 then raise sqlstate 'PT400' using message='Invalid quota'; end if;
 -- Lock global then user consistently, so reservations remain safe across API instances.
 insert into public.daari_ai_daily_usage(day,attempts) values(d,0) on conflict do nothing;
 select attempts into total from public.daari_ai_daily_usage where day=d for update;
 insert into public.daari_ai_user_usage(user_id,day,attempts,last_at) values(p_user_id,d,0,'epoch') on conflict do nothing;
 select * into usage from public.daari_ai_user_usage where user_id=p_user_id for update;
 if total>=p_limit or (usage.day=d and usage.attempts>=20) or now()-usage.last_at<interval '3 seconds' then raise sqlstate 'PT429' using message='AI request limit'; end if;
 update public.daari_ai_daily_usage set attempts=attempts+1 where day=d;
 update public.daari_ai_user_usage set day=d,attempts=case when usage.day=d then usage.attempts+1 else 1 end,last_at=now() where user_id=p_user_id;
 delete from public.daari_ai_daily_usage where day<d-7;
end $$;
revoke all on function public.daari_reserve_ai(uuid,integer) from public,anon,authenticated;
grant execute on function public.daari_reserve_ai(uuid,integer) to service_role;
