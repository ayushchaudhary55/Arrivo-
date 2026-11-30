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

Supabase provides authentication infrastructure, PostgreSQL policies and Realtime. With project configuration, the school screen signs in provisioned users and queries RLS-filtered records. It refreshes on trip changes and samples positions via REST polling. Driver commands use the authenticated adapter. Android school sessions restore from encrypted Expo SecureStore. Production still needs route matching for device fixes and end-to-end deployment. A separate FastAPI process is optional once server-side route matching or historical calibration warrants it.

## V2 entry points and lifecycle

```mermaid
flowchart LR
  W[Welcome] --> S[Secure school session]
  W --> P[Saved demo profile]
  P --> F[Four-city fleet catalog]
  F --> T[Independent trip per bus]
  T --> E[Arrival estimates and timeline]
  S --> R[School dashboard]
  R --> Q[Guarded PostgreSQL trip commands]
  Q --> R
```

The demo stores profile and departure settings locally. Its trip store is keyed by fictional bus ID and shared across all demo roles in one app process. The driver passes the expected stop with every arrival action. The reducer or database checks it, records the timestamp and advances to the next stop. The final transition closes the trip. A pause suppresses estimates and resume shifts the estimate anchor. A confirmed arrival resets the anchor and clears an old manual delay.
