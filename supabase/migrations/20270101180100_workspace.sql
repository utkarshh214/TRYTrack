-- Helpers run only under the restricted dispatcher, never exposed directly.
create function tt.enrolled(who text) returns boolean language sql stable set search_path='' as $$
 select exists(select from tt.people p left join tt.station_members m on p.code=m.person
 where p.enabled and p.status='active' and p.account is not null and
 ((p.kind='driver' and p.code=who) or (p.kind='station' and m.station=who and exists(select from tt.stations where code=who and enabled))))
$$;
create function tt.move(cmd text, payload jsonb, me tt.people) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
 peer tt.people;
 pack tt.packs;
 tx tt.transfers;
 rid uuid;
 target text;
 outcome text;
 stamp timestamptz;
begin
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
  if pack.condition='marked' and payload->>'condition'<>'marked' then raise exception 'Inspection required for reported damage'; end if;
  if pack.holder<>me.code or pack.version is distinct from (payload->>'version')::int then
   raise exception 'Custody changed. Refresh and verify the serial.'; end if;
  select * into peer from tt.people where code=payload->>'receiver' and tt.enrolled(code) for share;
  if not found or peer.kind=me.kind or peer.kind not in ('driver','station') then
   raise exception 'Recipient not enrolled for this transfer'; end if;
  if (me.kind='station' and (pack.state<>'available' or payload->>'condition'<>'clear'))
   or (me.kind='driver' and pack.state<>'issued') then raise exception 'Pack is on hold'; end if;
  update tt.transfers set status='expired',resolved=stamp where serial=target and status='pending' and expires<=stamp;
  if exists(select 1 from tt.transfers where serial=target and status='pending') then
    raise exception 'Already awaiting confirmation'; end if;
  insert into tt.transfers(id,serial,sender,receiver,version,condition,requested,expires)
   values(rid,target,me.code,peer.code,pack.version,payload->>'condition',stamp,stamp+interval '120 seconds');
  insert into tt.activity(ref,serial,actor,action,note) values(rid::text,target,(select code from tt.people where account=auth.uid()),'request',me.code||' → '||peer.code);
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
     not exists(select 1 from tt.people where code=tx.sender and tt.enrolled(code))
     or (me.kind='driver' and pack.state<>'available') or (me.kind='station' and pack.state<>'issued')
    then raise exception 'Custody changed. Refresh and verify the serial.'; end if;
  if me.kind='driver' and exists(select 1 from tt.packs where holder=me.code and state='issued')
   then raise exception 'Return your current pack first'; end if;
  update tt.packs set holder=me.code,version=version+1,
   condition=tx.condition,station=case when me.kind='station' then me.code else tx.sender end,
   state=case when me.kind='driver' then 'issued' when tx.condition='marked' then 'inspection' else 'charging' end
   where serial=target returning * into pack;
  insert into tt.receipts values(rid,target,tx.sender,me.code,tx.condition,pack.state,stamp,pack.version);
  if tx.condition='marked' then
   insert into tt.incidents(serial,category,description,author,station)
    values(target,'damage','Visible mark recorded on receipt '||rid,tx.sender,pack.station) on conflict do nothing;
  end if;
  outcome:='confirmed';
 end if;
 update tt.transfers set status=outcome,resolved=stamp where id=rid;
 insert into tt.activity(ref,serial,actor,action,note) values(rid::text,target,(select code from tt.people where account=auth.uid()),outcome,tx.sender||' → '||tx.receiver);
 return jsonb_build_object('status',outcome);
end $$;

-- Scope related objects independently. A past receipt does not grant access
-- to the next driver's case or to a pack's current location.
create function tt.snapshot(me tt.people, site text, actor text) returns jsonb
language sql stable set search_path='' as $$
 with cases as materialized (
  select * from tt.incidents i where me.kind='admin'
  or (me.kind='station' and i.station=site) or (me.kind='driver' and i.author=me.code)
 ), jobs as materialized (
  select * from tt.repairs r where me.kind='admin' or (me.kind in ('station','repair') and r.station=site)
 ), slips as materialized (
  select * from tt.receipts r where me.kind='admin' or actor in(r.sender,r.receiver)
  order by confirmed desc limit 250
 ), queue as materialized (
  select * from tt.transfers t where t.status='pending' and t.expires>clock_timestamp()
  and (me.kind='admin' or actor in(t.sender,t.receiver))
 )
 select jsonb_build_object(
 'stations',coalesce((select jsonb_agg(jsonb_build_object('code',code,'label',label) order by code) from tt.stations where enabled and (me.kind in ('driver','admin') or code=site)),'[]'),
 'people',case when me.kind='admin' then coalesce((select jsonb_agg(jsonb_build_object('code',p.code,'kind',p.kind,'status',p.status,'label',p.label,'station',m.station) order by p.code) from tt.people p left join tt.station_members m on p.code=m.person where p.account is not null),'[]') else '[]'::jsonb end,
 'packs',coalesce((select jsonb_agg(p order by p.serial) from tt.packs p where
   me.kind='admin' or p.holder=actor or (me.kind='station' and p.station=site)
   or (me.kind='repair' and exists(select 1 from jobs j where j.serial=p.serial and j.status<>'completed'))),'[]'),
 'incidents',coalesce((select jsonb_agg(i order by created desc) from cases i),'[]'),
 'repairs',coalesce((select jsonb_agg(j order by created desc) from jobs j),'[]'),
 'pending',coalesce((select jsonb_agg(q order by requested desc) from queue q),'[]'),
 'receipts',coalesce((select jsonb_agg(s order by confirmed desc) from slips s),'[]'),
 'activity',coalesce((select jsonb_agg(a order by created desc) from (
  select * from tt.activity e where me.kind='admin' or (e.actor=me.code and e.action='audit' and exists(select from tt.audits d where d.id::text=e.ref and d.station=site))
  or e.ref in(select id::text from cases union all select id::text from jobs
   union all select transfer_id::text from slips union all select id::text from queue)
  order by created desc limit 500) a),'[]'))
$$;

create or replace function tt.custody(cmd text,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me tt.people; other tt.people; pack tt.packs; item tt.incidents; job tt.repairs;
 site text; actor text; target text:=payload->>'serial'; action text:=payload->>'action';
 note text:=btrim(coalesce(payload->>'note','')); category text:=payload->>'category';
 role_name text:=payload->>'kind'; member text:=nullif(payload->>'station',''); stat text:=payload->>'status';
 ref text; snapshot jsonb; counted text[]; transactor tt.people; next_state text; next_step text;
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 -- On hosted Auth, refuse a revoked session even before its JWT expires.
 if (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'session_id') is not null then
   if not exists(select from auth.sessions where user_id=auth.uid() and
     id=(current_setting('request.jwt.claims')::jsonb->>'session_id')::uuid)
    then raise exception 'Session expired. Sign in again.'; end if;
 end if;
 -- A new verified session can only create its own pending driver record.
 select * into me from tt.people where account=auth.uid() for share;
 if not found and cmd='read' then
  insert into tt.people(code,kind,account,label,status,enabled)
   select 'U-'||upper(substr(gen_random_uuid()::text,1,8)),'driver',id,
    coalesce(nullif(left(btrim(raw_user_meta_data->>'full_name'),70),''),'New applicant'),'pending',false
    from auth.users where id=auth.uid() and email_confirmed_at is not null on conflict(account) do nothing;
  select * into me from tt.people where account=auth.uid() for share;
 end if;
 if me.code is null then raise exception 'Account not assigned to this pilot'; end if;
 select m.station into site from tt.station_members m join tt.stations s on s.code=m.station
  where m.person=me.code and s.enabled;
 actor:=case when me.kind='station' then site else me.code end;
 if cmd='read' then
  snapshot:=jsonb_build_object('now',clock_timestamp(),'me',jsonb_build_object(
   'code',me.code,'label',me.label,'kind',me.kind,'station',site,
   'status',case when not me.enabled and me.status='active' then 'disabled' else me.status end));
  if not me.enabled or me.status<>'active' or (me.kind in ('station','repair') and site is null) then
    return snapshot||'{"stations":[],"people":[],"packs":[],"incidents":[],"repairs":[],"receipts":[],"pending":[],"activity":[]}'::jsonb;
  end if;
  return snapshot||tt.snapshot(me,site,actor);
 end if;
 if not me.enabled or me.status<>'active' or (me.kind in ('station','repair') and site is null)
 then raise exception 'Account or membership inactive'; end if;
 if cmd in ('request','cancel','decline','confirm') then
  transactor:=me; transactor.code:=actor;
  return tt.move(cmd,payload,transactor);
 end if;
 if cmd='profile' then
  note:=btrim(payload->>'label');
  if note is null or length(note) not between 2 and 70 then raise exception 'Check display name'; end if;
  update tt.people set label=note where code=me.code;
  return jsonb_build_object('status','Profile updated');
 elsif cmd='manage' and me.kind='admin' then
  select * into other from tt.people where code=payload->>'code' and account is not null and code<>me.code for update;
  if not found or role_name is null or role_name not in ('driver','station','repair','admin')
    or stat is null or stat not in ('active','rejected','disabled','pending')
    then raise exception 'Invalid assignment'; end if;
  if role_name in ('station','repair') and not exists(select from tt.stations where code=member and enabled)
    then raise exception 'Choose a valid station'; end if;
  if role_name in ('driver','admin') then member:=null; end if;
  -- Historical account identities cannot be repurposed as station inventory IDs.
  if other.code in(select code from tt.stations) and (role_name<>'station' or member<>other.code)
   then raise exception 'Station identity is fixed'; end if;
  if role_name<>other.kind and (exists(select from tt.packs where holder=other.code)
   or exists(select from tt.transfers where other.code in(sender,receiver)))
   then raise exception 'Resolve custody and preserve historical role'; end if;
  delete from tt.station_members where person=other.code;
  if member is not null then insert into tt.station_members values(other.code,member); end if;
  update tt.people set kind=role_name,status=stat,enabled=(stat='active') where code=other.code;
  insert into tt.activity(ref,actor,action,note) values(other.code,me.code,'assignment',concat_ws(' · ',role_name,member,stat));
  return jsonb_build_object('status','Assignment recorded');
 elsif cmd='audit' and me.kind='station' then
  if jsonb_typeof(payload->'serials') is distinct from 'array' then raise exception 'Supply serials'; end if;
  select array_agg(distinct x) into counted from jsonb_array_elements_text(payload->'serials') x;
  if counted is null or cardinality(counted)<>jsonb_array_length(payload->'serials')
   or exists(select from unnest(counted) x where not exists(select from tt.packs p where p.serial=x and p.station=site))
   then raise exception 'Check duplicates, unknown or foreign serials'; end if;
  insert into tt.audits(station,actor,serials) values(site,me.code,counted) returning id::text into ref;
  insert into tt.incidents(serial,category,description,author,station)
   select p.serial,'mismatch',case when p.serial=any(counted) then 'Unexpected scan' else 'Missing scan' end,me.code,site
   from tt.packs p where p.station=site and (p.holder=site and p.state not in ('missing','repair','returning','retired'))<>(p.serial=any(counted))
   on conflict do nothing;
  insert into tt.activity(ref,actor,action,note) values(ref,me.code,'audit',site||' · '||cardinality(counted)||' scanned');
  return jsonb_build_object('status','Audit saved');
 end if;
 if cmd not in ('case','report','repair') then raise exception 'Action unavailable'; end if;
 if length(note) not between 1 and 1500 then raise exception 'Provide a note (1–1500 characters)'; end if;
 if cmd='case' then
  select * into item from tt.incidents where id=(payload->>'id')::uuid and
    (me.kind='admin' or (me.kind='station' and station=site) or (me.kind='driver' and author=me.code)) for update;
  if not found then raise exception 'Case unavailable'; end if;
  target:=item.serial; ref:=item.id::text;
  if action='found' and item.category='missing' and item.status='open' and me.kind='station' then
   if not exists(select from tt.packs p where p.serial=target and p.state='missing' and p.station=site)
    then raise exception 'Missing pack unavailable'; end if;
  elsif action='recover' and me.kind='admin' and item.category='missing' and item.status='open'
    and exists(select from tt.activity a where a.ref=item.id::text and a.action='found' and a.actor<>me.code) then
   update tt.packs set state='inspection',holder=item.station,version=version+1 where serial=target and state='missing' and station=item.station;
   if not found then raise exception 'Recovery no longer available'; end if;
   update tt.incidents set status='closed' where id=item.id;
  elsif action='appeal' and me.kind='driver' and item.status='closed' then
   update tt.incidents set status='appealed' where id=item.id;
  elsif item.status='closed' then raise exception 'Case already closed';
  elsif action='statement' and me.kind in ('driver','station') then null;
  elsif action='request' and me.kind='admin' then null;
  elsif me.kind='admin' and item.author<>me.code and
   ((action='decision' and item.category<>'emergency' and (item.category<>'missing' or item.status='appealed')) or (action in ('approve','reject') and item.category='emergency')) then
    update tt.incidents set status='closed' where id=item.id;
  else raise exception 'Case action unavailable'; end if;
 elsif cmd in ('report','repair') then
  select * into pack from tt.packs where serial=target and (me.kind='admin' or
   (me.kind='driver' and holder=actor) or (me.kind in ('station','repair') and station=site)) for update;
  if not found then raise exception 'Battery unavailable'; end if;
  if cmd='report' then
   if not (me.kind='station' or (me.kind='driver' and category in ('damage','missing')))
     or category is null or category not in ('damage','missing','mismatch','emergency') then raise exception 'Report unavailable'; end if;
   insert into tt.incidents(serial,category,description,author,station) values(target,category,note,me.code,pack.station)
     returning id::text into ref;
   if category in ('damage','missing') then
    if pack.state in ('to_repair','repair','returning','retired','missing') then raise exception 'Pack already on hold'; end if;
    update tt.transfers set status='cancelled',resolved=clock_timestamp() where serial=target and status='pending';
    update tt.packs set state=case when category='missing' then 'missing' when holder=station then 'inspection' else state end,
      condition=case when category='damage' then 'marked' else condition end,version=version+1 where serial=target;
   end if;
   action:='report';
  else
   select * into job from tt.repairs where serial=target and status<>'completed' for update;
   if action='send' and me.kind='station' and pack.holder=site and pack.state='inspection' and job.id is null then
    insert into tt.repairs(serial,station) values(target,site) returning * into job;
    next_step:='sent';next_state:='to_repair';
   elsif action='receive' and me.kind='repair' and job.status='sent' then
    next_step:='received';next_state:='repair';
   elsif action='inspect' and me.kind='repair' and job.status='received' then null;
   elsif action='request_return' and me.kind='repair' and job.status='received' and exists(
    select from tt.activity a where a.ref=job.id::text and a.action='inspect') then next_step:='requested';
   elsif action='approve_return' and me.kind='admin' and job.status='requested' then
    next_step:='approved';next_state:='returning';
   elsif action='accept_return' and me.kind='station' and job.status='approved' then
    next_step:='completed';next_state:='charging';
   else raise exception 'Repair action unavailable'; end if;
   ref:=job.id::text;
   if next_step is not null then update tt.repairs set status=next_step where id=job.id; end if;
   if next_state is not null then update tt.packs set state=next_state,version=version+1,
    holder=case when next_state='repair' then me.code when next_state='charging' then site else holder end where serial=target; end if;
  end if;
 else raise exception 'Action unavailable'; end if;
 insert into tt.activity(ref,serial,actor,action,note) values(ref,target,me.code,action,note);
 return jsonb_build_object('status','Recorded','id',ref);
end $$;
revoke all on all functions in schema tt from public,anon,authenticated;
grant execute on function tt.custody(text,jsonb) to authenticated;
