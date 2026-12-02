// SvelteKit's client hooks: every error the page doesn't show itself goes to the host's log (src/lib/report.ts).
// Errors while a tab renders are caught nearer, by the boundaries in Hub.svelte; docs/errors-and-csp.md has the whole path.
import type { ClientInit, HandleClientError } from '@sveltejs/kit/hooks';
import { on } from 'svelte/events';
import { report } from '#lib/report.js';

/** Once, before the first render: what no boundary sees (event handlers, timers, failed host calls nobody awaited). */
export const init: ClientInit = () => {
	on(window, 'error', (event) => {
		report('error', event.error ?? event.message);
	});
	on(window, 'unhandledrejection', (event) => {
		report('promise', event.reason);
	});
};

/** An error while SvelteKit starts or renders the page (src/routes/+error.svelte then shows instead of it). */
export const handleError: HandleClientError = ({ kind, error }) => {
	if (kind === 'unknown') report('render', error);
};
