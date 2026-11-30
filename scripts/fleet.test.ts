import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrivals, initialTrip, minute, transition } from '../src/arrival.ts';
import { cities, demoAssignment, readDemoProfile } from '../src/fleet.ts';

const schoolList = cities.flatMap(city => city.schools);
const buses = schoolList.flatMap(school => school.buses);
const route = buses[0].stops;
const at = 1_000;

test('catalog contains four cities, eight schools and independently identified routes', () => {
  assert.deepEqual(cities.map(city => city.name), ['Hathras', 'Mathura', 'Agra', 'Aligarh']);
  assert.equal(schoolList.length, 8);
  assert.equal(buses.length, 24);
  assert.equal(new Set(buses.map(bus => bus.id)).size, 24);
  assert.equal(new Set(buses.map(bus => bus.routeId)).size, 24);
  assert.equal(new Set(buses.map(bus => bus.origin.id)).size, 24);
  const stops = buses.flatMap(bus => bus.stops);
  assert.equal(new Set(stops.map(stop => stop.id)).size, 120);
  for (const school of schoolList) {
    assert.equal(school.buses.length, 3);
    for (const bus of school.buses) {
      assert.deepEqual(bus.stops.map(stop => stop.sequence), [1, 2, 3, 4, 5]);
      assert.equal(new Set(bus.stops.map(stop => stop.name)).size, 5);
    }
  }
});

test('profile restoration rejects incompatible school, bus or stop selections', () => {
  const profile = { name: 'Demo guardian', role: 'Parent' as const, city: cities[0].id,
    school: schoolList[0].id, bus: buses[0].id, stop: route[1].id };
  assert.equal(demoAssignment(profile)?.index, 1);
  assert.deepEqual(readDemoProfile(JSON.stringify(profile)), profile);
  assert.equal(demoAssignment({ ...profile, city: cities[1].id }), null);
  assert.equal(demoAssignment({ ...profile, bus: buses[3].id }), null);
  assert.equal(demoAssignment({ ...profile, stop: buses[1].stops[1].id }), null);
  assert.equal(readDemoProfile('malformed'), null);
});

test('guarded arrival confirmation advances exactly one stop and completes only its bus', () => {
  const other = transition(initialTrip(at), { kind: 'start', at }, buses[1].stops);
  let trip = transition(initialTrip(at), { kind: 'start', at }, route);
  for (let index = 0; index < 5; index++) {
    const next = transition(trip, { kind: 'reach', expected: index, at: at + index + 1 }, route);
    assert.equal(next.reached, index);
    assert.equal(next.confirmations?.at(-1)?.at, at + index + 1);
    assert.equal(transition(next, { kind: 'reach', expected: index, at: at + index + 2 }, route), next);
    trip = next;
  }
  assert.equal(trip.phase, 'completed');
  assert.equal(trip.completedAt, at + 5);
  assert.equal(trip.sharing, false);
  assert.deepEqual(arrivals(trip, route, at + 5), []);
  assert.equal(other.phase, 'active');
  assert.equal(other.reached, -1);
});

test('delay propagates, pause shifts the clock, and a confirmed stop clears delay', () => {
  let trip = transition(initialTrip(at), { kind: 'start', at }, route);
  trip = transition(trip, { kind: 'manual', at, minutes: 15, author: 'Demo attendant', reason: 'Traffic' }, route);
  assert.equal(arrivals(trip, route, at)[1].time, at + (15 + route[1].minutes) * minute);
  trip = transition(trip, { kind: 'hold', at: at + minute }, route);
  assert.deepEqual(arrivals(trip, route, at + minute), []);
  assert.equal(transition(trip, { kind: 'reach', expected: 0, at: at + minute }, route), trip);
  trip = transition(trip, { kind: 'resume', at: at + 3 * minute }, route);
  assert.equal(arrivals(trip, route, at)[0].time, at + 17 * minute);
  assert.equal(transition(trip, { kind: 'skip', expected: 0, at: at + 4 * minute }, route), trip);
  trip = transition(trip, { kind: 'reach', expected: 0, at: at + 4 * minute }, route);
  assert.equal(arrivals(trip, route, at)[0].time, at + (4 + route[1].minutes) * minute);
  trip = transition(trip, { kind: 'skip', expected: 1, reason: 'Closed stop', at: at + 5 * minute }, route);
  assert.equal(trip.confirmations?.at(-1)?.skipped, true);
  assert.equal(transition(trip, { kind: 'end', at: at + 6 * minute }, route).phase, 'ended');
});
