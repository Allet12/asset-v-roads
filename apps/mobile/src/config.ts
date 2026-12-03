// Public routing configuration from the existing website's config.js. Never add server keys.
export const apiConfig = {
  baseUrl: process.env.EXPO_PUBLIC_API_BASE_URL || 'https://iypdyncmueaqivodkqau.supabase.co/functions/v1/asset-v-api',
  publicKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_CdVF0paSW5_OnWBWZjFYWw_2KWeXfEF',
};
// Browser keys are public and must have browser referrer restrictions. Never reuse an Android-restricted key automatically.
export const mapsWebConfig={browserKey:process.env.EXPO_PUBLIC_GOOGLE_MAPS_WEB_API_KEY||''};
export const rramsConfig = {
  url: process.env.EXPO_PUBLIC_RRAMS_URL || 'https://rrams.riskgrid.co.za',
  authOrigins: (process.env.EXPO_PUBLIC_RRAMS_AUTH_ORIGINS || 'https://login.microsoftonline.com,https://login.live.com').split(',').map((value: string) => value.trim()).filter(Boolean),
};
