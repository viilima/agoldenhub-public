// First paint, before any component shows (imported first by src/routes/+layout.svelte): the saved theme goes on
// <html>, and the app's screen waits for the start setup (only the first time and once after an update), both from
// @agoldenhub/page. The key is the one @agoldenhub/page-parts' start setup keeps
// "done" in, written out so nothing else loads first.
import { paintSavedTheme, paintSetupWait } from '@agoldenhub/page';

paintSavedTheme();
paintSetupWait('ag-setup-done');
