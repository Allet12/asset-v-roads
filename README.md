# Asset V Roads

React Native / Expo mobile application for authorised road fieldwork, with an embedded RiskGrid RRAMS workspace.

- apps/mobile: application, source, tests, build configuration and feature/release status.
- backend-updates: the prepared matching changes for the existing Asset V Roads backend; not a standalone backend or automatically deployed service.
- docs/design/icon-concept.png: generated icon proposal, not yet configured as the production app icon.
- src/public/index.html: the initial root web scaffold, separate from the mobile application.

## Run the mobile application

```powershell
cd apps/mobile
npm.cmd install
npm.cmd run typecheck
npm.cmd test
npx.cmd expo start --lan --clear
```

See apps/mobile/README.md, FEATURE-PARITY.md and RELEASE-STATUS.md for the implementation, limitations and outstanding acceptance. Public client connection values are intentionally client-visible. Never commit service-role credentials, private environment files, signing keys or production data.

No production deployment is configured in this repository. The backend updates must be reviewed and tested with their matching database migration in isolated staging before deployment.
