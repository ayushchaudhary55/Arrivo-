# Practice tasks

1. Add an extra demo stop and predict how its interval changes downstream estimates. Write an assertion before updating the route.
2. Change the freshness threshold to 60 seconds. Add boundary cases immediately before and after it.
3. Draw the school, bus and guardian assignment relationships. Explain which foreign keys enforce school isolation.
4. Extend the timeline to display the checkpoint sequence. Verify the display after restarting a trip.
5. Design a retry queue that preserves event IDs while expiring old position fixes. Explain how the UI would indicate pending and rejected writes.

6. Add a fictional city fixture and update the catalog assertions. Explain how the dependent selectors discover the new location.
7. Write a test that a skip advances a route without counting as a physical arrival.
