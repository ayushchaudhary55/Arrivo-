/** PostgREST adapter for an authenticated, assigned Supabase user. */
export function schoolApi(url: string, publishableKey: string, accessToken: string) {
  async function request<T>(path: string, body?: object): Promise<T> {
    const response = await fetch(url.replace(/\/$/, '') + '/rest/v1/' + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        apikey: publishableKey,
        Authorization: 'Bearer ' + accessToken,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) throw new Error('School request failed (' + response.status + ')');
    if (response.status === 204) return undefined as T;
    return await response.json() as T;
  }

  function event(trip: string, id: string, action: string, payload = {}) {
    return request<void>('rpc/record_trip_event', {
      target_trip: trip, request_id: id, action, payload,
    });
  }

  return {
    assignments: () => request<GuardianAssignment[]>('guardian_assignments?select=id,student_alias,bus_id,route_id,stop_sequence'),
    start: (school: string, bus: string, id: string) =>
      request<string>('rpc/start_trip', { target_school: school, target_bus: bus, request_id: id }),
    consent: (trip: string, id: string) => event(trip, id, 'consent'),
    pause: (trip: string, id: string) => event(trip, id, 'pause'),
    hold: (trip: string, id: string) => event(trip, id, 'hold'),
    resume: (trip: string, id: string) => event(trip, id, 'resume'),
    skip: (trip: string, id: string, sequence: number, reason: string) => event(trip, id, 'skip', { sequence, reason }),
    end: (trip: string, id: string) => event(trip, id, 'end'),
    reach: (trip: string, id: string, sequence: number) => event(trip, id, 'reach', { sequence }),
    manual: (trip: string, id: string, minutes: number, reason: string) =>
      event(trip, id, 'manual', { minutes, reason }),
    position: (trip: string, id: string, latitude: number, longitude: number, observed: Date) =>
      event(trip, id, 'position', { latitude, longitude, observed_at: observed.toISOString() }),
  };
}

export type GuardianAssignment = {
  id: string;
  student_alias: string;
  bus_id: string;
  route_id: string;
  stop_sequence: number;
};
