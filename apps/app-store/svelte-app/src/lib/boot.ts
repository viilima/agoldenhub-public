// First paint, before any component shows (imported first by src/routes/+layout.svelte): the saved theme goes on
// <html> (@agoldenhub/page), and the first time the app's screen stays hidden until the start setup is up
// (@agoldenhub/page-parts; "done" is kept in `ag-setup-done`, the released apps' key).
import { paintSavedTheme } from '@agoldenhub/page';
import { veilFirstOpen } from '@agoldenhub/page-parts';

paintSavedTheme();
veilFirstOpen();
