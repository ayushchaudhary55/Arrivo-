# Architecture

```mermaid
flowchart LR
  P[Parent view] --> T[Local trip state]
  D[Driver controls] --> T
  A[School view] --> T
  T --> E[Deterministic ETA functions]
  E --> P
  E --> A
  P --> L[Device preference storage]
  subgraph Production integration
    U[School sign-in and dashboard] --> C[Authenticated query and write adapters]
    C --> R[Supabase REST and RPC]
    R --> B[(PostgreSQL with RLS)]
    B --> S[Realtime publication]
    S --> U
  end
```

Expo Router loads the React Native dashboard. Driver actions pass through a pure state transition function. The dashboard recomputes ETAs as trip state or wall time changes. Restarting clears the demo trip.

The first stop uses the trip start or last reached checkpoint plus the planned segment duration. A recent synthetic sample can supply remaining time to the next stop. An attributed manual time takes precedence until the next checkpoint. Each subsequent stop adds its segment independently. Parent departure subtracts walk and buffer from the assigned stop time.

Supabase provides authentication infrastructure, PostgreSQL policies and Realtime. With project configuration, the school screen signs in provisioned users and queries RLS-filtered records. It refreshes on trip changes and samples positions via REST polling. Driver commands use the authenticated adapter. School sessions stay in memory and end on app restart. Production still needs route matching for device fixes and end-to-end deployment. A separate FastAPI process is optional once server-side route matching or historical calibration warrants it.
