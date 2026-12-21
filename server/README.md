# Al-Qalam Academy SMS — MySQL-only server

This server folder uses MySQL as the only runtime data store. The former JSON store (`db.ts` / `database/sms-db.json`) is not included and is not imported by any server module.

## Files

- `app.ts` — Express app, authentication routes, MySQL helpers and middleware (renamed from `context.ts`).
- `database.ts` — MySQL connection pool.
- `auth.ts` — password hashing and JWT utilities.
- `types.ts` — shared TypeScript data types (no persistence).
- `routes/` — faculty, teacher and admin API routes.
- `seed-users.ts` — optional MySQL account seeder.

## Required environment

Set `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, and `JWT_SECRET` (at least 32 characters). `DB_PORT` is optional and defaults to 3306.

The MySQL database must already have the tables from `database/schema.sql`. Keep that schema file in the project-level `database/` directory.

## Project entrypoint

The updated project-level `server.ts` is supplied alongside this folder in the archive. It imports `./server/app.ts` and the three route modules. Keep the project's existing frontend, `package.json`, lockfile, and Vite configuration.

## Seed accounts

`seed-users.ts` expects `SEED_SUPER_ADMIN_PASSWORD`, `SEED_ADMIN_PASSWORD`, `SEED_FACULTY_PASSWORD`, and `SEED_TEACHER_PASSWORD`. Set all four to strong passwords before running the seeder. It updates existing accounts with those emails, so run it only when that behavior is intended.

## Important

No runtime route reads or writes `sms-db.json`. Existing JSON data is not imported automatically. If any records exist only in the old JSON file, migrate them into MySQL separately before deleting your backup.
