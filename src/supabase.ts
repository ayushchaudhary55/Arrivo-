import 'react-native-url-polyfill/auto';

import * as SecureStore from 'expo-secure-store';
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const schoolConfiguration = { url, publishableKey };

export const supabase = makeSchoolClient();

function makeSchoolClient() {
  if (!url || !publishableKey?.startsWith('sb_publishable_')) return null;
  try {
    if (new URL(url).protocol !== 'https:') return null;
    return createClient(url, publishableKey, {
      auth: { persistSession: true, detectSessionInUrl: false, storage: { getItem: SecureStore.getItemAsync, setItem: SecureStore.setItemAsync, removeItem: SecureStore.deleteItemAsync } },
    });
  } catch {
    return null;
  }
}
