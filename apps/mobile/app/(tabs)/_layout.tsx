import { Redirect, Tabs } from 'expo-router';
import { useSession } from '../../src/session';

export default function TabLayout() {
  const { session } = useSession();
  if (!session) return <Redirect href="/login" />;
  if (session.user.mustChangePassword) return <Redirect href="/change-password" />;
  return (
    <Tabs screenOptions={{ headerTitle: 'Asset V Roads', headerStyle: { backgroundColor: '#f5f8f7' }, headerTintColor: '#133d35', tabBarActiveTintColor: '#17634f', tabBarStyle: { minHeight: 64, paddingBottom: 8 }, tabBarLabelStyle: { fontSize: 13 }, tabBarIcon: () => null, tabBarIconStyle: { display: 'none' } }}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="roads" options={{ title: 'Roads' }} />
      <Tabs.Screen name="capture" options={{ title: 'Capture' }} />
      <Tabs.Screen name="map" options={{ title: 'Map' }} />
      <Tabs.Screen name="rrams" options={{ title: 'RRAMS' }} />
      <Tabs.Screen name="more" options={{ title: 'More' }} />
    </Tabs>
  );
}
