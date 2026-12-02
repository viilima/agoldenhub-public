// First paint, before any component shows (imported first by src/routes/+layout.svelte): <html lang> says the
// language on screen (@agoldenhub/i18n); the saved theme goes on
// <html>, and the app's screen waits for the start setup (only the first time and once after an update), both from
// @agoldenhub/page. The key is components/setup/walkthrough.ts's SETUP_DONE_KEY, written out so nothing else loads first.
import { paintLanguage } from '@agoldenhub/i18n';
import { paintSavedTheme, paintSetupWait } from '@agoldenhub/page';

paintLanguage();
paintSavedTheme();
paintSetupWait('ag-setup-done');
