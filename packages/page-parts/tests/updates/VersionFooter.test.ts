import { render } from '@testing-library/svelte';
import { expect, test } from 'vitest';
import VersionFooter from '../../src/updates/VersionFooter.svelte';
import { fakeHost } from './host.js';

test.each([
	[{ version: '1.6.0', hasHost: true }, 'v1.6'],
	[{ version: '1.6.2', hasHost: true }, 'v1.6.2'],
	[{ version: '1.6.0', hasHost: true, android: true }, 'v1.6 · pull down to check for updates'],
	[{ version: '', hasHost: false }, 'Preview']
])('%o → "%s"', (props, words) => {
	const { container } = render(VersionFooter, { updater: fakeHost().updater, ...props });
	expect(container.querySelector('footer')).toHaveTextContent(words);
});
