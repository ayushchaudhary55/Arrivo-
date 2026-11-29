# Code walkthrough

1. `app/_layout.tsx` sets up the route stack and status bar.
2. `app/index.tsx` renders the role selector and views, reads preferences from AsyncStorage, and dispatches demo actions.
3. `src/arrival.ts` owns the trip state machine and pure ETA, freshness and departure functions.
4. `src/school-api.ts` defines typed requests for the production database contract. The demo screen runs independently of this adapter.
5. `supabase/migrations` defines the database, RLS policies, write functions and Realtime publication.
6. `scripts/arrival.test.ts` exercises domain behavior without a phone or network.
