# Task App Backend

The REST API behind [Task-app](https://github.com/CoderSahel/Task-app), a Flutter to-do app that keeps working offline. It handles accounts, tasks, and syncing tasks that were made without a connection.

- **Project website, with an API console:** https://codersahel.github.io/task-app-backend/
- **Live API:** https://task-app-api-sahel.onrender.com

The live API is a demo on a free host. It sleeps when idle, so the first request can take a minute or more. Its data is wiped on every restart, so don't put real information in it.

## Stack

TypeScript, Express 5, Drizzle ORM, PostgreSQL, Zod, JWT logins.

## Run it

You need Node.js 20 or newer. Without a database setting it runs PostgreSQL in memory, so there is nothing else to install.

```bash
npm install
npm run dev
```

The API is then at `http://localhost:8000`. To run it with a real PostgreSQL database, use `docker compose up --build`. Tables are created at startup.

Run the tests with `npm test`.

## Settings

All settings are environment variables, and all are optional.

| Variable | Purpose | Default |
|---|---|---|
| `DATABASE_URL` | PostgreSQL address | Temporary database, wiped on restart |
| `JWT_SECRET` | Signs logins, at least 32 characters | Random at each start |
| `CORS_ALLOWED_ORIGINS` | Websites allowed to call the API, comma-separated | `http://localhost:3000` |
| `PORT` | Server port | `8000` |

For real use, set `DATABASE_URL` and `JWT_SECRET`.

## Endpoints

Send the login token in an `x-auth-token` header for every route marked "yes".

| Method and path | Login | What it does |
|---|---|---|
| `POST /auth/signup` | no | Create an account: `name`, `email`, `password` |
| `POST /auth/login` | no | Get a token, valid for 30 days |
| `POST /auth/tokenIsValid` | no | `true` or `false` for the token in the header |
| `GET /auth` | yes | Your account |
| `GET /tasks` | yes | Your tasks, newest first |
| `POST /tasks` | yes | Add a task: `title`, `description`, `hexColor`, `dueAt` |
| `DELETE /tasks` | yes | Delete a task: `taskId` |
| `POST /tasks/sync` | yes | Save a list of tasks made offline |

Sync is safe to repeat. A task that already exists is updated, unless the server has a newer copy.

After changing `src/db/schema.ts`, run `npm run db:generate` to create a migration.

## Limits

- There is no password reset and no limit on login attempts.
- Deleting a task offline is not synced.
- Dates are stored without a time zone.
