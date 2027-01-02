-- Pilot accounts stay unassigned until enrollment. Station codes are durable inventory owners.
create table tt.stations(
 code text primary key references tt.people(code),
 label text not null unique,
 enabled boolean not null default true
);
alter table tt.people add column status text not null default 'active'
 check(status in ('active','disabled','pending','rejected'));
update tt.people set status='disabled' where not enabled;
insert into tt.people(code,kind,label) values
 ('S01','station','Faridabad 01'),('S03','station','Gurugram 03'),
 ('S04','station','Delhi 04'),('S05','station','Noida 05');
insert into tt.stations(code,label) select code,label from tt.people where kind='station';
create table tt.station_members(
 person text primary key references tt.people(code),
 station text not null references tt.stations(code)
);
create index by_station on tt.station_members(station);
insert into tt.station_members select code,code from tt.stations;
insert into tt.station_members values ('R01','S02');
alter table tt.packs add column station text references tt.stations(code),
 add column condition text check(condition in ('clear','marked'));
update tt.packs set station=case when holder like 'S%' then holder else 'S02' end;
alter table tt.packs drop constraint packs_state_check;
alter table tt.packs add constraint packs_state_check check(state in
 ('available','issued','charging','inspection','missing','to_repair','repair','returning','retired'));
create index packs_station on tt.packs(station,state);
-- Fictional pilot inventory. Counts include D01's issued battery associated with S02.
insert into tt.packs(serial,holder,state,station)
 select code||'-'||lpad(n::text,3,'0'),code,case when n%8=0 then 'charging' else 'available' end,code
 from (values ('S01',25),('S02',27),('S03',35),('S04',40),('S05',25)) v(code,total)
 cross join lateral generate_series(1,total) n;
create table tt.incidents(
 id uuid primary key default gen_random_uuid(), serial text not null references tt.packs(serial),
 category text not null check(category in ('damage','missing','emergency','mismatch')),
 description text not null,author text not null references tt.people(code),station text references tt.stations(code),
 status text not null default 'open' check(status in ('open','appealed','closed')),
 created timestamptz not null default clock_timestamp()
);
create unique index open_incident on tt.incidents(serial,category) where status<>'closed';
create index incident_author on tt.incidents(author,created desc);
create index incident_station on tt.incidents(station,created desc);
create table tt.repairs(
 id uuid primary key default gen_random_uuid(),serial text not null references tt.packs(serial),
 station text not null references tt.stations(code),status text not null default 'sent'
 check(status in ('sent','received','requested','approved','completed')),
 created timestamptz not null default clock_timestamp()
);
create unique index active_repair on tt.repairs(serial) where status<>'completed';
create index repair_site on tt.repairs(station,created desc);
create table tt.activity(
 id uuid primary key default gen_random_uuid(),ref text not null,serial text references tt.packs(serial),
 actor text not null references tt.people(code),action text not null,note text not null,
 created timestamptz not null default clock_timestamp()
);
create index activity_ref on tt.activity(ref,created desc);
create index activity_actor on tt.activity(actor);
create index activity_serial on tt.activity(serial);
create table tt.audits(id uuid primary key default gen_random_uuid(),station text not null references tt.stations(code),
 actor text not null references tt.people(code),serials text[] not null,created timestamptz not null default clock_timestamp());
create index audit_station on tt.audits(station,created desc);
create index audit_actor on tt.audits(actor);
alter table tt.stations enable row level security;
alter table tt.station_members enable row level security;
alter table tt.incidents enable row level security;
alter table tt.repairs enable row level security;
alter table tt.activity enable row level security;
alter table tt.audits enable row level security;
revoke all on all tables in schema tt from public,authenticated,anon;
