# RESOLV — Hostel Complaint & Maintenance Tracker

[Open RESOLV](https://resolv-campus.vercel.app)

Each dashboard includes filterable status cards, expandable repairs, a role guide and an interactive Three.js maintenance toolkit. Tap the toolbox to spin it. The still artwork is used when reduced motion is requested or WebGL is unavailable.

RESOLV is an MCA project for campus maintenance. Students report room problems, wardens dispatch work, and technicians document repairs. A student's one-time rating confirms a fix. The ticket stays Fixed so historical resolution times remain unchanged.

## Choose a version

The default branch runs React Router 7 on Vercel and Express on Supabase Edge Functions with PostgreSQL and private Storage. The [mern branch](https://github.com/BrinoXIX/hostel-complaint-tracker/tree/mern) preserves the original MCA version with MongoDB aggregation, Mongoose, React Router 6 and Cloudinary.

## Run locally

Use Node.js 24, npm 11 and an empty PostgreSQL 17 development database. The Node server uses the same routes as the hosted Edge Function. Run from the project root in Bash.

```bash
cd server
npm ci
cp .env.example .env
node --input-type=module -e "import fs from 'node:fs'; import crypto from 'node:crypto'; fs.writeFileSync('.env', fs.readFileSync('.env','utf8').replace('JWT_SECRET=', 'JWT_SECRET='+crypto.randomBytes(48).toString('hex')))"
# Set DATABASE_URL in .env to your local database before starting.
# Apply the base schema using the same connection, for example
psql postgres://localhost/hostel -v ON_ERROR_STOP=1 -f ../supabase/migrations/202612220001_hostel.sql
psql postgres://localhost/hostel -v ON_ERROR_STOP=1 -f ../supabase/migrations/202612300001_verification.sql
psql postgres://localhost/hostel -v ON_ERROR_STOP=1 -f ../supabase/migrations/202612310001_hub.sql
psql postgres://localhost/hostel -v ON_ERROR_STOP=1 -f ../supabase/migrations/202701010001_provision_staff.sql
npm run seed
npm run dev
```

In another terminal from the project directory run

```bash
cd client
npm ci
cp .env.example .env
npm run dev
```

Open [the login page](http://localhost:5173/login). Vite proxies /api/ to port 5000. Change client/vite.config.js or set VITE_API_URL if the API uses a different port. Seeding is optional and refuses production or a database with users or complaints. Skip the seed step on subsequent starts.

## Access and appearance

Select Student, Staff or Warden at sign-in. The registration page has no role selector. Legacy staff and warden registration links redirect to sign-in. Only students can register. The API rejects privileged signup requests with HTTP 403. Wardens create staff accounts from Quick links → Add staff or Staff directory. They can use a generated password or set one and share it privately before closing the confirmation. Existing passwords cannot be retrieved. Only a database administrator can create wardens. Sign-in checks the selected role against the saved account after password verification. Dark mode is the default. The header switch saves your preference in this browser.

## Local demo accounts

Hosted credentials are issued separately. All nine local demo accounts use **Campus@123**. Select a role and use its local demo button to fill the credentials, then choose Sign in.

| Role | Email | Access |
|---|---|---|
| Warden | warden@campus.edu | All complaints and analytics |
| Electrical staff | staff1@campus.edu | Assigned tasks |
| Plumbing staff | staff2@campus.edu | Assigned tasks |
| Wi-Fi staff | staff3@campus.edu | Assigned tasks |
| Students | student1@campus.edu through student5@campus.edu | Own complaints |

The seed generates 15 dated complaints with five in each state. The initial mean resolution time is 15 hours. For a demonstration, submit an electrical fault as student1, assign it to Raj Kumar as the warden, finish it as staff1 with a note, then confirm it as student1. Check the updated metrics at /warden/analytics. Open separate tabs for concurrent role sessions.

## Configuration

| File | Variable | Meaning |
|---|---|---|
| server/.env | DATABASE_URL | Node server only. PostgreSQL URI for the development database |
| server/.env | JWT_SECRET | Required random secret of at least 32 characters. Rotation expires active sessions |
| server/.env | CLIENT_URL | Exact allowed browser origin including scheme and optional port, without a trailing slash |
| server/.env | PORT | Express port, default 5000 |
| server/.env | CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET | Set all three for photos. Missing credentials produce a warning on photo submission |
| server/.env | NODE_ENV | Set to production to serve client/dist from Express and disable seeding |
| client/.env | VITE_API_URL | API root including /api. Defaults to /api on the current origin |
| client/.env | VITE_DEMO | Blank shows demo controls in development only. Use false for deployment and true only for isolated demonstrations |

Only public configuration belongs in VITE_ variables. They are embedded during build.

## HTTP API

Paths are relative to /api. Use JSON except for multipart submissions. Send `Authorization: Bearer <token>` on protected calls. Login and registration return `{token,user}`. Errors use `{message,errors}`. Invalid input returns 400, invalid sessions 401, forbidden operations 403 and conflicting state changes 409.

| Method | Path | Access | Input or response |
|---|---|---|---|
| POST | /auth/register | Public | name, email, password, hostelBlock, roomNumber. Role is always student |
| POST | /auth/login | Public | email, password |
| GET | /auth/me | Signed in | Current profile |
| GET | /users/staff | Warden | Names, emails, blocks and specializations |
| POST | /users/staff | Warden | Create a staff login with name, email, hostelBlock, specialization and password |
| POST | /complaints | Student | Multipart title, description, hostelBlock, roomNumber, category, optional priority and photo. Returns complaint and optional warning |
| GET | /complaints/my | Student | Own records |
| GET | /complaints | Warden | All records |
| GET | /complaints/assigned | Staff | Assigned records |
| PATCH | /complaints/:id/assign | Warden | staffId. Starts Open work or reassigns active work |
| PATCH | /complaints/:id/status | Warden or assigned staff | status and resolutionNote when fixing. Only a warden can start work |
| PATCH | /complaints/:id/rate | Reporting student | Integer rating from 1 to 5, once after Fixed |
| DELETE | /complaints/:id | Warden or owner | Owner only while Open. Normally returns 204 |
| GET | /analytics/summary | Warden | Counts, resolution times and rating averages |

List query parameters are search (literal title or room substring), status, category, priority, block, page (starts at 1) and limit (1–100, default 10). Responses include items, filtered total, page, limit, available blocks and unfiltered role-scoped counts in Open, In Progress, Fixed order.

Categories are Wi-Fi, Electricity, Plumbing, Furniture, Cleaning and Other. Priority is Low, Medium (default) or High. The only status path is Open → In Progress → Fixed. A warden can start work manually before dispatch. An unassigned repair closed by the warden appears under Unassigned in staff ratings.

## Hosted architecture

1. Vercel builds client/dist from the repository root using vercel.json. Browser calls to /api/* are proxied to the Supabase Edge Function. No privileged keys are needed on Vercel. Leave VITE_DEMO and VITE_API_URL unset.
2. The function runs the Express API with a Deno import map. The gateway accepts unauthenticated login and registration. The app verifies eight-hour HS256 JWTs and loads the current role for every protected request. The signing key lives in a private settings table.
3. Supabase supplies the function's connection. Each parameterized query assumes the hostel_runtime role within a transaction. The schema is outside the browser Data API and has row-level security enabled. Only student inserts are permitted to this role. Owner, assignment, status and rating conditions are part of atomic writes.
4. The hosted media adapter checks the MIME type and file signature and stores images in the private hostel-repairs bucket. Scoped lists get signed URLs valid for 15 minutes. Refresh to renew. Deletion removes the object. The local Node adapter uses Sharp and Cloudinary and warns if credentials are missing.
5. PostgreSQL calculates status, block and category counts, elapsed hours for completed repairs and averages for submitted ratings. The overall mean weights each repair equally.

## Reproduce the hosted deployment

For a new dedicated Supabase project, run the migrations in filename order using a database administrator. Never apply them to an unrelated project. The third migration requires the extensions.pgcrypto functions available on Supabase. It disables external login for hostel_runtime. For the existing deployment, the database is already initialized.

From the repository root, prepare the shared modules before deploying the Edge Function with the Supabase CLI.

```bash
node supabase/prepare.js
supabase functions deploy api --project-ref YOUR_PROJECT_REF --no-verify-jwt
```

The flag allows the app to run its own JWT verification. Set CLIENT_URL in the function secrets to your frontend origin if using direct cross-origin requests. For a different project replace the API rewrite target and image origin in vercel.json. Import the repository root on Vercel as an Other project using Node 24. Check /login on refresh, then confirm /api/auth/me returns JSON and HTTP 401 without a session.

Use server/provision.js against a trusted admin connection to add staff and wardens. Use independent passwords and keep credentials out of source control. In server run

```bash
read -rsp 'Warden password (12+ characters): ' password
printf '%s' "$password" | node provision.js warden warden@example.edu "Campus Warden" Central
unset password
read -rsp 'Staff password (12+ characters): ' password
printf '%s' "$password" | node provision.js staff repairs@example.edu "Campus Technician" Central Electrical
unset password
```

## Verification

Run npm ci in both server and client. Run npm test and npm run build from the repository root. The integration suite runs against isolated PostgreSQL databases via PGlite. It covers access restrictions, scoping, filters, aggregates, multipart validation, mocked Cloudinary operations, workflow ordering and concurrent ratings.

## Operational notes

Use platform-level rate limiting in addition to the per-instance login limiter. Each tab stores its bearer token in sessionStorage. Refreshing preserves the tab’s account and signing out affects only that tab. Maintain CSP, use HTTPS, log out on shared devices, and restrict public registration as needed before collecting real student data. Keep scheduled backups and review storage and function quotas. Vercel builds the main branch automatically for the resolv project.

## Student email verification

New students submit the same registration form twice. The first POST to `/api/auth/register` returns 202 with `verificationRequired`. The second includes the six-digit `code` and returns 201 with the session. Only the verified request creates a student. Existing accounts keep their current credentials. The client keeps pending details in memory only.

Apply the verification migration after the existing migrations. Install root dependencies with `npm ci`. Set GMAIL_USER and GMAIL_APP_PASSWORD in Vercel Production, mark the password Sensitive and redeploy. Never use a VITE_ prefix for secrets. The Vercel function uses Gmail SMTP over TLS on port 465. The Edge Function sends a random delivery ticket to the fixed production mail URL. The mailer redeems it once at POST /api/auth/mail-claim and receives a destination and code only from that private exchange. If hosting elsewhere, change both deployment URLs. For local testing use a local MAIL_URL handler that redeems tickets against your local API. The integration tests simulate delivery without sending mail.

Codes expire after 10 minutes or five attempts. A new code replaces the previous one after a 60-second cooldown. Expired rows are pruned on the next request. An unavailable sender prevents new registration. Deploy the frontend and sender before updating the Supabase API using supabase/prepare.js and the existing function deployment process.

## Dashboard tools

Apply the hub migration before deploying the new API. The migration adds private activity, expense and preference tables and records future complaint changes automatically. Earlier complaints use known creation and resolution dates. Unrecorded transitions have no invented timestamps.

Open the side menu beside the bell for tools, avatar and language selection. English, Hindi, Kannada and Malayalam are available for core controls. Some help, error and secondary text remains English. User content stays in its original language. The avatar picker supports icons and crops uploaded pictures to a small JPEG. A student can download a PDF from the expanded complaint. A possible duplicate warning compares active complaints from that student's own room and service category and allows distinct issues to proceed.

All paths below start with `/api/users/hub` and require a bearer token.

| Method and path | Access and purpose |
|---|---|
| GET / | Role-scoped tickets, announcements, settings and latest 100 activity items. Visible tabs refresh activity every 25 seconds |
| PATCH /preferences | Save the current account's avatar or read position |
| POST /notices and DELETE /notices/:id | Warden publishes or removes a hostel-wide announcement |
| GET /expenses, POST /expenses and DELETE /expenses/:id | Warden records costs in paise. The ledger retains the complaint title if the complaint is removed |
| GET /photos | Signed photos for visible complaints |
| GET /:ticket/history | Visible complaint's progress events |
| GET and POST /:ticket/chat | Reporting student and current technician only. Reassignment starts a separate conversation. Shows the last 100 messages and polls every four seconds while open |

The calendar marks submission and repair dates in local time. The schematic block map groups visible records by block and room. It does not contain building coordinates or a full campus directory.
