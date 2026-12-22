-- The Edge Function uses the managed connection, then assumes the restricted
-- role inside each transaction. No external login password is required.
alter role hostel_runtime nologin password null;
grant hostel_runtime to postgres;
create table hostel.settings (
  key text primary key,
  value text not null
);
alter table hostel.settings enable row level security;
revoke all on hostel.settings from public;
insert into hostel.settings values ('session',encode(extensions.gen_random_bytes(48),'hex'));
