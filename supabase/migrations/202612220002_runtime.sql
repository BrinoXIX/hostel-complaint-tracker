-- Separate the application login from the database owner.
create role hostel_runtime nologin noinherit;
grant usage on schema hostel to hostel_runtime;
grant select, insert on hostel.users to hostel_runtime;
grant select, insert, update, delete on hostel.complaints to hostel_runtime;
create policy server_read_users on hostel.users for select to hostel_runtime using (true);
create policy server_register on hostel.users for insert to hostel_runtime with check (role = 'student');
create policy server_complaints on hostel.complaints for all to hostel_runtime using (true) with check (true);
