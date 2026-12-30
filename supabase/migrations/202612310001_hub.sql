create table hostel.events (
 id serial primary key, ticket uuid references hostel.complaints on delete cascade,
 author uuid references hostel.users, kind text not null, body text not null default '',
 created timestamptz not null default now()
);
create index events_ticket on hostel.events(ticket,id);
create table hostel.preferences (
 person uuid primary key references hostel.users on delete cascade,
 portrait text, avatar int default 0, seen int default 0
);
create table hostel.expenses (
 id serial primary key, ticket uuid references hostel.complaints on delete set null,
 label text not null, item text not null, paise integer not null check(paise>0),
 created timestamptz not null default now()
);
-- Retain a cost record even if the associated complaint is removed.
do $$ declare t text; begin
 foreach t in array array['events','preferences','expenses'] loop
 execute format('alter table hostel.%I enable row level security',t);
 if exists(select from pg_roles where rolname='hostel_runtime') then
 execute format('grant select,insert,update,delete on hostel.%I to hostel_runtime',t);
 execute format('create policy server_only on hostel.%I for all to hostel_runtime using(true) with check(true)',t);
 end if;
 end loop;
 if exists(select from pg_roles where rolname='hostel_runtime') then
 grant usage on sequence hostel.events_id_seq,hostel.expenses_id_seq to hostel_runtime;
 end if;
end $$;
-- Record workflow changes in the same transaction as each complaint update.
create function hostel.track_issue() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' then
  insert into hostel.events(ticket,kind,created) values(new._id,'Open',new."createdAt");
 else
  if old."assignedTo" is distinct from new."assignedTo" then
   insert into hostel.events(ticket,kind,body) select new._id,'Assigned',name from hostel.users where _id=new."assignedTo";
  end if;
  if new.status<>old.status then
   insert into hostel.events(ticket,kind) values(new._id,new.status);
  end if;
  if new.rating is distinct from old.rating then
   insert into hostel.events(ticket,kind,body) values(new._id,'Rated',new.rating::text);
  end if;
 end if;
 return new;
end $$;
create trigger track_issue after insert or update on hostel.complaints for each row execute function hostel.track_issue();
