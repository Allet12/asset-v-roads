import { Text } from 'react-native';
import { Card, Page } from './components';
import { WorkspaceBack } from './workspace-ui';
export default function NetworkMap(){return <Page title="Road network" description="Interactive geographic workspace" notice="Use the Android or iPhone app"><WorkspaceBack/><Card title="Native network map"><Text>The native map shows server-scoped clusters and viewport centreline queries. The existing website provides the full browser GIS workspace.</Text></Card></Page>;}
