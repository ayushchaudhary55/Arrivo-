# Code walkthrough

1. `app/_layout.tsx` sets up the route stack and status bar.
2. `app/index.tsx` renders the role selector and views, reads preferences from AsyncStorage, and dispatches demo actions.
3. `src/arrival.ts` owns the trip state machine and pure ETA, freshness and departure functions.
4. `src/school-api.ts` defines typed requests for the production database contract. The demo screen runs independently of this adapter.
5. `supabase/migrations` defines the database, RLS policies, write functions and Realtime publication.
6. `app/school.tsx` opens the configured school sign-in, subscribes to trip changes, fetches authorized records, and submits driver commands.
7. `src/supabase.ts` sets up the Supabase client with encrypted Android session storage.
8. `scripts/arrival.test.ts` exercises domain logic. `scripts/database-check.mjs` exercises PostgreSQL isolation and trip writes.

V2 starts at `app/index.tsx`. The offline profile lives in `app/profile.tsx`, its reusable data and validation live in `src/fleet.ts`, and role views share `app/demo.tsx`. The school session adapter now uses Expo SecureStore. The second migration adds serial progression, pause offsets, skip reasons and terminal outcomes.
