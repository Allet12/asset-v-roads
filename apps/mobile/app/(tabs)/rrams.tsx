import RramsWorkspace from '../../src/rrams-workspace';
import { useSession } from '../../src/session';
export default function RramsScreen() {
  const { session } = useSession();
  return session ? <RramsWorkspace key={session.sessionToken} /> : null;
}
