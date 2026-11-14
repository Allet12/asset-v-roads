import { useCallback, useState } from 'react';
import { Link } from 'expo-router';
import { ActivityIndicator, Text, TextInput } from 'react-native';
import { Action, Card, Page, styles } from '../../src/components';
import { errorMessage, PAGE_SIZE, validateSearch } from '../../src/api';
import { api, useSession } from '../../src/session';
import { useRemote } from '../../src/use-remote';

export default function Roads() {
  const { session, selectRoad } = useSession();
  const token = session?.sessionToken || '';
  const [input, setInput] = useState('');
  const [filter, setFilter] = useState({ query: '', offset: 0 });
  const [profile,setProfile]=useState('');const [municipality,setMunicipality]=useState('');const [ward,setWard]=useState('');const [surface,setSurface]=useState('');
  const [activeFilters,setActiveFilters]=useState({profile:'',municipality:'',ward:'',surface:''});
  const [validation, setValidation] = useState('');
  const load = useCallback((signal: AbortSignal) => api.roads(token, filter.query, filter.offset, signal, activeFilters), [token, filter, activeFilters]);
  const { data, error, loading, retry } = useRemote(JSON.stringify([token, filter, activeFilters]), token, load);
  function search() {
    try {
      const query = validateSearch(input);
      setValidation('');
      setActiveFilters({profile,municipality:municipality.trim(),ward:ward.trim(),surface});
      if (query === filter.query && filter.offset === 0) retry();
      else setFilter({ query, offset: 0 });
    } catch (cause) { setValidation(errorMessage(cause)); }
  }
  return <Page title="Roads & structures" description="Search the authorised register by road ID or name." notice="Live register · Role-based register access">
    <TextInput accessibilityLabel="Search roads by ID or name" placeholder="Search road ID or name" placeholderTextColor="#667d74" value={input} onChangeText={setInput} style={styles.input} autoCorrect={false} maxLength={80} returnKeyType="search" onSubmitEditing={search} />
<Link href="/scan" style={styles.link}>Scan QR or barcode</Link><Link href="/register-asset" style={styles.link}>Register a road or structure</Link>
    <TextInput accessibilityLabel="Municipality filter" placeholder="Municipality (optional)" value={municipality} onChangeText={setMunicipality} style={styles.input} maxLength={80}/><TextInput accessibilityLabel="Ward filter" placeholder="Ward (optional)" value={ward} onChangeText={setWard} style={styles.input} maxLength={80}/>
    {['','road-linear','civil-structure'].map(value=><Action key={'profile'+value} label={(profile===value?'Selected: ':'')+(value||'Roads and structures')} onPress={()=>setProfile(value)}/>)}{['','Paved','Gravel'].map(value=><Action key={'surface'+value} label={(surface===value?'Selected: ':'')+(value||'All surfaces')} onPress={()=>setSurface(value)}/>)}
    <Action label="Search register" onPress={search} />
    {!!validation && <Text accessibilityRole="alert" style={styles.error}>{validation}</Text>}
    {loading && <ActivityIndicator accessibilityLabel="Loading roads" />}
    {!!error && <Card title="Could not load the register"><Text accessibilityRole="alert" style={styles.error}>{error}</Text><Action label="Try again" onPress={retry} /></Card>}
    {data && <>
      <Text accessibilityLiveRegion="polite" style={styles.body}>{data.total === 0 ? 'No matching records' : `${data.offset + 1}–${data.offset + data.items.length} of ${data.total} records`}</Text>
      {data.items.map(road => <Card key={road.id} title={road.name}>
        <Text style={styles.body}>{road.asset_tag}</Text>
        <Text style={styles.body}>{road.capture_profile === 'road-linear' ? 'Road' : 'Structure'} · {road.verification_status}</Text>
        <Link href={{ pathname: '/road/[id]', params: { id: road.id } }} onPress={() => selectRoad(road)} style={styles.link} accessibilityLabel={`View Asset360 for ${road.asset_tag}`}>Open Asset360 →</Link>
      </Card>)}
      {data.items.length === 0 && <Text style={styles.body}>{data.total > 0 ? 'This page is empty. Return to the previous page or search again.' : 'Try another road ID or name, or clear the search and search again.'}</Text>}
      <Action label="Previous page" disabled={filter.offset === 0} onPress={() => setFilter({ ...filter, offset: Math.max(0, filter.offset - PAGE_SIZE) })} />
      <Action label="Next page" disabled={filter.offset + PAGE_SIZE >= data.total} onPress={() => setFilter({ ...filter, offset: filter.offset + PAGE_SIZE })} />
    </>}
  </Page>;
}
