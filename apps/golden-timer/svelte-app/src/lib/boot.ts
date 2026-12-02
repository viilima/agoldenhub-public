// First paint, before any component shows (imported first by src/routes/+layout.svelte): the saved theme goes on
// <html> so nobody sees the wrong one (@agoldenhub/page).
import { paintSavedTheme } from '@agoldenhub/page';

paintSavedTheme();
