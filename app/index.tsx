import { Link } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { arrivals, departure, freshness, initialTrip, minute, stops, transition, type Action, type Trip } from '../src/arrival';

type Role = 'Parent' | 'Driver' | 'School';
type Icon = keyof typeof Feather.glyphMap;
const colors = { ink: '#101828', blue: '#2563EB', paper: '#FFFFFF', surface: '#F4F6F9', muted: '#475467', green: '#16A34A', warning: '#F59E0B', error: '#DC2626' };
const roles: { name: Role; icon: Icon }[] = [
  { name: 'Parent', icon: 'home' }, { name: 'Driver', icon: 'navigation' }, { name: 'School', icon: 'grid' },
];
const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const storageKey = 'arrivo.preferences.v1';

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

export default function Dashboard() {
  const [role, setRole] = useState<Role>('Parent');
  const [now, setNow] = useState(Date.now);
  const [trip, setTrip] = useState<Trip>(() => initialTrip(Date.now()));
  const [walk, setWalk] = useState('4');
  const [buffer, setBuffer] = useState('2');
  const [loaded, setLoaded] = useState(false);
  const [manual, setManual] = useState('8');
  const [reason, setReason] = useState('');
  const [selectedStop, setSelectedStop] = useState(1);
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(storageKey).then((saved) => {
      if (!saved) return;
      const preferences = JSON.parse(saved);
      if (/^\d{1,3}$/.test(preferences.walk)) setWalk(String(preferences.walk));
      if (/^\d{1,3}$/.test(preferences.buffer)) setBuffer(String(preferences.buffer));
    }).catch(() => setStorageError(true)).finally(() => setLoaded(true));
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(storageKey, JSON.stringify({ walk, buffer })).catch(() => setStorageError(true));
  }, [walk, buffer, loaded]);

  type WithoutTime<T> = T extends Action ? Omit<T, 'at'> : never;
  const send = (action: WithoutTime<Action>) => {
    const at = Date.now();
    setNow(at);
    setTrip(previous => transition(previous, { ...action, at }));
  };

  const active = trip.phase === 'active';
  const upcoming = arrivals(trip, stops, now);
  const assigned = upcoming.find(item => item.name === stops[1].name);
  const selectedArrival = upcoming.find(item => item.name === stops[selectedStop].name);
  const leave = assigned ? departure(assigned.time, now, Number(walk), Number(buffer)) : null;
  const remaining = assigned ? Math.ceil((assigned.time - now) / minute) : null;
  const location = freshness(trip.fix, now);
  const positionLabel = location === 'stale' ? 'Stale sample' : trip.sharing ? 'Recent simulated sample' : 'Sharing stopped';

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
          style={[s.tab, item.name === role && s.selected]} onPress={() => setRole(item.name)}>
          <Feather name={item.icon} size={16} color={item.name === role ? colors.blue : colors.muted} />
          <Text style={[s.label, item.name === role && s.secondaryText]}>{item.name}</Text>
        </Pressable>)}
      </View>
      <Text style={s.heading} accessibilityRole="header">{role === 'Parent' ? 'Your bus arrival' : role === 'Driver' ? 'Trip controls' : 'Fleet overview'}</Text>
      <Text style={s.small}>{role === 'Parent' ? 'Demo student · Maple Library' : 'Juniper School · Synthetic fleet'}</Text>

      <View style={s.hero}>
        <View style={s.heroHeader}>
          <Feather name="truck" size={20} color="#BFDBFE" />
          <Text style={s.heroLabel}>BUS 07 · CEDAR LOOP</Text>
        </View>
        <Text style={s.heroValue}>{role === 'Parent' && assigned ? (assigned.time < now ? 'ETA passed' : remaining === 0 ? 'Due now' : remaining + ' min') :
          trip.phase === 'ended' ? 'Trip ended' : active ? (trip.manual?.reason ? 'Delay reported' : 'On route') : 'Awaiting trip'}</Text>
        <Text style={s.heroLabel}>{role === 'Parent' && assigned ? assigned.source + ' · ' + time(assigned.time) :
          role === 'Parent' && active && trip.reached >= 1 ? 'Maple Library reached' : 'Trip status'}</Text>
      </View>

      {trip.manual?.reason && active ? <Card><Text style={s.alert}>Delay reported · {trip.manual.reason}</Text>
        <Text style={s.small}>{trip.manual.author} · {time(trip.manual.at)}</Text></Card> : null}

      {role === 'Parent' && <>
        {leave !== null && assigned && assigned.time >= now ? <Card><Text style={s.title}>{leave === 0 ? 'Leave home now' : 'Leave home in ' + leave + ' min'}</Text>
          <Text style={s.small}>{Number(walk)} min walk · {Number(buffer)} min safety buffer</Text></Card> : null}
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
        <Text style={s.title}>Juniper School route</Text>
        <Text style={s.small}>Only use trip controls while safely parked or as an attendant. Location controls generate synthetic samples and request no device permissions.</Text>
        {!active ? <Button icon="play" onPress={() => send({ kind: 'start' })}>Start demo trip</Button> : <>
          {trip.reached < stops.length - 1 ? <Button icon="check" onPress={() => send({ kind: 'reach' })}>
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
              send({ kind: 'manual', minutes: Number(manual), reason: reason.trim(), author: 'Demo attendant' });
            }}>Publish manual ETA</Button>
          </>}
          <Button secondary icon="square" onPress={() => send({ kind: 'end' })}>End demo trip</Button>
        </>}
      </Card>}

      {role === 'School' && <Card>
        <Text style={s.title}>Bus 07 · Cedar Loop</Text>
        <Text style={s.small}>Demo attendant · 1 synthetic student assignment</Text>
        {stops.map(stop => <View style={s.line} key={stop.name}><Text style={s.label}>{stop.name}</Text>
          <Text style={s.small}>{stop.minutes} min segment</Text></View>)}
      </Card>}

      {role !== 'Parent' && upcoming.length ? <Card><Text style={s.title}>Upcoming arrivals</Text>
        {upcoming.map(item => <View style={s.line} key={item.name}><View><Text style={s.label}>{item.name}</Text>
          <Text style={s.small}>{item.source}</Text></View><Text style={s.label}>{time(item.time)}</Text></View>)}
      </Card> : null}
      <Card><Text style={s.title}>Trip timeline</Text>
        {trip.history.length ? [...trip.history].reverse().slice(0, 12).map((event, index) =>
          <View key={index} style={s.line}><Text style={[s.label, s.event]}>{event.label}</Text><Text style={s.small}>{time(event.at)}</Text></View>
        ) : <Text style={s.small}>Switch to Driver to start a synthetic trip.</Text>}
      </Card>
      {process.env.EXPO_PUBLIC_SUPABASE_URL && process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?
        <Link href="/school" style={[s.footer, s.secondaryText]}>Sign in to your school</Link> : null}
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
