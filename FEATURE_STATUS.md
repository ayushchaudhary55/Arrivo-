# Feature status

| Area | Status |
| --- | --- |
| Parent, Driver and School views | Implemented with synthetic profiles and one in-memory shared trip |
| Planned and manual ETA, downstream propagation, departure guidance | Implemented and covered by unit tests |
| In-app delays, trip timeline, route schematic | Implemented for synthetic trips |
| Position sharing, pause and staleness | Simulated with explicit consent and observation time |
| Supabase schema, RLS and write functions | Implemented and tested with embedded PostgreSQL. Hosted validation pending |
| School sign-in, authenticated dashboard, driver trip and manual ETA controls, Realtime refresh | Implemented behind Supabase configuration. Hosted and device verification pending |
| School administration editing and operational history screens | Pending. RLS-scoped database administration is available |
| Device GPS, basemap, background permissions, offline event replay, push | Pending |
| Android distribution | EAS preview profile supplied. APK build and physical-device testing pending |
