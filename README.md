# Hostel Complaint & Maintenance Tracker

HostelCare is an MCA project for campus maintenance. Students report room problems, wardens dispatch work, and technicians document repairs. A student's one-time rating confirms a fix. The ticket stays Fixed so historical resolution times remain unchanged.

## Run locally

Use Node.js 24 LTS (including native RegExp.escape), npm 11 and MongoDB 8. Start MongoDB on 127.0.0.1:27017 or supply an Atlas connection string with a database name. Run the following from the extracted project directory in a Bash terminal.

```bash
cd server
npm ci
cp .env.example .env
node --input-type=module -e "import fs from 'node:fs'; import crypto from 'node:crypto'; fs.writeFileSync('.env', fs.readFileSync('.env','utf8').replace('JWT_SECRET=', 'JWT_SECRET='+crypto.randomBytes(48).toString('hex')))"
# If using Atlas, edit MONGODB_URI in .env now.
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

## Demo accounts

All nine demo accounts use **Campus@123**. Select a role on the sign-in screen to fill its credentials, then choose Sign in.

| Role | Email | Access |
|---|---|---|
| Warden | warden@campus.edu | All complaints and analytics |
| Electrical staff | staff1@campus.edu | Assigned tasks |
| Plumbing staff | staff2@campus.edu | Assigned tasks |
| Wi-Fi staff | staff3@campus.edu | Assigned tasks |
| Students | student1@campus.edu through student5@campus.edu | Own complaints |

The seed generates 15 dated complaints with five in each state. The initial mean resolution time is 15 hours. For a demonstration, submit an electrical fault as student1, assign it to Raj Kumar as the warden, finish it as staff1 with a note, then confirm it as student1. Check the updated metrics at /warden/analytics. Use separate browser profiles for concurrent sessions because tabs share local storage.

## Configuration

| File | Variable | Meaning |
|---|---|---|
| server/.env | MONGODB_URI | Required MongoDB URI with database name |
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
| GET | /users/staff | Warden | Names, blocks and specializations |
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

## Implementation

- server/models.js defines indexed Mongoose schemas and timestamps. server/app.js validates requests with Zod, verifies eight-hour JWTs against the current account and scopes database operations by role. Conditional updates prevent concurrent rating or transition overwrites. Passwords use bcrypt with cost 12 and a 72-byte maximum.
- Multer accepts one JPEG, PNG or WebP up to 2 MiB. Sharp validates the content, limits decoding to 25 megapixels, corrects orientation and re-encodes without metadata. Cloudinary receives a stream. Deletion invalidates the asset. If provider deletion fails, check the server log for the public ID and remove the asset manually.
- server/analytics.js uses MongoDB facets to compute counts and averages. It subtracts createdAt from resolvedAt for completed work and converts milliseconds to hours. Overall time weights each repair equally. Unrated work is excluded from rating averages.
- client/main.jsx contains AuthContext, ProtectedRoute and authentication screens. client/api.js attaches the session token. client/Board.jsx implements the role views and dialogs. client/Analytics.jsx renders Recharts on demand.

## Tests

Run `npm test` in server. Supertest runs against temporary MongoDB databases, independent of MONGODB_URI. The first run may download a MongoDB binary. With an installed binary, use `MONGOMS_SYSTEM_BINARY="$(command -v mongod)" npm test`. The suite checks JWT enforcement, role escalation, scoped reads, filters, averages, upload limits, missing credentials, assignment, note validation, status order, deletion and concurrent ratings. A mock verifies Cloudinary upload and destruction without contacting a live account.

## Deployment checklist

1. Use a fresh authenticated MongoDB database with TLS, backups and least-privilege credentials. Keep server secrets outside source control. Set CLIENT_URL to the HTTPS origin. Never seed public deployments.
2. Provision privileged accounts from a trusted terminal in server. Repeat with a unique password for each account. The CLI only creates new accounts. Students self-register.

```bash
read -rsp 'Warden password (12+ characters): ' password
printf '%s' "$password" | node provision.js warden warden@example.edu "Campus Warden" Central
unset password
read -rsp 'Staff password (12+ characters): ' password
printf '%s' "$password" | node provision.js staff repairs@example.edu "Campus Technician" Central Electrical
unset password
```

3. Run `npm ci` and `VITE_DEMO=false npm run build` in client. Keep client/dist next to server in the same directory structure. In server run `npm ci --omit=dev` then `NODE_ENV=production npm start`. Terminate TLS at a trusted proxy. Configure proxy trust for the exact deployment topology so the authentication limiter sees client IPs. For multiple replicas use a shared rate-limit store.
4. Verify photo creation and deletion in a staging Cloudinary account. Standard secure URLs use HTTPS and anyone with the URL can view a photo. For confidential images configure authenticated delivery and signed access before enabling uploads. JWTs persist in local storage. Maintain a restrictive content security policy and protect shared devices.
5. **Security review before public rollout.** npm audit reports advisories in the requested React Router v6 line, including open redirect and path matching issues. The app uses fixed navigation targets, client-side rendering and explicit production routes. Keep URL length limits at the proxy. Review [the router advisories](https://github.com/remix-run/react-router/security/advisories) and upgrade to a patched release before exposing the service publicly. At verification time npm proposed a major upgrade to v7. Re-run both audits and the workflow tests after dependency changes.

SMS, WhatsApp, native apps, college ERP links and automated image categorization are outside this project.

## Vercel hosting

Import the repository root as an Other project on Node 24. The root vercel.json builds the React client and routes /api/* to api/index.js. The function shares a small MongoDB pool across warm requests. Deployment does not run the seed script.

Configure these variables in Vercel before deploying.

- MONGODB_URI must point to a reachable hosted MongoDB database such as Atlas. Use a dedicated database user, restricted network access and TLS. A localhost address cannot reach your laptop from Vercel.
- JWT_SECRET needs a fresh random value. For example, generate it privately with `openssl rand -hex 48`.
- CLIENT_URL is the exact production origin, including https and no trailing slash.
- VITE_DEMO should be false. Leave VITE_API_URL unset for same-origin routing.
- Configure the three Cloudinary variables for optional photos. Never give server credentials a VITE_ prefix.

Use separate preview credentials and a test database for previews. Configure a platform rate limit for authentication as the process-local limiter does not share counters across serverless instances. Check /login on refresh and confirm that an unauthenticated GET /api/auth/me returns HTTP 401 with JSON before testing an actual sign-in. Follow the security review above before public use.
