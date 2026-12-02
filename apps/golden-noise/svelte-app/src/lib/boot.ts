// First paint, before any component shows (imported first by src/routes/+layout.svelte): <html lang> says the
// language on screen (@agoldenhub/i18n); the saved theme goes on
// <html> so nobody sees the wrong one, and the first time (or after an update) the screen waits for the start setup
// (@agoldenhub/page). The key is the released app's, components/setup/walkthrough.ts's SETUP_DONE_KEY.
import { paintLanguage } from '@agoldenhub/i18n';
import { paintSavedTheme, paintSetupWait } from '@agoldenhub/page';

paintLanguage();
paintSavedTheme();
paintSetupWait('ag-setup-done');
