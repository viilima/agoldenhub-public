// First paint, before any component shows (imported first by src/routes/+layout.svelte).
// The saved theme goes on <html> so nobody sees the wrong one. The picker, and saving a new choice, are
// src/lib/state/theme.svelte.ts. Without a saved choice: Light if the system is light, else Dark.
let theme = '';
try {
	theme = localStorage.getItem('agolden-theme') || '';
} catch {}
if (theme !== 'dark' && theme !== 'light' && theme !== 'amoled')
	theme = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
document.documentElement.setAttribute('data-agtheme', theme);

// The app's screen stays hidden until the start setup is up (only the first time and once after an update);
// src/lib/components/setup does the rest.
try {
	if (localStorage.getItem('ag-setup-done') !== '1')
		document.documentElement.classList.add('agsu-wait');
} catch {}
