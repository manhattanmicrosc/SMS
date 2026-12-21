# Al-Qalam Academy SMS — server.ts split

Replace the root `server.ts` and add the `server/` files from this archive.

Files:
- `server.ts` — application startup, Vite integration, route imports and API fallback.
- `server/context.ts` — shared Express app, middleware, authentication routes and helpers extracted from the original file.
- `server/routes/faculty.ts` — settings, teacher/student directory, courses, enrollments and faculty fee management routes.
- `server/routes/teacher.ts` — attendance, dues alerts, paper bank and exam routes.
- `server/routes/admin.ts` — admin user management, analytics, schema and Super Admin routes.

The route handlers are moved from the supplied `server.ts`; this is a structural split, not a JSON-to-MySQL migration. Existing JSON-backed handlers remain JSON-backed. The duplicate, unreachable JSON restore handler was omitted; the existing 501 MySQL-migration placeholder remains as the sole restore route.

Keep your existing `server/database.ts`, `server/auth.ts`, `server/db.ts`, `database/`, frontend and `.env` unchanged. Run the project's existing `npm run lint` and `npm run dev` after replacing the files.
