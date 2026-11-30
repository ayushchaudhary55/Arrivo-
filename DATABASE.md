# Database

The migration creates schools, memberships, buses, routes, stops, guardian assignments, driver assignments, trips, positions and trip events. Composite foreign keys tie related records to the same school and route. An active-trip index ensures at most one active trip per bus.

Row-level security (RLS) filters query results inside PostgreSQL. A guardian reads their own assignment and related bus records. A driver reads assigned buses and mutates a trip they started through guarded functions. School administrators can manage route, stop, bus and assignment records in their school. Bootstrap schools and memberships using a trusted provisioning path. Never place a service-role credential in a mobile build.

The database stores only the most recent position for an active trip and deletes it when sharing is paused or the trip ends. Position snapshots use RLS-filtered REST reads. The Realtime publication covers trips and events because position delete messages cannot be filtered by row policy. Operational trip events retain action type and server timestamp. Before using real data, establish retention for trips and events and a recovery path for stranded active trips if a driver assignment is revoked.

V2 adds pause timestamps, completion or cancellation outcomes, pause offsets and stop sequence history. Database commands lock the trip row and deduplicate request UUIDs. The last stop closes the active trip and removes its position snapshot. Consecutive stop numbers are optional in the database. The next valid sequence is the smallest remaining sequence. V1 historical rows remain readable even if they lack the new fields.

The V2 migration includes a reference table for the four cities and an optional school city foreign key. Existing school rows do not require backfilling to remain valid. The complete illustrative school, fleet and route catalog stays in the offline seed module.
