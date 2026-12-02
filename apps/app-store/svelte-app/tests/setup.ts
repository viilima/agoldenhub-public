// toBeInTheDocument(), toBeDisabled()… on expect
import '@testing-library/jest-dom/vitest';

// jsdom has no matchMedia: every query answers false and never changes (packages/page/tests/theme.test.ts stubs one that does)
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
