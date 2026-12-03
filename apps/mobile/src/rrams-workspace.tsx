import { useRolePreview } from './use-role-preview';
import { setRolePreview } from './preview-policy';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Button, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { WebView } from 'react-native-webview';
import { rramsConfig } from './config';
import { parseRramsMessage, rramsInjectedScript, rramsNavigation } from './rrams-bridge';
import { printEmbeddedHtml, shareEmbeddedFile } from './device-actions';

const navigation = rramsNavigation(rramsConfig.url, rramsConfig.authOrigins);
export default function RramsWorkspace() {
  // WebView 14 defaults its extra props to undefined; use an empty extension so props remain inhabitable.
  const preview=useRolePreview();
  const browser = useRef<WebView<{}>>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const exporting = useRef(false);
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!canGoBack) return false;
      browser.current?.goBack(); return true;
    });
    return () => subscription.remove();
  }, [canGoBack]));
  if(preview)return <View style={{padding:24}}><Text>The independent RRAMS workspace is unavailable during the native read-only role preview.</Text><Button title="Exit preview" onPress={()=>setRolePreview(null)}/></View>;
  return <View style={{ flex: 1, backgroundColor: '#f5f8fc' }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', padding: 8 }}>
      <Button title="Back" disabled={!canGoBack} onPress={() => browser.current?.goBack()} />
      <Text accessibilityRole="header">RiskGrid RRAMS</Text>
      <Button title="Reload" onPress={() => { setError(''); browser.current?.reload(); }} />
    </View>
    {loading && <ActivityIndicator accessibilityLabel="Loading RRAMS" />}
    {!!error && <Text accessibilityRole="alert" style={{ padding: 12, color: '#8b2626' }}>{error}</Text>}
    <WebView<{}> ref={browser} source={{ uri: navigation.url }} style={{ flex: 1 }}
      incognito sharedCookiesEnabled={false} thirdPartyCookiesEnabled={false}
      javaScriptEnabled domStorageEnabled geolocationEnabled
      originWhitelist={['*']} setSupportMultipleWindows={false}
      allowFileAccess={false} mixedContentMode="never"
      injectedJavaScriptBeforeContentLoaded={rramsInjectedScript(navigation.origin)}
      injectedJavaScript={rramsInjectedScript(navigation.origin)}
      onShouldStartLoadWithRequest={(request: { isTopFrame?: boolean; url: string }) => {
        if (request.isTopFrame === false && request.url.startsWith('https://')) return true;
        const allowed = navigation.allowed(request.url);
        if (!allowed) setError('This link is outside the configured RRAMS workspace and sign-in services.');
        return allowed;
      }}
      onNavigationStateChange={(state: { canGoBack: boolean }) => setCanGoBack(state.canGoBack)}
      onLoadStart={() => setLoading(true)} onLoadEnd={() => setLoading(false)}
      onError={() => { setLoading(false); setError('Could not load RRAMS. Check your connection, then tap Reload.'); }}
      onHttpError={(event: { nativeEvent: { statusCode: number } }) => { if (event.nativeEvent.statusCode >= 500) setError('RRAMS is temporarily unavailable. Try Reload shortly.'); }}
      onMessage={async (event: { nativeEvent: { data: string; url: string } }) => {
        let ownsExport = false;
        try {
          const message = parseRramsMessage(event.nativeEvent.data, event.nativeEvent.url, navigation.origin);
          if (!message) return;
          if (message.kind === 'error') { setError(message.message); return; }
          if (exporting.current) { setError('Finish the current share or print operation first.'); return; }
          exporting.current = true; ownsExport = true; setError('');
          if (message.kind === 'download') await shareEmbeddedFile(message.base64, message.name, message.mime);
          else await printEmbeddedHtml(message.html);
        } catch (failure) { setError(failure instanceof Error ? failure.message : 'The export could not be opened.'); }
        finally { if (ownsExport) exporting.current = false; }
      }} />
  </View>;
}
