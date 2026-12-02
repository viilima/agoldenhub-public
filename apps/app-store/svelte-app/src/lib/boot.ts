// First paint, before any component shows (imported first by src/routes/+layout.svelte): the saved theme goes on
// <html> (@agoldenhub/page), and the app's screen waits for the start setup.
import { paintSavedTheme } from '@agoldenhub/page';
import { veilFirstOpen } from '@agoldenhub/page-parts';

paintSavedTheme();
// the app's screen stays hidden until the start setup is up (only the first time and once after an update)
veilFirstOpen();
