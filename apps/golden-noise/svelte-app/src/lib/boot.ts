// First paint, before any component shows (imported first by src/routes/+layout.svelte): the saved theme goes on
// <html> so nobody sees the wrong one, and the first time (or after an update) the screen waits for the start setup
// (@agoldenhub/page). The key is the released app's, components/setup/walkthrough.ts's SETUP_DONE_KEY.
import { paintSavedTheme, paintSetupWait } from '@agoldenhub/page';

paintSavedTheme();
paintSetupWait('ag-setup-done');
