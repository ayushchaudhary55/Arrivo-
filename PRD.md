# Product requirements

Arrivo helps an authorized guardian decide when to leave home for their assigned school bus stop. It needs stop-level ETAs, a timestamp on the last known position, and clear delay and freshness information.

| Role | Core workflow |
| --- | --- |
| Guardian | See assigned stop, check arrival and delay, set walk and buffer, review the trip timeline |
| Driver or attendant | Confirm sharing for an active trip, mark checkpoints, report manual estimates while parked, pause or end |
| School administrator | Manage a school's buses, routes, stops and assignments, then review trip operations |

The Android demo covers a complete synthetic trip. Production rollout requires roles assigned by the school, a real authentication flow, tenant-isolation checks, an approved device and retention policy, and tests on physical Android devices. Evaluate arrival error at each stop using observed arrival times and monitor the percentage of fresh fixes. Dedicated hardware, public student tracking and public parent links are outside the MVP.

V2 uses a four-city simulation in Uttar Pradesh. The demo has eight illustrative schools, twenty-four fictional buses and twenty-four separately identified routes. The main operator task is to confirm the next stop with one action, then see the following destination automatically. A separate confirmed skip requires a reason.
