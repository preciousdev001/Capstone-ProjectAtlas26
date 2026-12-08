# Project Atlas

Search for places, review them, and save them to lists. React (Vite) frontend, Node/Express API, PostgreSQL database.

## Live Demo

- App: https://capstone-project-atlas26.vercel.app
- API health check: https://capstone-projectatlas26-production.up.railway.app/health

## Tech Stack

React (Vite), Express and PostgreSQL. The brief mentions Next.js and MongoDB; I used this stack instead.

## Prerequisites

- Node 20+ and npm
- PostgreSQL running locally (`pg_isready` should say "accepting connections")

## Setup

```bash
# 1. database
createdb project_atlas
psql project_atlas -f backend/src/db/schema.sql

# 2. backend
cd backend
cp .env.example .env        # then edit DATABASE_URL and JWT_SECRET
npm install

# 3. frontend
cd frontend
cp .env.example .env
npm install
```

## Run

Open two terminals:

```bash
# terminal 1: API on http://localhost:5001
cd backend && npx nodemon server.js

# terminal 2: app on http://localhost:5173
cd frontend && npm run dev
```

Check the API is up: `curl http://localhost:5001/health` returns `{"status":"ok"}`.

## Test

```bash
createdb project_atlas_test
psql project_atlas_test -f backend/src/db/schema.sql
cd backend && npm test
```

Tests wipe the database named in `TEST_DATABASE_URL`, so keep it separate from your dev data.

## API summary

| Area      | Routes                                                                                                                        |
| --------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Users     | `POST /users`, `POST /users/login`, `GET /users?q=`, `GET/PATCH/DELETE /users/:id`                                            |
| Locations | `GET/POST /locations`, `GET/PATCH/DELETE /locations/:id`                                                                      |
| Reviews   | `GET/POST /locations/:id/reviews`, `PATCH/DELETE /reviews/:id`                                                                |
| Lists     | `GET/POST /lists`, `GET/PATCH/DELETE /lists/:id`, `POST /lists/:id/locations`, `PATCH/DELETE /lists/:id/locations/:listLocId` |

Status codes: 401 bad or missing token, 403 not allowed, 404 not found, 409 conflict, 400 invalid input.

## Known limitations (v0.1)

- Images are pasted URLs, not uploads.
- No location hours UI (the table exists).
- List items cannot be reordered in the UI.
- No UI to edit or delete your own review (the API supports it).
- CORS is open to any origin; lock it down before deploying.
- Login tokens are kept in `localStorage` and last 7 days.
