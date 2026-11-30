import AsyncStorage from '@react-native-async-storage/async-storage';
import { Link, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { cities, demoAssignment, demoProfileKey, departurePreferencesKey, readDemoProfile, type DemoProfile } from '../src/fleet';
import { ui } from '../src/ui';

const empty: DemoProfile = { name: '', role: 'Parent', city: '', school: '', bus: '', stop: '' };

export default function Profile() {
  const [profile, setProfile] = useState(empty);
  const [error, setError] = useState('');
  const [state, setState] = useState(false);
  const [walk, setWalk] = useState('4');
  const [buffer, setBuffer] = useState('2');
  useEffect(() => {
    void AsyncStorage.multiGet([demoProfileKey, departurePreferencesKey]).then(values => {
      const saved = readDemoProfile(values[0][1]);
      if (values[1][1]) {
        const preferences = JSON.parse(values[1][1]);
        if (/^\d{1,3}$/.test(preferences.walk)) setWalk(String(preferences.walk));
        if (/^\d{1,3}$/.test(preferences.buffer)) setBuffer(String(preferences.buffer));
      }
      if (saved) { setProfile(saved); setState(true); }
    }).catch(() => setError('Could not load your demo profile.'));
  }, []);
  const city = cities.find(item => item.id === profile.city);
  const school = city?.schools.find(item => item.id === profile.school);
  const bus = school?.buses.find(item => item.id === profile.bus);

  function choices(label: string, options: { id: string; name: string }[], selected: string, select: (id: string) => void) {
    return <View style={ui.card}>
      <Text style={ui.title}>{label}</Text>
      {options.length ? options.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: item.id === selected }}
        onPress={() => select(item.id)} style={[ui.choice, item.id === selected && ui.selected]}><Text style={ui.body}>{item.name}</Text></Pressable>)
        : <Text style={ui.body}>Make the preceding selection first.</Text>}
    </View>;
  }

  async function save() {
    if (!profile.name.trim() || !demoAssignment(profile) || (profile.role === 'Parent' && (!walk || !buffer))) {
      setError('Enter a demo name and select your complete assignment.');
      return;
    }
    try {
      await AsyncStorage.multiSet([
        [demoProfileKey, JSON.stringify({ ...profile, name: profile.name.trim() })],
        [departurePreferencesKey, JSON.stringify({ walk, buffer })],
      ]);
      router.replace('/demo');
    } catch {
      setError('Could not save your demo profile.');
    }
  }

  return <SafeAreaView style={ui.safe}><ScrollView contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled">
    <Link href="/" style={ui.link}>Back</Link>
    <Text accessibilityRole="header" style={ui.heading}>Demo profile</Text>
    <Text style={ui.body}>Explore illustrative schools and simulated routes. Use a fictional name.</Text>
    <TextInput accessibilityLabel="Demo name" placeholder="Demo name" style={ui.input} value={profile.name}
      maxLength={60} onChangeText={name => setProfile(old => ({ ...old, name }))} />
    {choices('Role', ['Parent', 'Driver', 'School'].map(name => ({ id: name, name })), profile.role,
      role => setProfile(old => ({ ...old, role: role as DemoProfile['role'] })))}
    {choices('State', [{ id: 'UP', name: 'Uttar Pradesh' }], state ? 'UP' : '', () => setState(true))}
    {choices('City', state ? cities : [], profile.city, cityId => setProfile(old => ({ ...old, city: cityId, school: '', bus: '', stop: '' })))}
    {choices('School', city?.schools ?? [], profile.school, schoolId => setProfile(old => ({ ...old, school: schoolId, bus: '', stop: '' })))}
    {choices('Bus', school?.buses.map(item => ({ id: item.id, name: item.id + ' · ' + item.routeName })) ?? [],
      profile.bus, busId => setProfile(old => ({ ...old, bus: busId, stop: '' })))}
    {choices('Assigned stop', bus?.stops ?? [], profile.stop, stop => setProfile(old => ({ ...old, stop })))}
    {profile.role === 'Parent' ? <View style={ui.card}>
      <Text style={ui.title}>Departure preferences</Text>
      <Text style={ui.body}>Walking minutes</Text>
      <TextInput accessibilityLabel="Walking minutes" keyboardType="number-pad" maxLength={3}
        value={walk} onChangeText={value => setWalk(value.replace(/\D/g, ''))} style={ui.input} />
      <Text style={ui.body}>Safety buffer in minutes</Text>
      <TextInput accessibilityLabel="Safety buffer in minutes" keyboardType="number-pad" maxLength={3}
        value={buffer} onChangeText={value => setBuffer(value.replace(/\D/g, ''))} style={ui.input} />
    </View> : null}
    {error ? <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text> : null}
    <Pressable accessibilityRole="button" style={ui.button} onPress={save}><Text style={ui.action}>Save and open dashboard</Text></Pressable>
  </ScrollView></SafeAreaView>;
}
