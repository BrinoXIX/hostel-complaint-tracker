create table hostel.verification (
 email text primary key,
 digest text not null,
 delivery text unique,
 sent timestamptz not null default now(),
 attempts int not null default 0
);
alter table hostel.verification enable row level security;
do $$ begin
 if exists(select from pg_roles where rolname='hostel_runtime') then
  grant select,insert,update,delete on hostel.verification to hostel_runtime;
  create policy verification_server on hostel.verification for all to hostel_runtime using(true) with check(true);
 end if;
end $$;
