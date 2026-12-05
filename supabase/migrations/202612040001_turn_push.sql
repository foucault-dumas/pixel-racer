-- Additive: no change to existing rooms, identities, or racing rules.
begin;
create table public.pixel_racer_push (
  room_id uuid not null references public.pixel_racer_rooms(id) on delete cascade,
  player_id integer not null check (player_id between 0 and 5),
  endpoint_hash text not null check (endpoint_hash ~ '^[a-f0-9]{64}$'),
  subscription jsonb not null check (jsonb_typeof(subscription)='object' and octet_length(subscription::text)<4096),
  updated_at timestamptz not null default now(),
  primary key (room_id,player_id,endpoint_hash)
);
alter table public.pixel_racer_push enable row level security;
revoke all on public.pixel_racer_push from public,anon,authenticated;
grant select,insert,update,delete on public.pixel_racer_push to service_role;

create function public.pixel_racer_save_push(room_key uuid,player_key integer,endpoint_key text,push_data jsonb)
returns void language plpgsql security invoker set search_path='' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(room_key::text||':'||player_key::text,0));
  if not exists(select 1 from public.pixel_racer_push where room_id=room_key and player_id=player_key and endpoint_hash=endpoint_key)
     and (select count(*) from public.pixel_racer_push where room_id=room_key and player_id=player_key)>=5 then
    raise exception 'Five devices maximum per player and room';
  end if;
  insert into public.pixel_racer_push(room_id,player_id,endpoint_hash,subscription)
    values(room_key,player_key,endpoint_key,push_data)
    on conflict(room_id,player_id,endpoint_hash) do update set subscription=excluded.subscription,updated_at=now();
end;
$$;
revoke all on function public.pixel_racer_save_push(uuid,integer,text,jsonb) from public,anon,authenticated;
grant execute on function public.pixel_racer_save_push(uuid,integer,text,jsonb) to service_role;
commit;
