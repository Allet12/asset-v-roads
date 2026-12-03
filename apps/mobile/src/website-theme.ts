// Colours and dimensions from the existing website's official-screen-rebuild.css
// and auth-gate.css. Keep platform rendering separate from these shared tokens.
export const websiteTheme = {
  // Final white/turquoise overrides in official-screen-rebuild.css, not its
  // superseded navy theme at the top of that file.
  navy: '#096e75', navyLight: '#087e84', ink: '#10383e',
  teal: '#00b9b5', cyan: '#00d4cb', background: '#ffffff',
  line: '#dce8e9', muted: '#596f79', white: '#ffffff',
  authBackground: '#e9f4f6', authInk: '#102f3e', authMuted: '#607985',
  sidebarWidth: 235,
} as const;
