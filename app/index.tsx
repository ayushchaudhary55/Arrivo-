import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { demoProfileKey, readDemoProfile } from '../src/fleet';
import { supabase } from '../src/supabase';
import { ui } from '../src/ui';

const accountTypes = ['Parent', 'Driver or attendant', 'School administrator'] as const;
type AccountType = typeof accountTypes[number];
type Mode = 'login' | 'signup' | 'recover' | 'reset';

export default function Welcome() {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);
  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<AccountType>('Parent');
  const [school, setSchool] = useState('');
  const [city, setCity] = useState('');

  useEffect(() => {
    let mounted = true;
    void (async () => {
      try {
        const session = await supabase?.auth.getSession();
        if (!mounted) return;
        if (session?.data.session) {
          router.replace('/school');
          return;
        }
        const saved = readDemoProfile(await AsyncStorage.getItem(demoProfileKey));
        if (mounted && saved) router.replace('/demo');
      } catch {
        if (mounted) setMessage('Saved access could not be restored. You can sign in or open the demo.');
      } finally {
        if (mounted) setChecking(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  function change(next: Mode) {
    setMode(next);
    setPassword('');
    setCode('');
    setMessage('');
  }

  async function submit() {
    if (!supabase || busy) return;
    const address = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return setMessage('Enter a valid email address.');
    if ((mode === 'login' && !password) || ((mode === 'signup' || mode === 'reset') && password.length < 8)) {
      return setMessage(mode === 'login' ? 'Enter your password.' : 'Use at least eight characters.');
    }
    if (mode === 'signup' && (!name.trim() || !school.trim() || !city.trim())) return setMessage('Enter your name, city and school.');
    if (mode === 'reset' && !/^\d{6,10}$/.test(code)) return setMessage('Enter the recovery code from your email.');
    setBusy(true);
    setMessage('');
    try {
      if (mode === 'recover') {
        const { error } = await supabase.auth.resetPasswordForEmail(address);
        if (error) throw error;
        setMode('reset');
        setMessage('If the address has an account, a recovery code will be sent.');
      } else if (mode === 'reset') {
        const verified = await supabase.auth.verifyOtp({ email: address, token: code, type: 'recovery' });
        if (verified.error) throw verified.error;
        try {
          const updated = await supabase.auth.updateUser({ password });
          if (updated.error) throw updated.error;
        } finally {
          await supabase.auth.signOut({ scope: 'local' });
        }
        change('login');
        setMessage('Password updated. Sign in with your new password.');
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: address, password,
          options: { data: { display_name: name.trim(), requested_role: role, requested_school: school.trim(), requested_city: city.trim() } },
        });
        if (error) throw error;
        if (data.session) router.replace('/school');
        else setMessage('Check your inbox for a confirmation email. Your school must approve access.');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: address, password });
        if (error) throw error;
        router.replace('/school');
      }
    } catch {
      setMessage('The request could not be completed. Check your details and connection.');
    } finally {
      setPassword('');
      setBusy(false);
    }
  }

  const label = { login: 'Sign in', signup: 'Create account', recover: 'Send recovery code', reset: 'Update password' }[mode];
  return <SafeAreaView style={ui.safe}><ScrollView contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled">
    <View style={[ui.card, { backgroundColor: '#101828', padding: 24 }]}>
      <MaterialCommunityIcons name="bus-school" color="#BFDBFE" size={42} />
      <Text accessibilityRole="header" style={[ui.heading, { color: '#FFFFFF' }]}>Arrivo</Text>
      <Text style={[ui.body, { color: '#DBEAFE' }]}>Know when. Know where.</Text>
    </View>
    {checking ? <ActivityIndicator accessibilityLabel="Restoring access" /> : <View style={ui.card}>
      <Text style={ui.title}>{label}</Text>
      {!supabase ? <Text style={ui.body}>School accounts require a configured Supabase project. Demo access is available offline.</Text> : null}
      {mode === 'signup' ? <>
        <TextInput accessibilityLabel="Name" placeholder="Name" value={name} onChangeText={setName} maxLength={60} style={ui.input} />
        <TextInput accessibilityLabel="City" placeholder="City" value={city} onChangeText={setCity} maxLength={60} style={ui.input} />
        <TextInput accessibilityLabel="School" placeholder="School" value={school} onChangeText={setSchool} maxLength={80} style={ui.input} />
        <Text style={ui.body}>Requested account type</Text>
        {accountTypes.map(item => <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: role === item }}
          onPress={() => setRole(item)} style={[ui.choice, role === item && ui.selected]}><Text style={ui.body}>{item}</Text></Pressable>)}
        <Text style={ui.body}>Contact your school to provision access. Signup saves your profile details and requested role.</Text>
      </> : null}
      <TextInput accessibilityLabel="Email address" placeholder="Email address" value={email} onChangeText={setEmail}
        autoCapitalize="none" autoComplete="email" keyboardType="email-address" style={ui.input} />
      {mode === 'reset' ? <TextInput accessibilityLabel="Recovery code" placeholder="Recovery code" keyboardType="number-pad"
        value={code} onChangeText={setCode} style={ui.input} /> : null}
      {mode !== 'recover' ? <>
        <TextInput accessibilityLabel="Password" placeholder="Password" secureTextEntry={!visible}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChangeText={setPassword} style={ui.input} />
        <Pressable accessibilityRole="button" onPress={() => setVisible(!visible)} style={ui.choice}>
          <Text style={ui.link}>{visible ? 'Hide password' : 'Show password'}</Text>
        </Pressable>
      </> : null}
      {message ? <Text accessibilityLiveRegion="polite" style={ui.body}>{message}</Text> : null}
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: !supabase || busy }} disabled={!supabase || busy}
        style={[ui.button, (!supabase || busy) && { opacity: 0.55 }]} onPress={submit}>
        <Text style={ui.action}>{busy ? 'Please wait…' : label}</Text>
      </Pressable>
      {!busy && (mode === 'login' ? <>
        <Pressable accessibilityRole="button" onPress={() => change('signup')} style={ui.choice}><Text style={ui.link}>Create account</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={() => change('recover')} style={ui.choice}><Text style={ui.link}>Forgot password?</Text></Pressable>
      </> : <Pressable accessibilityRole="button" onPress={() => change('login')} style={ui.choice}><Text style={ui.link}>Back to sign in</Text></Pressable>)}
    </View>}
    {!busy && !checking ? <Pressable accessibilityRole="button" onPress={() => router.push('/profile')} style={ui.button}>
      <Feather name="compass" size={20} color="#FFFFFF" /><Text style={ui.action}>Explore offline demo</Text>
    </Pressable> : null}
    <Text style={ui.body}>Privacy and terms: use fictional data in the demo. School accounts require approved assignments. Share location only with consent during an active trip.</Text>
  </ScrollView></SafeAreaView>;
}
