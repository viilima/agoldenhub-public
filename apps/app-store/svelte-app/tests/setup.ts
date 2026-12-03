// toBeInTheDocument(), toBeDisabled()… on expect
import '@testing-library/jest-dom/vitest';
// showModal() and close(), which jsdom lacks (the Modal under Dialog and UpdateLog)
import '@agoldenhub/svelte-components/testing/jsdom-dialog';

// jsdom has no matchMedia: every query answers false and never changes (tests/state/theme.test.ts stubs one that does)
if (typeof (window.matchMedia as unknown) !== 'function')
	Object.defineProperty(window, 'matchMedia', {
		configurable: true,
		value: (media: string) =>
			Object.assign(new EventTarget(), {
				media,
				matches: false,
				onchange: null,
				addListener() {},
				removeListener() {}
			})
	});
