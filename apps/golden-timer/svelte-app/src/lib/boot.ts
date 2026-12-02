// First paint, before any component shows (imported first by src/routes/+layout.svelte): the saved theme goes on
// <html> so nobody sees the wrong one (@agoldenhub/page).
import { paintSavedTheme } from '@agoldenhub/page';
import { veilFirstOpen } from '@agoldenhub/page-parts';

paintSavedTheme();
// the app's screen stays hidden until the start setup is up (the first time; Settings → Start setup opens it)
veilFirstOpen();
