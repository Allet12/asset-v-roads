import { useRolePreview } from './use-role-preview';
import { setRolePreview } from './preview-policy';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { WebsiteShell } from './website-shell';
import { websiteTheme as t } from './website-theme';

export function Page({ title, description, children, eyebrow,notice = 'Preview - Online workspace; assessment drafts require server saving' }: { title: string; description: string; children?: ReactNode; notice?: string;eyebrow?:string }) {
  const preview=useRolePreview();
  const {width}=useWindowDimensions();const centred=false;
  return <WebsiteShell><ScrollView automaticallyAdjustKeyboardInsets style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    {preview&&<View style={styles.banner}><Text>Read-only role preview: {preview.name}. Data belongs to your actual account; this does not impersonate another user.</Text><Action label="Exit role preview" onPress={()=>setRolePreview(null)}/></View>}
    <View style={{gap:10,alignItems:centred?'center':'flex-start'}}>{eyebrow&&<Text style={styles.eyebrow}>{eyebrow}</Text>}<Text accessibilityRole="header" style={[styles.title,centred&&{textAlign:'center',fontSize:33}]}>{title}</Text>
    {!centred&&<Text style={styles.body}>{description}</Text>}</View>
    
    {children}
  </ScrollView></WebsiteShell>;
}

export function Card({ title, children,compact=false }: { title?: string; children: ReactNode;compact?:boolean }) {
  const {width}=useWindowDimensions(),small=compact&&width<=600;
  return <View style={[styles.card,small&&{padding:11,borderRadius:18,gap:8}]}>{title&&<Text accessibilityRole="header" style={[styles.cardTitle,small&&{fontSize:19}]}>{title}</Text>}{children}</View>;
}

export function Action({ label, onPress, disabled = false, variant='primary', fullWidth=false }: { label: string; onPress: () => void; disabled?: boolean; variant?:'primary'|'secondary';fullWidth?:boolean }) {
  return <Pressable testID={'website-'+variant+'-action'} accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.button,variant==='secondary'&&{backgroundColor:'#fff',borderColor:'#d6e4ed'},fullWidth&&{alignSelf:'stretch'}, { opacity: disabled ? 0.45 : pressed ? 0.75 : 1 }]}><Text style={[styles.buttonText,variant==='secondary'&&{color:'#254461'}]}>{label}</Text></Pressable>;
}

export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: t.background },
  content: { padding: 16, gap: 12, maxWidth: 1850, width: '100%', alignSelf: 'center', paddingBottom: 36 },
  banner: { padding: 10, borderRadius: 8, backgroundColor: '#eef9fa', borderWidth: 1, borderColor: '#d7eef0' },
  bannerText: { color: '#118d92', fontSize: 12, fontWeight: '600' },
  eyebrow: { color: '#058d9d', fontSize: 10, fontWeight: '800', letterSpacing: 1, marginTop: 8 },
  title: { color: '#10383e', fontSize: 30, fontWeight: '800', letterSpacing: -0.75 },
  body: { color: '#596f79', fontSize: 14, lineHeight: 23 },
  card: { borderRadius: 12, padding: 19, gap: 12, backgroundColor: t.white, borderWidth: 1, borderColor: t.line },
  cardTitle: { fontSize: 17, fontWeight: '800', color: '#10383e' },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#c3d9df', borderRadius: 11, padding: 13, minHeight: 48, fontSize: 16, color: '#163844' },
  link: { color: '#058d9d', fontWeight: '700', fontSize: 14, paddingVertical: 10 },
  button: { backgroundColor: '#0694a7', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 8, minHeight: 44, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#038caa', alignSelf:'flex-start', minWidth:100 },
  buttonText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  error: { color: '#a02b24', fontSize: 16, lineHeight: 24 },
});
