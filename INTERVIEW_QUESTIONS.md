# Interview questions

- **Why use planned intervals?** They are deterministic, easy to explain, and available before any live data arrives.
- **How do later stops get estimates?** The next stop anchors the calculation. Each later stop adds its own route segment.
- **What makes a position stale?** The clock compares the observation timestamp with the 90-second threshold.
- **Where is authorization enforced?** Supabase policies and guarded PostgreSQL functions enforce it server-side using the authenticated identity.
- **How do retries avoid duplicate stop arrivals?** Each write carries a stable request UUID. A guarded transaction locks the trip and checks the event ID before advancing it.

## Two-minute demonstration

Open Parent and show the assigned stop. Start a synthetic trip under Driver and return to Parent to show departure guidance. In Driver report an ETA with the reason “Traffic”. Show its attribution and the changed downstream arrivals in School. Under Driver enable sharing, publish a sample, pause sharing, then end the trip.
