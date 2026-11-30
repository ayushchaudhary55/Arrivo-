# API documentation

Use Supabase's project URL and publishable key alongside the signed-in user's bearer access token. The adapter in `src/school-api.ts` shows headers and payloads. Clients should generate a UUID per write and reuse it for a retry of that same write.

| Method and path | Input and result |
| --- | --- |
| GET /rest/v1/guardian_assignments | RLS-filtered assignment rows |
| POST /rest/v1/rpc/start_trip | `target_school`, `target_bus`, `request_id`. Returns trip UUID |
| POST /rest/v1/rpc/record_trip_event | `target_trip`, `request_id`, `action`, optional `payload`. Returns no content |

Actions include `consent`, `pause`, `end`, `reach` with a stop `sequence`, `manual` with `minutes` and optional `reason`, and `position` with coordinates and an ISO `observed_at` timestamp. The database attributes manual updates to the authenticated caller and timestamps commands on receipt. It serializes commands for each trip. Position writes use observation order and reject samples outside the consent or freshness window. A production client should refetch authorized state after reconnecting and display failed writes as unsynchronized.

V2 adds `hold` and `resume` for progress, and `skip` with the next `sequence` and a nonempty `reason`. The separate `pause` command continues to stop location sharing. Reach and skip accept only the next sequence and the last one closes the trip automatically. The mobile app subscribes to trip changes and refreshes RLS-protected stop events and position snapshots through REST.
