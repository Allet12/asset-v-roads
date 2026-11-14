import { useRolePreview } from './use-role-preview';
import { setRolePreview } from './preview-policy';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

export function Page({ title, description, children, notice = 'Preview Â· Online workspace; assessment drafts require server saving' }: { title: string; description: string; children?: ReactNode; notice?: string }) {
  const preview=useRolePreview();
  return <ScrollView automaticallyAdjustKeyboardInsets style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    {preview&&<View style={styles.banner}><Text>Read-only role preview: {preview.name}. Data belongs to your actual account; this does not impersonate another user.</Text><Action label="Exit role preview" onPress={()=>setRolePreview(null)}/></View>}
    <View style={styles.banner}><Text style={styles.bannerText}>{notice}</Text></View>
    <Text style={styles.eyebrow}>RURAL ROADS ASSET MANAGEMENT</Text>
    <Text accessibilityRole="header" style={styles.title}>{title}</Text>
    <Text style={styles.body}>{description}</Text>
    {children}
  </ScrollView>;
}

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return <View style={styles.card}><Text accessibilityRole="header" style={styles.cardTitle}>{title}</Text>{children}</View>;
}

export function Action({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.button, { opacity: disabled ? 0.45 : pressed ? 0.75 : 1 }]}><Text style={styles.buttonText}>{label}</Text></Pressable>;
}

export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f5f8f7' },
  content: { padding: 20, gap: 16, maxWidth: 760, width: '100%', alignSelf: 'center', paddingBottom: 36 },
  banner: { padding: 12, borderRadius: 8, backgroundColor: '#fff0cf' },
  bannerText: { color: '#604715', fontSize: 13, fontWeight: '600' },
  eyebrow: { color: '#44675d', fontSize: 11, fontWeight: '700', letterSpacing: 1.3, marginTop: 8 },
  title: { color: '#133d35', fontSize: 30, fontWeight: '700' },
  body: { color: '#465e57', fontSize: 16, lineHeight: 25 },
  card: { borderRadius: 16, padding: 20, gap: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: '#dce7e2' },
  cardTitle: { fontSize: 19, fontWeight: '600', color: '#133d35' },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#8ba69b', borderRadius: 10, padding: 14, minHeight: 52, fontSize: 16, color: '#133d35' },
  link: { color: '#17634f', fontWeight: '600', fontSize: 16, paddingVertical: 14 },
  button: { backgroundColor: '#17634f', padding: 15, borderRadius: 10, minHeight: 50, justifyContent: 'center', alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  error: { color: '#a02b24', fontSize: 16, lineHeight: 24 },
});
