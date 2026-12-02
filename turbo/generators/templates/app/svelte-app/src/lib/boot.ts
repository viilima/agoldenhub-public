// First paint, before any component shows (imported first by src/routes/+layout.svelte): <html lang> says the language
// on screen (@agoldenhub/i18n), and the saved theme goes on <html> so nobody sees the wrong one (@agoldenhub/page).
import { paintLanguage } from '@agoldenhub/i18n';
import { paintSavedTheme } from '@agoldenhub/page';

paintLanguage();
paintSavedTheme();
