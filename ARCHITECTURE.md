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
    C[Authenticated HTTP adapter] --> R[Supabase REST and RPC]
    R --> B[(PostgreSQL with RLS)]
    B --> S[Realtime publication]
  end
```

Expo Router loads the React Native dashboard. Driver actions pass through a pure state transition function. The dashboard recomputes ETAs as trip state or wall time changes. Restarting clears the demo trip.

The first stop uses the trip start or last reached checkpoint plus the planned segment duration. A recent synthetic sample can supply remaining time to the next stop. An attributed manual time takes precedence until the next checkpoint. Each subsequent stop adds its segment independently. Parent departure subtracts walk and buffer from the assigned stop time.

Supabase provides authentication infrastructure, PostgreSQL policies and Realtime. The checked-in adapter expects an access token. Production still needs a mobile sign-in/session flow, subscription lifecycle, route matching for device fixes and end-to-end deployment. A separate FastAPI process is optional once server-side route matching or historical calibration warrants it.
