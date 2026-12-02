// the page-wide styles src/routes/+layout.svelte loads
import '@agoldenhub/svelte-components/theme.css';
import '#lib/styles/base.css';
import '#lib/styles/hub.css';

// Vitest's test page fixes <html> and <body> to the window's height and hides the rest, which cuts a long list off.
// Let them grow with the content, so a screenshot of <body> shows the whole screen.
const style = document.createElement('style');
style.textContent =
	'html, body { height: auto !important; min-height: 0 !important; overflow: visible !important; }';
document.head.append(style);
