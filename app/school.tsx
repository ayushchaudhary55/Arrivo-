import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { randomUUID } from 'expo-crypto';
import { Link, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { arrivals, departure, freshness, minute } from '../src/arrival';
import { departurePreferencesKey } from '../src/fleet';
import { schoolApi } from '../src/school-api';
import { schoolConfiguration, supabase } from '../src/supabase';

type Client = NonNullable<typeof supabase>;
type Command = (api: ReturnType<typeof schoolApi>, id: string) => Promise<unknown>;
type School = { id: string; name: string; city: { name: string } | null };
type Bus = { id: string; school_id: string; route_id: string; label: string };
type Stop = { route_id: string; sequence: number; label: string; planned_minutes: number };
type Ride = {
  id: string;
  bus_id: string;
  driver_id: string;
  started_at: string;
  ended_at: string | null;
  outcome: 'completed' | 'cancelled' | null;
  paused_at: string | null;
  pause_seconds: number;
  reached_sequence: number | null;
  reached_at: string | null;
  manual_arrival: string | null;
  manual_at: string | null;
  delay_reason: string | null;
  sharing: boolean;
};
type Assignment = { id: string; bus_id: string; stop_sequence: number; student_alias: string };
type StopEvent = { trip_id: string; stop_sequence: number; kind: 'reach' | 'skip'; recorded_at: string };
type Position = { trip_id: string; observed_at: string; latitude: number; longitude: number };
type Snapshot = { schools: School[]; adminSchools: string[]; buses: Bus[]; stops: Stop[]; rides: Ride[]; assignments: Assignment[]; positions: Position[]; stopEvents: StopEvent[]; drivers: string[]; observed: number };

const clock = (timestamp: number) => new Date(timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

async function readSchool(client: Client, userId: string): Promise<Snapshot> {
  const [buses, stops, rides, assignments, positions, drivers, events, schools, memberships] = await Promise.all([
    client.from('buses').select('id,school_id,route_id,label').order('label').returns<Bus[]>(),
    client.from('stops').select('route_id,sequence,label,planned_minutes').order('sequence').returns<Stop[]>(),
    client.from('trips').select('id,bus_id,driver_id,started_at,ended_at,outcome,paused_at,pause_seconds,reached_sequence,reached_at,manual_arrival,manual_at,delay_reason,sharing')
      .order('started_at', { ascending: false }).returns<Ride[]>(),
    client.from('guardian_assignments').select('id,bus_id,stop_sequence,student_alias').eq('guardian_id', userId).returns<Assignment[]>(),
    client.from('trip_positions').select('trip_id,observed_at,latitude,longitude').returns<Position[]>(),
    client.from('driver_assignments').select('bus_id').eq('driver_id', userId).returns<{ bus_id: string }[]>(),
    client.from('trip_events').select('trip_id,stop_sequence,kind,recorded_at').not('stop_sequence', 'is', null).returns<StopEvent[]>(),
    client.from('schools').select('id,name,city:cities(name)').returns<School[]>(),
    client.from('memberships').select('school_id').eq('user_id', userId).eq('role', 'admin').returns<{ school_id: string }[]>(),
  ]);
  for (const result of [buses, stops, rides, assignments, positions, drivers, events, schools, memberships]) {
    if (result.error) throw result.error;
  }
  return {
    schools: schools.data ?? [], adminSchools: (memberships.data ?? []).map(row => row.school_id),
    buses: buses.data ?? [], stops: stops.data ?? [], rides: rides.data ?? [],
    assignments: assignments.data ?? [], positions: positions.data ?? [],
    stopEvents: events.data ?? [], drivers: (drivers.data ?? []).map(row => row.bus_id), observed: Date.now(),
  };
}

function DriverControls({ bus, ride, next, accessToken }: {
  bus: Bus; ride?: Ride; next?: Stop; accessToken: string;
}) {
  const [minutes, setMinutes] = useState('8');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ run: Command; id: string }>();

  const { url, publishableKey } = schoolConfiguration;
  if (!url || !publishableKey) return null;
  const api = schoolApi(url, publishableKey, accessToken);

  async function runCommand(run: Command, id = randomUUID()) {
    setBusy(true);
    setFailure(undefined);
    try {
      await run(api, id);
    } catch {
      setFailure({ run, id });
    } finally {
      setBusy(false);
    }
  }

  function action(label: string, onPress: () => void, disabled = false) {
    return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
      onPress={onPress} style={[styles.button, disabled && styles.disabled]}><Text style={styles.action}>{label}</Text></Pressable>;
  }

  return <View style={styles.assignment}>
    <Text style={styles.body}>Use these controls while safely parked or as an attendant.</Text>
    {failure ? <>
      <Text accessibilityLiveRegion="polite" style={styles.error}>Update unconfirmed. Retry or dismiss after checking trip status.</Text>
      {action('Retry update', () => void runCommand(failure.run, failure.id), busy)}
      {action('Dismiss', () => setFailure(undefined), busy)}
    </> : ride ? <>
      {ride.paused_at ? action('Resume trip', () => void runCommand((service, id) => service.resume(ride.id, id)), busy) :
        action('Pause trip', () => void runCommand((service, id) => service.hold(ride.id, id)), busy)}
      {next && !ride.paused_at ? <>
        {action('Mark ' + next.label + ' reached', () => void runCommand((service, id) => service.reach(ride.id, id, next.sequence)), busy)}
        <TextInput accessibilityLabel="Minutes to next stop" style={styles.input} keyboardType="number-pad" maxLength={3}
          value={minutes} onChangeText={value => setMinutes(value.replace(/\D/g, ''))} />
        <TextInput accessibilityLabel="Delay reason" style={styles.input} placeholder="Delay reason (optional)" maxLength={100}
          value={reason} onChangeText={setReason} />
        {action('Publish manual ETA', () => void runCommand((service, id) => service.manual(ride.id, id, Number(minutes), reason)),
          busy || !minutes || Number(minutes) > 180)}
        {action('Skip next stop', () => Alert.alert('Skip ' + next.label + '?', reason, [
          { text: 'Keep stop', style: 'cancel' },
          { text: 'Skip stop', style: 'destructive', onPress: () => void runCommand((service, id) => service.skip(ride.id, id, next.sequence, reason)) },
        ]), busy || !reason.trim())}
      </> : null}
      {action('Cancel trip', () => Alert.alert('Cancel this trip?', 'Confirmed stops remain in trip history.', [
        { text: 'Keep trip', style: 'cancel' },
        { text: 'Cancel trip', style: 'destructive', onPress: () => void runCommand((service, id) => service.end(ride.id, id)) },
      ]), busy)}
    </> : action('Start trip', () => void runCommand((service, id) => service.start(bus.school_id, bus.id, id)), busy)}
  </View>;
}

function SchoolData({ client, session }: { client: Client; session: Session }) {
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [now, setNow] = useState(Date.now);
  const [problem, setProblem] = useState(false);
  const [walk, setWalk] = useState(4);
  const [buffer, setBuffer] = useState(2);

  useEffect(() => {
    void AsyncStorage.getItem(departurePreferencesKey).then(value => {
      if (!value) return;
      const preferences = JSON.parse(value);
      if (/^\d{1,3}$/.test(preferences.walk)) setWalk(Number(preferences.walk));
      if (/^\d{1,3}$/.test(preferences.buffer)) setBuffer(Number(preferences.buffer));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    let mounted = true;
    let version = 0;
    async function refresh() {
      const current = ++version;
      try {
        const data = await readSchool(client, session.user.id);
        if (mounted && current === version) {
          setNow(Date.now());
          setSnapshot(data);
          setProblem(false);
        }
      } catch {
        if (mounted && current === version) setProblem(true);
      }
    }
    const channel = client.channel('school-trips-' + session.user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'trips' }, () => void refresh())
      .subscribe();
    void refresh();
    const poll = setInterval(refresh, 15_000);
    const clockTimer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      mounted = false;
      clearInterval(poll);
      clearInterval(clockTimer);
      void client.removeChannel(channel);
    };
  }, [client, session.user.id]);

  if (!snapshot) return problem ? <Text accessibilityLiveRegion="polite" style={styles.error}>School data is unavailable. Check your connection.</Text> : <ActivityIndicator />;
  const outdated = problem || now - snapshot.observed > 45_000;
  return <>
    {outdated ? <Text style={styles.error}>Connection interrupted. Last synchronized at {clock(snapshot.observed)}.</Text> : null}
    {!snapshot.buses.length ? <Text style={styles.body}>Your account has no visible bus assignment.</Text> : null}
    {snapshot.schools.filter(item => snapshot.adminSchools.includes(item.id)).map(school => {
      const fleet = snapshot.buses.filter(bus => bus.school_id === school.id);
      const trips = fleet.map(bus => snapshot.rides.find(ride => ride.bus_id === bus.id)).filter(ride => ride !== undefined);
      return <View key={school.id} style={styles.card}>
        <Text style={styles.title}>{school.name} fleet</Text>
        <Text style={styles.body}>{fleet.length} buses · {trips.filter(ride => !ride.ended_at && !ride.paused_at).length} active · {trips.filter(ride => !ride.ended_at && ride.delay_reason).length} delayed</Text>
        <Text style={styles.body}>{trips.filter(ride => ride.outcome === 'completed').length} completed · {fleet.length - trips.length} not started</Text>
      </View>;
    })}
    {snapshot.buses.map(bus => {
      const school = snapshot.schools.find(item => item.id === bus.school_id);
      const latest = snapshot.rides.find(item => item.bus_id === bus.id);
      const ride = latest && !latest.ended_at ? latest : undefined;
      const route = snapshot.stops.filter(stop => stop.route_id === bus.route_id);
      const reached = route.findIndex(stop => stop.sequence === latest?.reached_sequence);
      const predictions = ride && !ride.paused_at && !outdated ? arrivals({
        phase: 'active', reached, anchor: Date.parse(ride.reached_at ?? ride.started_at) + ride.pause_seconds * 1000, sharing: false, history: [],
        manual: ride.manual_arrival && ride.manual_at ? {
          arrival: Date.parse(ride.manual_arrival), at: Date.parse(ride.manual_at),
          author: 'Authorized driver', reason: ride.delay_reason ?? '',
        } : undefined,
      }, route.map(stop => ({ name: stop.label, minutes: stop.planned_minutes })), now) : [];
      const position = snapshot.positions.find(item => item.trip_id === ride?.id);
      const assignments = snapshot.assignments.filter(item => item.bus_id === bus.id);
      return <View key={bus.id} style={styles.card}>
        <Text style={styles.title}>{bus.label}</Text>
        {school ? <Text style={styles.body}>{school.name}{school.city ? ' · ' + school.city.name : ''}</Text> : null}
        <Text style={styles.body}>{ride?.paused_at ? 'Paused' : ride?.delay_reason ? 'Delayed' : ride ? 'Active trip' :
          latest?.ended_at ? (latest.outcome === 'completed' ? 'Completed' : 'Trip ended') + ' · ' + clock(Date.parse(latest.ended_at)) : 'Awaiting trip'}</Text>
        {ride?.delay_reason ? <Text style={styles.error}>Driver reported · {ride.delay_reason}</Text> : null}
        {ride?.manual_at ? <Text style={styles.body}>Manual ETA by authorized driver · {clock(Date.parse(ride.manual_at))}</Text> : null}
        {assignments.length ? assignments.map(item => {
          const index = route.findIndex(stop => stop.sequence === item.stop_sequence);
          const event = snapshot.stopEvents.find(row => row.trip_id === latest?.id && row.stop_sequence === item.stop_sequence);
          const estimate = predictions[index - reached - 1];
          const minutes = estimate ? Math.ceil((estimate.time - now) / minute) : null;
          const leave = estimate ? departure(estimate.time, now, walk, buffer) : null;
          return <View key={item.id} style={styles.assignment}>
            <Text style={styles.title}>{item.student_alias}</Text>
            <Text style={styles.body}>{route[index]?.label}</Text>
            <Text style={styles.body}>{event ? (event.kind === 'skip' ? 'Skipped' : index < reached ? 'Stop passed' : 'Bus arrived') + ' · ' + clock(Date.parse(event.recorded_at)) :
              index >= 0 && index <= reached ? 'Stop passed' : estimate ?
              (estimate.time < now ? 'ETA passed' : (minutes ?? 0) + ' min') + ' · ' + estimate.source + ' · ' + clock(estimate.time) :
              'Awaiting estimate'}</Text>
            {estimate && estimate.time >= now && leave !== null ? <Text style={styles.body}>{
              leave === 0 ? 'Leave home now' : 'Leave home in ' + leave + ' min'
            } · {walk} min walk · {buffer} min buffer</Text> : null}
          </View>;
        }) : predictions.map((estimate, index) => <Text key={index} style={styles.body}>
          {estimate.name} · {clock(estimate.time)} · {estimate.source}
        </Text>)}
        {!outdated && snapshot.drivers.includes(bus.id) && (!ride || ride.driver_id === session.user.id) ?
          <DriverControls key={ride?.id ?? 'ready'} bus={bus} ride={ride} next={route[reached + 1]} accessToken={session.access_token} /> : null}
        {latest && !assignments.length ? route.map(stop => {
          const event = snapshot.stopEvents.find(row => row.trip_id === latest.id && row.stop_sequence === stop.sequence);
          return event ? <Text key={stop.sequence} style={styles.body}>{stop.label} · {event.kind === 'skip' ? 'Skipped' : 'Reached'} · {clock(Date.parse(event.recorded_at))}</Text> : null;
        }) : null}
        {position && ride?.sharing && !outdated ? <Text style={styles.body}>{
          freshness({ at: Date.parse(position.observed_at), lat: position.latitude, lon: position.longitude, remaining: 0 }, now) === 'fresh'
            ? 'Recent position' : 'Stale position'
        } · observed {clock(Date.parse(position.observed_at))} · {position.latitude.toFixed(4)}, {position.longitude.toFixed(4)}</Text> : null}
      </View>;
    })}
  </>;
}

export default function SchoolAccess() {
  const [session, setSession] = useState<Session | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [profileName, setProfileName] = useState('');
  const [editProfile, setEditProfile] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    const { auth } = supabase;
    const { data: { subscription } } = auth.onAuthStateChange((_, next) => setSession(next));
    const appState = AppState.addEventListener('change', state => {
      if (state === 'active') void auth.startAutoRefresh();
      else void auth.stopAutoRefresh();
    });
    void auth.startAutoRefresh();
    return () => {
      subscription.unsubscribe();
      appState.remove();
      void auth.stopAutoRefresh();
    };
  }, []);

  async function signIn() {
    if (!supabase || !email.trim() || !password || busy) return;
    setBusy(true);
    setProblem('');
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) setProblem('Sign-in failed. Check your school account and connection.');
    } catch {
      setProblem('Sign-in is unavailable. Check your connection.');
    } finally {
      setPassword('');
      setBusy(false);
    }
  }

  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Link href="/profile" style={styles.link}>Explore offline demo</Link>
    <Text accessibilityRole="header" style={styles.heading}>School access</Text>
    {!supabase ? <Text style={styles.body}>School access requires a configured Supabase project.</Text> :
      session ? <>
        <Text style={styles.body}>{typeof session.user.user_metadata.display_name === 'string' ? session.user.user_metadata.display_name : session.user.email}</Text>
        <Pressable accessibilityRole="button" onPress={() => {
          setProfileName(typeof session.user.user_metadata.display_name === 'string' ? session.user.user_metadata.display_name : '');
          setEditProfile(!editProfile);
        }}><Text style={styles.link}>{editProfile ? 'Close profile' : 'Edit profile'}</Text></Pressable>
        {editProfile ? <View style={styles.card}>
          <Text style={styles.body}>Your school manages bus assignments and account permissions.</Text>
          <TextInput accessibilityLabel="Display name" placeholder="Display name" style={styles.input}
            value={profileName} maxLength={60} onChangeText={setProfileName} />
          <Pressable accessibilityRole="button" style={styles.button} disabled={busy} onPress={async () => {
            if (!supabase || busy || !profileName.trim()) return;
            setBusy(true);
            try {
              const { error } = await supabase.auth.updateUser({ data: { display_name: profileName.trim() } });
              if (error) throw error;
              setEditProfile(false);
              setProblem('');
            } catch {
              setProblem('Profile could not be updated.');
            } finally {
              setBusy(false);
            }
          }}><Text style={styles.action}>Save profile</Text></Pressable>
        </View> : null}
        <Pressable accessibilityRole="button" style={styles.button} onPress={async () => {
          if (!supabase) return;
          try {
            const { error } = await supabase.auth.signOut({ scope: 'local' });
            setProblem(error ? 'Sign-out failed. Check your connection and try again.' : '');
            if (!error) router.replace('/');
          } catch {
            setProblem('Sign-out failed. Check your connection and try again.');
          }
        }}><Text style={styles.action}>Sign out</Text></Pressable>
        {problem ? <Text accessibilityLiveRegion="polite" style={styles.error}>{problem}</Text> : null}
        <SchoolData key={session.user.id} client={supabase} session={session} />
      </> : <View style={styles.card}>
        <Text style={styles.body}>Sign in with the account provisioned by your school. Bus records are visible through school assignments.</Text>
        <TextInput accessibilityLabel="School email" placeholder="School email" autoCapitalize="none" autoComplete="email"
          keyboardType="email-address" value={email} onChangeText={setEmail} style={styles.input} />
        <TextInput accessibilityLabel="Password" placeholder="Password" autoComplete="current-password" secureTextEntry
          value={password} onChangeText={setPassword} style={styles.input} />
        {problem ? <Text accessibilityLiveRegion="polite" style={styles.error}>{problem}</Text> : null}
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} style={styles.button} onPress={signIn} disabled={busy}>
          <Text style={styles.action}>{busy ? 'Signing in…' : 'Sign in'}</Text>
        </Pressable>
      </View>}
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F6F9' },
  content: { padding: 20, gap: 14, width: '100%', maxWidth: 620, alignSelf: 'center' },
  heading: { color: '#101828', fontSize: 30, fontWeight: '800' },
  link: { color: '#1D4ED8', fontWeight: '700', paddingVertical: 10 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18, gap: 10 },
  title: { color: '#101828', fontSize: 18, fontWeight: '700' },
  body: { color: '#475467', lineHeight: 21 },
  error: { color: '#92400E', fontWeight: '700' },
  assignment: { borderTopWidth: 1, borderColor: '#E3E9F2', paddingTop: 10, gap: 8 },
  disabled: { opacity: 0.6 },
  input: { color: '#101828', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, padding: 12, minHeight: 48 },
  button: { backgroundColor: '#2563EB', padding: 13, minHeight: 48, borderRadius: 12, alignItems: 'center' },
  action: { color: '#FFFFFF', fontWeight: '700' },
});
