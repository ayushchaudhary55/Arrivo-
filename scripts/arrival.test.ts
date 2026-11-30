import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrivals, departure, freshness, initialTrip, minute, stops, transition } from '../src/arrival.ts';

const start = transition(initialTrip(1000), {kind:'start', at:1000});

test('planned intervals propagate and a reached checkpoint reanchors downstream stops', () => {
  assert.deepEqual(arrivals(start, stops, 1000).map(item => item.time), [4,9,13,19].map(n => 1000 + n * minute));
  const reached = transition(start, {kind:'reach', at:1000 + 7 * minute});
  assert.equal(arrivals(reached, stops, reached.anchor)[1].time, 1000 + 16 * minute);
});

test('manual override carries attribution and propagates until the next stop is reached', () => {
  const trip = transition(start, {kind:'manual', minutes:8, at:1000, author:'Demo attendant', reason:'Traffic'});
  assert.equal(trip.manual?.author, 'Demo attendant');
  assert.deepEqual(arrivals(trip, stops, 1000).slice(0,2).map(item => [item.source, item.time]), [
    ['Manual', 1000 + 8 * minute], ['Estimated from manual', 1000 + 13 * minute],
  ]);
  assert.equal(transition(trip, {kind:'reach', at:2000}).manual, undefined);
});

test('consent gates fixes and pause and end disable location use', () => {
  const sample = {kind:'fix', at:2000, lat:28, lon:77, remaining:2} as const;
  assert.equal(transition(start, sample), start);
  const shared = transition(start, {kind:'consent', at:1000});
  const trip = transition(shared, sample);
  assert.equal(freshness(trip.fix, 92_000), 'fresh');
  assert.equal(freshness(trip.fix, 92_001), 'stale');
  assert.equal(freshness(trip.fix, 1999), 'stale');
  assert.equal(arrivals(trip, stops, 2000)[0].source, 'Location estimate');
  assert.equal(arrivals(trip, stops, 92_001)[0].source, 'Estimated');
  assert.equal(arrivals(transition(trip, {kind:'pause', at:3000}), stops, 3000)[0].source, 'Estimated');
  const ended = transition(trip, {kind:'end', at:3000});
  assert.equal(ended.sharing, false);
  assert.equal(transition(ended, sample), ended);
  assert.deepEqual(arrivals(ended, stops, 3000), []);
});

test('leave recommendations account for walking time and buffer', () => {
  assert.equal(departure(12 * minute, 0, 5, 2), 5);
  assert.equal(departure(6 * minute, 0, 5, 2), 0);
});

test('an elapsed estimate retains its timestamp instead of sliding forward', () => {
  const now = 1000 + 10 * minute;
  const estimated = arrivals(start, stops, now);
  assert.equal(estimated[0].time, 1000 + 4 * minute);
  assert.equal(estimated[1].time, 1000 + 9 * minute);
});
