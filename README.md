# CivicTrack

**Report an issue. Track its progress. Make your neighbourhood better.**

CivicTrack is a community-powered platform for reporting and tracking local infrastructure problems such as potholes, garbage, broken streetlights, water leakage and drainage faults. Citizens report a problem with a photo and a map pin. Authorities review it and publish progress updates. Everyone can see what has been done.

**Live demo:** https://civictrack-swart.vercel.app/

Built solo for **Hackfinity27**.

## Features

**Citizens**
- Register and log in securely
- Report an issue with a title, category, description, photo and map location
- Explore all public reports on a list and an interactive map
- Search and filter by status and category
- Upvote issues that matter to the community
- Track their own reports and see the full status history with remarks

**Authorities**
- Review all reports and filter by status and category
- Update an issue's status and add a remark
- Dashboard with counts of new, under-review, in-progress and resolved issues

**Admins**
- Everything authorities can do
- Promote registered citizens to authority, or return them to citizen
- Move issues to **Deleted Issues** and restore them (soft delete)

**General**
- Light and dark themes, saved in the browser
- Responsive layout

## Issue workflow

`Submitted` → `Under Review` → `In Progress` → `Resolved`

Every status change is saved with the previous status, the new status, the remark, who made the change and the time.

## Tech stack

| Area | Technology |
|---|---|
| Frontend | React, Vite, Tailwind CSS, React Router, Axios, Lucide React |
| Maps | Leaflet and React Leaflet with OpenStreetMap |
| Backend | Node.js, Express |
| Database | MySQL (`mysql2`, parameterized queries) |
| Authentication | JWT, bcryptjs, role-based access control |
| Images | Multer and Cloudinary |
| Hosting | Vercel |

## Security

- Passwords are hashed with bcrypt
- JWT authentication with role checks on every protected route
- Public registration can only create citizens; authorities are promoted by an admin, and the first admin is created with a server script
- Uploads are limited to 5 MB and checked as JPG, PNG or WebP before being stored
- Login attempts are rate limited
- Secrets are read from environment variables and are never committed

## Project structure

```
CivicTrack/
  client/    React app (pages, components, API service)
  server/
    config/        database connection
    controllers/   request handling
    middleware/    auth, uploads, rate limiting, errors
    routes/        API routes
    scripts/       database setup, migrations, admin seeding
  vercel.json
```

## Run it locally

You need Node.js 20+ and a running MySQL server. You also need a free [Cloudinary](https://cloudinary.com) account for photo uploads.

### 1. Backend

```bash
cd server
npm install
cp .env.example .env
```

Edit `server/.env`:

| Variable | Meaning |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_NAME` | Database location and name |
| `DB_USER`, `DB_PASSWORD` | Login the app uses |
| `DB_ADMIN_USER`, `DB_ADMIN_PASSWORD` | Login allowed to create the database (only used by `db:init`) |
| `DB_SSL` | Set to `true` if your database host requires SSL |
| `JWT_SECRET` | Long random string (command below) |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First admin account (password 8+ characters) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | From your Cloudinary dashboard |
| `CLIENT_URL` | Address of the frontend, `http://localhost:5173` locally |

Generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Create the tables and the first admin, then start the API:

```bash
npm run db:init
npm run seed:admin
npm run dev
```

The API runs on http://localhost:5000.

### 2. Frontend

In a second terminal:

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5173. Sign in with the admin email and password from `server/.env`, or register as a citizen.

### Updating an older database

If your database was created before the admin role and soft delete were added, run these once from the `server` folder:

```bash
npm run db:migrate:roles
npm run db:migrate:soft-delete
```

## Deployment

The project deploys to Vercel with the included `vercel.json`: the `client` folder serves the app and `/api` requests go to the `server` folder. Set the same environment variables in the Vercel project settings, use an online MySQL database, and run the migrations and `npm run seed:admin` once against it from your computer.

## API overview

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | Public |
| GET | `/api/users/me` | Signed in |
| GET | `/api/issues`, `/api/issues/:id` | Public |
| POST | `/api/issues` | Citizen |
| POST | `/api/issues/:id/vote` | Citizen |
| GET | `/api/admin/dashboard`, `/api/admin/issues` | Authority, admin |
| PATCH | `/api/issues/:id/status` | Authority, admin |
| GET | `/api/admin/users` | Admin |
| PATCH | `/api/admin/users/:id/role` | Admin |
| DELETE | `/api/admin/issues/:id` | Admin |
| PATCH | `/api/admin/issues/:id/restore` | Admin |
| GET | `/api/admin/issues/deleted` | Admin |

## Future improvements

- Notifications when an issue's status changes
- Detecting duplicate reports at the same location
- Ranking issues by community votes
- Analytics for authorities
- Automated tests

## Author

Built by **UTT-THE-CODER** for Hackfinity27.
