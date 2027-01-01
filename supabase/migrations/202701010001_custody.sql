-- Single pilot station. Only the authenticated RPC is exposed via the Data API.
create schema tt;
revoke all on schema tt from public, anon, authenticated;
grant usage on schema tt to authenticated;
create table tt.people (
 code text primary key check(code ~ '^[A-Z0-9-]{2,32}$'),
 account uuid unique references auth.users(id) on delete set null,
 kind text not null check(kind in ('driver','station','admin','repair')),
 label text not null,
 enabled boolean not null default true
);
create table tt.packs (
 serial text primary key,
 holder text not null references tt.people(code),
 state text not null check(state in ('available','issued','inspection','charging','missing')),
 version integer not null default 0
);
create index pack_holder on tt.packs(holder);
create unique index single_driver_pack on tt.packs(holder) where state='issued';
create table tt.transfers (
 id uuid primary key,
 serial text not null references tt.packs(serial),
 sender text not null references tt.people(code),
 receiver text not null references tt.people(code),
 version int not null,
 condition text not null check(condition in ('clear','marked')),
 status text not null default 'pending' check(status in ('pending','confirmed','declined','cancelled','expired')),
 requested timestamptz not null default clock_timestamp(),
 expires timestamptz not null default clock_timestamp()+interval '120 seconds',
 resolved timestamptz,
 check (sender<>receiver)
);
create unique index one_pending on tt.transfers(serial) where status='pending';
create index sender_log on tt.transfers(sender,requested desc);
create index receiver_log on tt.transfers(receiver,requested desc);
create index pack_log on tt.transfers(serial,requested desc);
create table tt.receipts (
 transfer_id uuid primary key references tt.transfers(id),
 serial text not null references tt.packs(serial),
 sender text not null references tt.people(code),
 receiver text not null references tt.people(code),
 condition text not null,
 result text not null,
 confirmed timestamptz not null,
 version int not null,
 unique(serial,version)
);
create index from_log on tt.receipts(sender,confirmed desc);
create index to_log on tt.receipts(receiver,confirmed desc);
alter table tt.people enable row level security;
alter table tt.packs enable row level security;
alter table tt.transfers enable row level security;
alter table tt.receipts enable row level security;
revoke all on all tables in schema tt from public,anon,authenticated;

-- Pilot inventory is synthetic. Accounts are linked separately by the project owner.
insert into tt.people(code,kind,label) values
 ('D01','driver','Pilot driver'),('S02','station','Ballabhgarh 02'),
 ('A01','admin','Operations'),('R01','repair','Repair desk');
insert into tt.packs(serial,holder,state) values
 ('B-1088','D01','issued'),('B-1200','S02','available'),('B-1201','S02','available');

create function tt.custody(cmd text, payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me tt.people;
 peer tt.people;
 pack tt.packs;
 tx tt.transfers;
 rid uuid;
 target text;
 outcome text;
 stamp timestamptz;
begin
 select * into me from tt.people where account=auth.uid() and enabled for share;
 if not found then raise exception 'Account not assigned to this pilot'; end if;
 if cmd='read' then
  return jsonb_build_object(
   'me',jsonb_build_object('code',me.code,'kind',me.kind,'label',me.label),
   'now',clock_timestamp(),
   'packs',coalesce((select jsonb_agg(p order by p.serial) from tt.packs p
      where p.holder=me.code or me.kind='admin' or (me.kind='repair' and p.state='inspection')), '[]'),
   'pending',coalesce((select jsonb_agg(t order by t.requested desc) from tt.transfers t
      where t.status='pending' and t.expires>clock_timestamp()
      and (me.code in (t.sender,t.receiver) or me.kind='admin')), '[]'),
   'receipts',coalesce((select jsonb_agg(x order by x.confirmed desc) from
      (select * from tt.receipts r where me.code in (r.sender,r.receiver) or me.kind='admin'
       order by confirmed desc limit 50) x),'[]'));
 end if;
 if me.kind not in ('driver','station') or cmd is null or cmd not in ('request','confirm','cancel','decline') then
  raise exception 'Action unavailable'; end if;
 rid:=(payload->>'id')::uuid;
 if rid is null then raise exception 'Request ID required'; end if;
 if cmd='request' then
  target:=payload->>'serial';
 else
  select serial into target from tt.transfers where id=rid and me.code in (sender,receiver);
 end if;
 -- Consistent lock order for concurrent initiation, confirmation and retry.
 select * into pack from tt.packs where serial=target for update;
 if not found then raise exception 'Transfer unavailable'; end if;
 select * into tx from tt.transfers where id=rid for update;
 stamp:=clock_timestamp();
 if cmd='request' then
  if tx.id is not null then
   if tx.sender=me.code and tx.serial=target and tx.receiver=payload->>'receiver'
      and tx.condition=payload->>'condition' and tx.version=(payload->>'version')::int then
    return jsonb_build_object('status',case when tx.status='pending' and tx.expires<=stamp then 'expired' else tx.status end);
   end if;
   raise exception 'Request ID already used';
  end if;
  if pack.holder<>me.code or pack.version is distinct from (payload->>'version')::int then
   raise exception 'Custody changed. Refresh and verify the serial.'; end if;
  select * into peer from tt.people where code=payload->>'receiver' and enabled and account is not null for share;
  if not found or peer.kind=me.kind or peer.kind not in ('driver','station') then
   raise exception 'Recipient not enrolled for this transfer'; end if;
  if (me.kind='station' and (pack.state<>'available' or payload->>'condition'<>'clear'))
   or (me.kind='driver' and pack.state<>'issued') then raise exception 'Pack is on hold'; end if;
  update tt.transfers set status='expired',resolved=stamp where serial=target and status='pending' and expires<=stamp;
  if exists(select 1 from tt.transfers where serial=target and status='pending') then
    raise exception 'Already awaiting confirmation'; end if;
  insert into tt.transfers(id,serial,sender,receiver,version,condition,requested,expires)
   values(rid,target,me.code,peer.code,pack.version,payload->>'condition',stamp,stamp+interval '120 seconds');
  return jsonb_build_object('status','pending');
 end if;
 if tx.id is null or (cmd='cancel' and tx.sender<>me.code) or
    (cmd<>'cancel' and tx.receiver<>me.code) then raise exception 'Action unavailable'; end if;
 if tx.status<>'pending' then return jsonb_build_object('status',tx.status); end if;
 if tx.expires<=stamp then outcome:='expired';
 elsif cmd='decline' then outcome:='declined';
 elsif cmd='cancel' then outcome:='cancelled';
 else
  if pack.version<>tx.version or pack.holder<>tx.sender or
     not exists(select 1 from tt.people where code=tx.sender and enabled and account is not null)
     or (me.kind='driver' and pack.state<>'available') or (me.kind='station' and pack.state<>'issued')
    then raise exception 'Custody changed. Refresh and verify the serial.'; end if;
  if me.kind='driver' and exists(select 1 from tt.packs where holder=me.code and state='issued')
   then raise exception 'Return your current pack first'; end if;
  update tt.packs set holder=me.code,version=version+1,
   state=case when me.kind='driver' then 'issued' when tx.condition='marked' then 'inspection' else 'charging' end
   where serial=target returning * into pack;
  insert into tt.receipts values(rid,target,tx.sender,me.code,tx.condition,pack.state,stamp,pack.version);
  outcome:='confirmed';
 end if;
 update tt.transfers set status=outcome,resolved=stamp where id=rid;
 return jsonb_build_object('status',outcome);
end $$;
revoke all on function tt.custody(text,jsonb) from public,anon,authenticated;
grant execute on function tt.custody(text,jsonb) to authenticated;
create function public.trytrack(cmd text,payload jsonb default '{}'::jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select tt.custody(cmd,payload);
$$;
revoke all on function public.trytrack(text,jsonb) from public,anon,authenticated;
grant execute on function public.trytrack(text,jsonb) to authenticated;
