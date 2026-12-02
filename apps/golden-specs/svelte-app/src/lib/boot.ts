// First paint, before any component shows (imported first by src/routes/+layout.svelte): the saved theme goes on
// <html> so nobody sees the wrong one (@agoldenhub/page), and the first time the screen stays veiled until the start
// setup is up (@agoldenhub/page-parts; its "done" key is `ag-setup-done`, the released app's).
import { paintSavedTheme } from '@agoldenhub/page';
import { veilFirstOpen } from '@agoldenhub/page-parts';

paintSavedTheme();
veilFirstOpen();
