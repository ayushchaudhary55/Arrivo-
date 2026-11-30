export type Stop = { name: string; minutes: number };
export type Fix = { at: number; lat: number; lon: number; remaining: number };
export type Manual = { at: number; arrival: number; author: string; reason: string };
export type Trip = {
  phase: 'ready' | 'active' | 'ended' | 'completed' | 'paused';
  reached: number;
  completedAt?: number;
  confirmations?: { index: number; at: number; skipped?: boolean }[];
  pausedAt?: number;
  anchor: number;
  sharing: boolean;
  fix?: Fix;
  manual?: Manual;
  history: { label: string; at: number }[];
};
export type Action = (
  { kind: 'start' | 'end' | 'pause' | 'consent' | 'hold' | 'resume' }
  | { kind: 'reach' | 'skip'; expected?: number; reason?: string }
  | { kind: 'fix'; lat: number; lon: number; remaining: number }
  | { kind: 'manual'; minutes: number; author: string; reason: string }
) & { at: number };

export const minute = 60_000;
export const stops: Stop[] = [
  { name: 'Cedar Gate', minutes: 4 },
  { name: 'Maple Library', minutes: 5 },
  { name: 'Willow Park', minutes: 4 },
  { name: 'Juniper School', minutes: 6 },
];

export function initialTrip(now: number): Trip {
  return { phase: 'ready', reached: -1, anchor: now, sharing: false, history: [] };
}

export function transition(trip: Trip, action: Action, route = stops): Trip {
  const record = (label: string) => [...trip.history, { label, at: action.at }];
  if (action.kind === 'start' && trip.phase !== 'active' && trip.phase !== 'paused') {
    return { ...initialTrip(action.at), phase: 'active', history: record('Trip started') };
  }
  if (action.at < trip.anchor) return trip;
  if (trip.phase === 'paused' && action.kind === 'resume') {
    const pausedFor = action.at - (trip.pausedAt ?? action.at);
    return { ...trip, phase: 'active', anchor: trip.anchor + pausedFor,
      manual: trip.manual && { ...trip.manual, arrival: trip.manual.arrival + pausedFor },
      pausedAt: undefined, history: record('Trip resumed') };
  }
  if (trip.phase !== 'active' && !(trip.phase === 'paused' && action.kind === 'end')) return trip;
  switch (action.kind) {
    case 'hold':
      return { ...trip, phase: 'paused', pausedAt: action.at, sharing: false, fix: undefined, history: record('Trip paused') };
    case 'end':
      return { ...trip, phase: 'ended', sharing: false, history: record('Trip ended') };
    case 'consent':
      return { ...trip, sharing: true, history: record('Location sharing enabled') };
    case 'pause':
      return { ...trip, sharing: false, history: record('Location sharing paused') };
    case 'fix':
      if (!trip.sharing || action.at < trip.anchor || (trip.fix && action.at <= trip.fix.at)) return trip;
      return { ...trip, fix: { at: action.at, lat: action.lat, lon: action.lon, remaining: action.remaining } };
    case 'manual':
      if (!Number.isFinite(action.minutes) || action.minutes < 0 || trip.reached >= route.length - 1) return trip;
      return { ...trip, manual: { at: action.at, arrival: action.at + action.minutes * minute, author: action.author, reason: action.reason },
        history: record(action.reason || 'Manual ETA updated') };
    case 'reach':
    case 'skip': {
      const index = trip.reached + 1;
      if (index >= route.length || (action.expected !== undefined && action.expected !== index)) return trip;
      const skipped = action.kind === 'skip';
      if (skipped && !action.reason?.trim()) return trip;
      const completed = index === route.length - 1;
      return {
        ...trip, reached: index, anchor: action.at, manual: undefined, fix: undefined,
        phase: completed ? 'completed' : 'active',
        sharing: completed ? false : trip.sharing,
        completedAt: completed ? action.at : undefined,
        confirmations: [...(trip.confirmations ?? []), { index, at: action.at, skipped }],
        history: record(skipped ? 'Skipped ' + route[index].name + ' · ' + action.reason : 'Reached ' + route[index].name),
      };
    }
    default:
      return trip;
  }
}

export function freshness(fix: Fix | undefined, now: number) {
  if (!fix) return 'unavailable';
  const age = now - fix.at;
  return age >= 0 && age <= 90_000 ? 'fresh' : 'stale';
}

export function arrivals(trip: Trip, route: Stop[], now: number) {
  if (trip.phase !== 'active') return [];
  const next = trip.reached + 1;
  let time = trip.anchor;
  let source = 'Estimated';
  return route.slice(next).map((stop, index) => {
    if (index === 0 && trip.manual) {
      time = trip.manual.arrival;
      source = 'Manual';
    } else if (index === 0 && trip.sharing && trip.fix && freshness(trip.fix, now) === 'fresh') {
      time = trip.fix.at + trip.fix.remaining * minute;
      source = 'Location estimate';
    } else {
      time += stop.minutes * minute;
      if (index > 0 && source === 'Manual') source = 'Estimated from manual';
    }
    return { name: stop.name, time, source };
  });
}

export function departure(arrival: number, now: number, walk: number, buffer: number) {
  return Math.max(0, Math.ceil((arrival - now) / minute - walk - buffer));
}
