-- Keep normal INSERT restricted to students. Only the protected API can call this function.
create function hostel.provision_staff(actor uuid, full_name text, address text, hashed text, block_name text, specialty text)
returns uuid language sql security definer set search_path = '' as $$
  insert into hostel.users(name,email,"passwordHash",role,"hostelBlock",specialization)
  select full_name,address,hashed,'staff',block_name,specialty
  where exists(select 1 from hostel.users where _id=actor and role='warden')
  returning _id;
$$;
revoke all on function hostel.provision_staff(uuid,text,text,text,text,text) from public;
do $$ begin
 if exists(select from pg_roles where rolname='hostel_runtime') then
  grant execute on function hostel.provision_staff(uuid,text,text,text,text,text) to hostel_runtime;
 end if;
end $$;
