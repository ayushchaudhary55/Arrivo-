import { Link, router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { arrivals, departure, freshness, initialTrip, minute, transition, type Action, type Trip } from '../src/arrival';

import { demoAssignment, demoProfileKey, departurePreferencesKey, readDemoProfile, type DemoProfile } from '../src/fleet';

type Role = DemoProfile['role'];
const demoTrips: Record<string, Trip> = {};
const phaseLabel: Record<Trip['phase'], string> = {
  ready: 'Not started', active: 'On route', ended: 'Cancelled', completed: 'Completed', paused: 'Paused',
};
const status = (trip?: Trip) => trip?.phase === 'active' && trip.manual?.reason ? 'Delayed' : phaseLabel[trip?.phase ?? 'ready'];
type Icon = keyof typeof Feather.glyphMap;
const colors = { ink: '#101828', blue: '#2563EB', paper: '#FFFFFF', surface: '#F4F6F9', muted: '#475467', green: '#16A34A', warning: '#F59E0B', error: '#DC2626' };
const roles: { name: Role; icon: Icon }[] = [
  { name: 'Parent', icon: 'home' }, { name: 'Driver', icon: 'navigation' }, { name: 'School', icon: 'grid' },
];
const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

function Card({ children }: { children: ReactNode }) {
  return <View style={s.card}>{children}</View>;
}

function Button({ children, icon, onPress, secondary = false }: {
  children: string; icon: Icon; onPress: () => void; secondary?: boolean;
}) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [
    s.button, secondary && s.secondary, pressed && s.pressed,
  ]}>
    <Feather name={icon} size={17} color={secondary ? colors.blue : colors.paper} />
    <Text style={[s.buttonText, secondary && s.secondaryText]}>{children}</Text>
  </Pressable>;
}

function Field({ label, value, change, numeric = false }: {
  label: string; value: string; change: (value: string) => void; numeric?: boolean;
}) {
  return <View style={s.field}>
    <Text style={s.label}>{label}</Text>
    <TextInput accessibilityLabel={label} value={value} onChangeText={change} keyboardType={numeric ? 'number-pad' : 'default'} maxLength={numeric ? 3 : 100} style={s.input} />
  </View>;
}

export default function Demo() {
  const [profile, setProfile] = useState<DemoProfile | null>(null);
  useEffect(() => {
    void AsyncStorage.getItem(demoProfileKey).then(value => {
      const saved = readDemoProfile(value);
      if (saved) setProfile(saved);
      else router.replace('/profile');
    }).catch(() => router.replace('/profile'));
  }, []);
  const assignment = profile && demoAssignment(profile);
  return profile && assignment ? <Dashboard profile={profile} assignment={assignment} /> : null;
}

function Dashboard({ profile, assignment }: { profile: DemoProfile; assignment: NonNullable<ReturnType<typeof demoAssignment>> }) {
  const [role, setRole] = useState<Role>(profile.role);
  const [busId, setBusId] = useState(assignment.bus.id);
  const bus = assignment.school.buses.find(item => item.id === busId) ?? assignment.bus;
  const { stops } = bus;
  const assignedIndex = bus.id === profile.bus ? assignment.index : 0;
  const [now, setNow] = useState(Date.now);
  const [trips, setTrips] = useState(() => ({ ...demoTrips }));
  const trip = trips[bus.id] ?? initialTrip(now);
  const [walk, setWalk] = useState('4');
  const [buffer, setBuffer] = useState('2');
  const [loaded, setLoaded] = useState(false);
  const [manual, setManual] = useState('8');
  const [reason, setReason] = useState('');
  const [selectedStop, setSelectedStop] = useState(assignment.index);
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(departurePreferencesKey).then((saved) => {
      if (!saved) return;
      const preferences = JSON.parse(saved);
      if (/^\d{1,3}$/.test(preferences.walk)) setWalk(String(preferences.walk));
      if (/^\d{1,3}$/.test(preferences.buffer)) setBuffer(String(preferences.buffer));
    }).catch(() => setStorageError(true)).finally(() => setLoaded(true));
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(departurePreferencesKey, JSON.stringify({ walk, buffer })).catch(() => setStorageError(true));
  }, [walk, buffer, loaded]);

  type WithoutTime<T> = T extends Action ? Omit<T, 'at'> : never;
  const send = (action: WithoutTime<Action>) => {
    const at = Date.now();
    setNow(at);
    demoTrips[bus.id] = transition(demoTrips[bus.id] ?? initialTrip(at), { ...action, at }, stops);
    setTrips({ ...demoTrips });
  };

  const active = trip.phase === 'active';
  const upcoming = arrivals(trip, stops, now);
  const assigned = upcoming[assignedIndex - trip.reached - 1];
  const confirmed = trip.confirmations?.filter(item => !item.skipped) ?? [];
  const lastStop = confirmed.at(-1);
  const selectedArrival = upcoming.find(item => item.name === stops[selectedStop].name);
  const leave = assigned ? departure(assigned.time, now, Number(walk), Number(buffer)) : null;
  const remaining = assigned ? Math.ceil((assigned.time - now) / minute) : null;
  const location = freshness(trip.fix, now);
  const ownConfirmation = trip.confirmations?.find(item => item.index === assignedIndex);
  const positionLabel = location === 'stale' ? 'Stale sample' : trip.sharing ? 'Recent simulated sample' : 'Sharing stopped';

  function confirmCancel() {
    Alert.alert('Cancel this trip?', 'The previous stop confirmations will remain in the timeline.', [
      { text: 'Keep trip', style: 'cancel' },
      { text: 'Cancel trip', style: 'destructive', onPress: () => send({ kind: 'end' }) },
    ]);
  }

  return <SafeAreaView style={s.safe}>
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <View style={s.header}>
        <View style={s.brand}>
          <View style={s.logo}><Feather name="navigation" size={19} color={colors.paper} /></View>
          <View><Text style={s.wordmark}>Arrivo</Text><Text style={s.small}>Know when. Know where.</Text></View>
        </View>
        <Text style={s.badge}>DEMO</Text>
      </View>
      <View accessibilityRole="tablist" style={s.tabs}>
        {roles.map(item => <Pressable key={item.name} accessibilityRole="tab" accessibilityState={{ selected: item.name === role }}
          style={[s.tab, item.name === role && s.selected]} onPress={() => {
            setRole(item.name);
            if (item.name === 'Parent') {
              setBusId(profile.bus);
              setSelectedStop(assignment.index);
            }
          }}>
          <Feather name={item.icon} size={16} color={item.name === role ? colors.blue : colors.muted} />
          <Text style={[s.label, item.name === role && s.secondaryText]}>{item.name}</Text>
        </Pressable>)}
      </View>
      <Text style={s.heading} accessibilityRole="header">{role === 'Parent' ? 'Your bus arrival' : role === 'Driver' ? 'Trip controls' : 'Fleet overview'}</Text>
      <Text style={s.small}>{role === 'Parent' ? profile.name + ' · ' + stops[assignedIndex].name : role === 'Driver' ? bus.driver : assignment.school.name}{' · ' + assignment.city.name}</Text>

      <View style={s.hero}>
        <View style={s.heroHeader}>
          <Feather name="truck" size={20} color="#BFDBFE" />
          <Text style={s.heroLabel}>{bus.id} · {bus.routeName.toUpperCase()}</Text>
        </View>
        <Text style={s.heroValue}>{role === 'Parent' && assigned ? (assigned.time < now ? 'ETA passed' : remaining === 0 ? 'Due now' : remaining + ' min') :
          role === 'Parent' && ownConfirmation
            ? (ownConfirmation.skipped ? 'Assigned stop skipped' : trip.reached > assignedIndex ? 'Assigned stop passed' : 'Bus arrived') : status(trip)}</Text>
        <Text style={s.heroLabel}>{role === 'Parent' && assigned ? assigned.source + ' · ' + time(assigned.time) :
          trip.completedAt ? 'Completed at ' + time(trip.completedAt) + ' · ' + confirmed.length + ' stops confirmed' : status(trip)}</Text>
      </View>

      {trip.manual?.reason && active ? <Card><Text style={s.alert}>Delay reported · {trip.manual.reason}</Text>
        <Text style={s.small}>{trip.manual.author} · {time(trip.manual.at)}</Text></Card> : null}

      {role === 'Parent' && <>
        {leave !== null && assigned && assigned.time >= now ? <Card><Text style={s.title}>{leave === 0 ? 'Leave home now' : leave <= 2 ? 'Get ready to leave' : 'Leave home in ' + leave + ' min'}</Text>
          <Text style={s.small}>Depart at {time(assigned.time - (Number(walk) + Number(buffer)) * minute)} · {Number(walk)} min walk · {Number(buffer)} min buffer</Text></Card> : null}
        {trip.manual && active && assigned ? <Text style={s.small}>Manual update by {trip.manual.author} at {time(trip.manual.at)}</Text> : null}
        <Card>
          <Text style={s.title}>Route schematic</Text>
          <View style={s.route}>
            {stops.map((stop, index) => <Pressable key={stop.name} accessibilityRole="button" accessibilityLabel={stop.name}
              accessibilityState={{ selected: selectedStop === index }} onPress={() => setSelectedStop(index)} style={s.stop}>
              <View style={[s.dot, index <= trip.reached && s.reached, index === selectedStop && s.selectedDot]} />
              <Text style={s.stopLabel}>{stop.name}</Text>
            </Pressable>)}
          </View>
          <Text style={s.label}>{stops[selectedStop].name} · {selectedStop <= trip.reached ? 'Reached' :
            selectedArrival ? time(selectedArrival.time) + ' · ' + selectedArrival.source : 'Awaiting estimate'}</Text>
          <Text style={s.small}>{lastStop ? 'Last confirmed ' + stops[lastStop.index].name + ' · ' + time(lastStop.at) : 'School departure point'}
          </Text>
          <Text style={s.small}>{trip.fix ? positionLabel + ' · observed ' + time(trip.fix.at) + ' · ' +
            trip.fix.lat.toFixed(4) + ', ' + trip.fix.lon.toFixed(4) : 'No position sample received'}</Text>
        </Card>
        <Card><Text style={s.title}>Departure preferences</Text>
          <View style={s.row}>
            <Field label="Walk in minutes" value={walk} change={value => setWalk(value.replace(/\D/g, ''))} numeric />
            <Field label="Safety buffer" value={buffer} change={value => setBuffer(value.replace(/\D/g, ''))} numeric />
          </View>
          {storageError ? <Text style={s.alert}>Preferences could not be saved on this device.</Text> : null}
        </Card>
      </>}

      {role === 'Driver' && <Card>
        <Text style={s.title}>{assignment.school.name} · {bus.routeName}</Text>
        <Text style={s.small}>Only use trip controls while safely parked or as an attendant. Location controls generate synthetic samples and request no device permissions.</Text>
        {trip.phase === 'paused' ? <>
          <Button icon="play" onPress={() => send({ kind: 'resume' })}>Resume trip</Button>
          <Button secondary icon="x" onPress={() => confirmCancel()}>Cancel trip</Button>
        </> : !active ? <Button icon="play" onPress={() => send({ kind: 'start' })}>Start demo trip</Button> : <>
          {trip.reached < stops.length - 1 ? <Button icon="check" onPress={() => send({ kind: 'reach', expected: trip.reached + 1 })}>
            {'Mark ' + stops[trip.reached + 1].name + ' reached'}
          </Button> : <Text style={s.label}>All stops reached</Text>}
          {!trip.sharing ? <Button secondary icon="map-pin" onPress={() => Alert.alert('Enable simulated sharing?', 'Only synthetic coordinates will be added during this active demo trip.', [
            { text: 'Cancel', style: 'cancel' }, { text: 'Enable', onPress: () => send({ kind: 'consent' }) },
          ])}>Enable simulated sharing</Button> : <>
            <Button secondary icon="map-pin" onPress={() => send({ kind: 'fix', lat: 28.6201 + (trip.reached + 1) * .003, lon: 77.2111, remaining: 2 })}>Send simulated sample</Button>
            <Button secondary icon="pause" onPress={() => send({ kind: 'pause' })}>Pause simulated sharing</Button>
          </>}
          {trip.reached < stops.length - 1 && <>
            <Field label="Minutes to next stop" value={manual} change={value => setManual(value.replace(/\D/g, ''))} numeric />
            <Field label="Delay reason" value={reason} change={setReason} />
            <Button secondary icon="clock" onPress={() => {
              if (!manual) return Alert.alert('Enter minutes to the next stop');
              send({ kind: 'manual', minutes: Number(manual), reason: reason.trim(), author: bus.driver });
            }}>Publish manual ETA</Button>
          </>}
          <Button secondary icon="pause" onPress={() => send({ kind: 'hold' })}>Pause trip</Button>
          <Button secondary icon="skip-forward" onPress={() => {
            if (!reason.trim()) return Alert.alert('Enter a reason before skipping a stop');
            const expected = trip.reached + 1;
            Alert.alert('Skip ' + stops[expected].name + '?', reason, [
              { text: 'Keep stop', style: 'cancel' },
              { text: 'Skip stop', style: 'destructive', onPress: () => send({ kind: 'skip', expected, reason }) },
            ]);
          }}>Skip next stop</Button>
          <Button secondary icon="square" onPress={confirmCancel}>Cancel trip</Button>
        </>}
      </Card>}

      {role === 'School' && <Card>
        <Text style={s.title}>{assignment.school.name} fleet</Text>
        <Text style={s.small}>3 buses · {assignment.school.buses.filter(item => trips[item.id]?.phase === 'active').length} active · {assignment.school.buses.filter(item => status(trips[item.id]) === 'Delayed').length} delayed · {assignment.school.buses.filter(item => trips[item.id]?.phase === 'completed').length} complete · {assignment.school.buses.filter(item => status(trips[item.id]) === 'Not started').length} not started</Text>
        {assignment.school.buses.map(item => {
          const current = trips[item.id];
          const next = (current?.reached ?? -1) + 1;
          const projected = current ? arrivals(current, item.stops, now).at(-1) : undefined;
          const last = current?.confirmations?.filter(event => !event.skipped).at(-1);
          return <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: item.id === bus.id }}
            onPress={() => { setBusId(item.id); setSelectedStop(0); }} style={s.line}>
            <View style={s.event}><Text style={s.label}>{item.id} · {item.routeName} · {status(current)}</Text>
              <Text style={s.small}>{item.driver} · {5 - next} remaining</Text>
              <Text style={s.small}>{last ? item.stops[last.index].name : item.origin.name} · {item.stops[next]?.name ?? 'Route complete'}</Text>
              {projected ? <Text style={s.small}>Estimated finish {time(projected.time)}</Text> : null}
              {current ? <Text style={s.small}>Updated {time(current.history.at(-1)?.at ?? current.anchor)}</Text> : null}
            </View>
            <Feather name="chevron-right" size={18} color={colors.blue} />
          </Pressable>;
        })}
      </Card>}

      <Card>
        <Text style={s.title}>Route progress</Text>
        <Text style={s.small}>{confirmed.length} confirmed · {stops.length - trip.reached - 1} remaining · Last confirmed: {lastStop ? stops[lastStop.index].name : bus.origin.name}</Text>
        <Text style={s.label}>{bus.origin.name} · School departure</Text>
        {stops.map((stop, index) => {
          const event = trip.confirmations?.find(item => item.index === index);
          const next = active && index === trip.reached + 1;
          const prediction = upcoming[index - trip.reached - 1];
          return <View style={s.line} key={stop.id}>
            <Feather name={event?.skipped ? 'skip-forward' : event ? 'check-circle' : next ? 'truck' : 'map-pin'}
              color={event ? colors.green : colors.blue} size={17} />
            <View style={s.event}>
              <Text style={s.label}>{stop.name}{next ? ' · Next destination' : ''}</Text>
              <Text style={s.small}>{event ? (event.skipped ? 'Skipped' : 'Confirmed') + ' · ' + time(event.at) :
                prediction ? prediction.source + ' · ' + time(prediction.time) : 'Awaiting estimate'}</Text>
            </View>
          </View>;
        })}
      </Card>

      {role !== 'Parent' && upcoming.length ? <Card><Text style={s.title}>Upcoming arrivals</Text>
        {upcoming.map(item => <View style={s.line} key={item.name}><View><Text style={s.label}>{item.name}</Text>
          <Text style={s.small}>{item.source}</Text></View><Text style={s.label}>{time(item.time)}</Text></View>)}
      </Card> : null}
      <Card><Text style={s.title}>Trip timeline</Text>
        {trip.history.length ? [...trip.history].reverse().slice(0, 12).map((event, index) =>
          <View key={index} style={s.line}><Text style={[s.label, s.event]}>{event.label}</Text><Text style={s.small}>{time(event.at)}</Text></View>
        ) : <Text style={s.small}>Switch to Driver to start a synthetic trip.</Text>}
      </Card>
      <Link href="/profile" style={[s.footer, s.secondaryText]}>Edit demo profile or explore a school</Link>
      <Button secondary icon="log-out" onPress={() => void AsyncStorage.removeItem(demoProfileKey)
        .then(() => router.replace('/')).catch(() => Alert.alert('Could not clear the demo profile'))}>Exit demo profile</Button>
      <Button secondary icon="rotate-ccw" onPress={() => Alert.alert('Reset ' + bus.id + '?', 'This clears this simulated trip.', [
        { text: 'Keep trip', style: 'cancel' },
        { text: 'Reset', style: 'destructive', onPress: () => {
          delete demoTrips[bus.id];
          setTrips({ ...demoTrips });
        } },
      ])}>Reset selected demo bus</Button>
      <Text style={s.footer}>Demo profiles and coordinates stay on this device. Trip activity resets when the app restarts.</Text>
    </ScrollView>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  content: { width: '100%', maxWidth: 620, alignSelf: 'center', padding: 20, paddingBottom: 36, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' },
  wordmark: { fontSize: 25, fontWeight: '800', color: colors.ink, letterSpacing: -1 },
  badge: { color: '#1E40AF', backgroundColor: '#DBEAFE', fontWeight: '800', fontSize: 11, letterSpacing: 1, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6 },
  tabs: { flexDirection: 'row', borderRadius: 16, padding: 4, backgroundColor: '#E6EBF3', gap: 4 },
  tab: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 5, borderRadius: 12 },
  selected: { backgroundColor: colors.paper },
  heading: { fontSize: 30, fontWeight: '800', letterSpacing: -1, color: colors.ink, marginTop: 8, marginBottom: -10 },
  hero: { backgroundColor: colors.ink, borderRadius: 25, padding: 23, gap: 8 },
  heroHeader: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  heroLabel: { color: '#BFDBFE', fontWeight: '600', letterSpacing: .5 },
  heroValue: { fontSize: 43, fontWeight: '800', letterSpacing: -1.6, color: colors.paper },
  card: { padding: 17, gap: 10, backgroundColor: colors.paper, borderRadius: 20, borderWidth: 1, borderColor: '#E3E9F2' },
  title: { fontSize: 18, fontWeight: '800', color: colors.ink },
  label: { fontSize: 13, color: colors.ink, fontWeight: '600' },
  small: { fontSize: 13, lineHeight: 19, color: colors.muted },
  row: { flexDirection: 'row', gap: 12 },
  field: { flexGrow: 1, flexBasis: 0, gap: 5 },
  input: { minHeight: 46, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, paddingHorizontal: 10, color: colors.ink },
  route: { flexDirection: 'row', paddingVertical: 4, borderRadius: 12, backgroundColor: '#EEF4FF' },
  stop: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 3 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#94A3B8' },
  reached: { backgroundColor: colors.green },
  selectedDot: { backgroundColor: colors.blue },
  stopLabel: { textAlign: 'center', fontSize: 11, color: colors.ink },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: 1, borderColor: '#EDF0F5', paddingTop: 8 },
  event: { flex: 1 },
  button: { padding: 10, minHeight: 47, borderRadius: 12, backgroundColor: colors.blue, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  secondary: { backgroundColor: '#EFF6FF' },
  buttonText: { color: colors.paper, fontWeight: '700', textAlign: 'center', flexShrink: 1 },
  secondaryText: { color: '#1D4ED8' },
  pressed: { opacity: .78 },
  alert: { color: '#92400E', fontWeight: '700' },
  footer: { color: colors.muted, fontSize: 12, textAlign: 'center' },
});
