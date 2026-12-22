-- Only the server connects to this non-exposed schema. Browser roles have no access.
create schema hostel;
revoke all on schema hostel from public;
create table hostel.users (
 _id uuid primary key default gen_random_uuid(),
 name text not null, email text not null unique check(email = lower(email)),
 "passwordHash" text not null, role text not null default 'student' check(role in ('student','staff','warden')),
 "hostelBlock" text not null, "roomNumber" text, specialization text,
 "createdAt" timestamptz default now() not null, "updatedAt" timestamptz default now() not null,
 check (role <> 'student' or "roomNumber" is not null)
);
create table hostel.complaints (
 _id uuid primary key default gen_random_uuid(),
 student uuid not null references hostel.users,
 "assignedTo" uuid references hostel.users,
 "hostelBlock" text not null, "roomNumber" text not null,
 category text not null check(category in ('Wi-Fi','Electricity','Plumbing','Furniture','Cleaning','Other')),
 priority text not null default 'Medium' check(priority in ('Low','Medium','High')),
 title varchar(100) not null, description text not null,
 "imageUrl" text, "imagePublicId" text,
 status text not null default 'Open' check(status in ('Open','In Progress','Fixed')),
 "resolutionNote" text, "resolvedAt" timestamptz, rating smallint check(rating between 1 and 5),
 "createdAt" timestamptz not null default now(), "updatedAt" timestamptz not null default now(),
 check ((status='Fixed' and "resolvedAt" is not null and "resolutionNote" is not null)
 or (status<>'Fixed' and "resolvedAt" is null and rating is null)),
 check ("assignedTo" is null or status <> 'Open')
);
create index on hostel.complaints(student,"createdAt" desc);
create index on hostel.complaints("assignedTo","createdAt" desc);
create index on hostel.complaints(status,"createdAt" desc);
create index on hostel.complaints("createdAt" desc);
alter table hostel.users enable row level security;
alter table hostel.complaints enable row level security;
revoke all on all tables in schema hostel from public;
