import { StyleSheet } from 'react-native';

export const ui = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F6F9' },
  content: { padding: 22, paddingBottom: 36, gap: 14, width: '100%', maxWidth: 620, alignSelf: 'center' },
  heading: { color: '#101828', fontSize: 34, fontWeight: '800', letterSpacing: -1 },
  title: { color: '#101828', fontSize: 17, fontWeight: '800' },
  body: { color: '#475467', lineHeight: 21 },
  error: { color: '#991B1B', fontWeight: '700' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16, gap: 8 },
  input: { color: '#101828', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, padding: 12, minHeight: 48 },
  button: { backgroundColor: '#2563EB', padding: 13, minHeight: 48, borderRadius: 12, alignItems: 'center' },
  action: { color: '#FFFFFF', fontWeight: '700' },
  link: { color: '#1D4ED8', fontWeight: '700', paddingVertical: 12 },
  choice: { minHeight: 46, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 10 },
  selected: { backgroundColor: '#DBEAFE' },
});
