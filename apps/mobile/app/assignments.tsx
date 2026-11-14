import { useCallback, useRef, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { Action, Card, Page, styles } from '../src/components';
import { api, useSession } from '../src/session';
import { ApiError, errorMessage } from '../src/api';
import { assignmentStatuses, assignmentTransitions, canReadAssignments, type Assignment, type AssignmentStatus } from '../src/assignments';
import { useRemote } from '../src/use-remote';

export default function Assignments() {
  const { session, expire } = useSession();
  const [offset, setOffset] = useState(0);
  const [status, setStatus] = useState<AssignmentStatus | ''>('');
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [notice, setNotice] = useState('');
  const token = session?.sessionToken || '';
  const allowed = canReadAssignments(session?.user.role || '');
  const load = useCallback((signal: AbortSignal) => api.assignments(token, offset, status, signal), [token, offset, status]);
  const remote = useRemote('assignments:' + offset + ':' + status, allowed ? token : '', load);
  async function update(item: Assignment, next: AssignmentStatus) {
    if (locked.current || !session) return;
    locked.current = true; setBusy(true); setNotice('');
    try {
      await api.updateAssignment(token, item.id, next);
      setNotice('Assignment updated to ' + next + '. This is a scheduling status, not engineering approval.');
      remote.retry();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) expire(token);
      setNotice(errorMessage(error) + ' Refresh to confirm the current server status before retrying.');
      remote.retry();
    } finally { locked.current = false; setBusy(false); }
  }
  return <Page title="My assignments" description="Road fieldwork assigned to your account." notice="Live scheduling records · Internet required">
    <Link href="/(tabs)/more" style={styles.link}>Back to workspace</Link>
    {!allowed ? <Card title="Access"><Text>Your role does not have access to field assignments.</Text></Card> : <>
      <Card title="Status filter"><View style={{ gap: 8 }}>{(['', ...assignmentStatuses] as const).map(value => <Action key={value} disabled={busy || value === status} label={value || 'All statuses'} onPress={() => { setStatus(value); setOffset(0); }} />)}</View></Card>
      {!!notice && <Text accessibilityRole="alert" style={styles.body}>{notice}</Text>}
      {remote.loading && <Text>Loading assignments…</Text>}
      {!!remote.error && <Text accessibilityRole="alert" style={styles.error}>{remote.error}</Text>}
      <Action label="Refresh assignments" disabled={busy} onPress={remote.retry} />
      {remote.data && <>
        <Text>{remote.data.total} assignments · Showing {remote.data.items.length ? offset + 1 : 0}–{offset + remote.data.items.length}</Text>
        {!remote.data.items.length && <Text>No assignments match this filter.</Text>}
        {remote.data.items.map(item => <Card key={item.id} title={item.roadTag || 'Assigned road'}>
          <Text style={styles.body}>{item.roadName || 'Road name unavailable'}</Text>
          <Text>Status: {item.status}</Text><Text>Due: {item.due_at || 'No due date'}</Text>
          {!!item.notes && <Text style={styles.body}>{item.notes}</Text>}
          <Link href={{ pathname: '/road/[id]', params: { id: item.asset_id } }} style={styles.link}>Open road details</Link>
          {assignmentTransitions(session!.user.role, session!.user.id, item).map(next => <Action key={next} label={'Set ' + next} disabled={busy} onPress={() => Alert.alert('Update assignment?', 'Set this scheduling record to ' + next + '? Submission requires a photo-evidenced TMH 9 draft and does not approve an assessment.', [{ text: 'Keep current status', style: 'cancel' }, { text: 'Confirm', onPress: () => { void update(item, next); } }])} />)}
        </Card>)}
        <Action label="Previous page" disabled={busy || offset === 0} onPress={() => setOffset(value => Math.max(0, value - 25))} />
        <Action label="Next page" disabled={busy || offset + 25 >= remote.data.total} onPress={() => setOffset(value => value + 25)} />
      </>}
    </>}
  </Page>;
}
