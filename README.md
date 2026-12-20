# sdt-platform

The SDT platform API uses Neon PostgreSQL for dispatch, bookings, fare rules,
guardian workflows, reporting views, and summary tables.

## Development

Set `DATABASE_URL` to the Neon dev branch connection string. The app does not
accept credentials as source or configuration arguments.

```sh
npm install
npm test
npm start
```

Apply `migrations/0001_core_dev.sql` followed by
`migrations/0002_rls_ai_scheduled.sql` to the dev branch. Set
`ENABLE_NIGHTLY_REBUILD=true` only on a process that is guaranteed to run once
per day, or call `POST /admin/rebuild-stats` as an authenticated admin.
