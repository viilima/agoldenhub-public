import { render } from '@testing-library/svelte';
import { expect, test } from 'vitest';
import VersionFooter from '#lib/components/updates/VersionFooter.svelte';
import { hostInfo } from '#lib/state/index.js';

test.each([
	[{ version: '1.6.0', platform: 'windows' }, 'v1.6'],
	[{ version: '1.6.2', platform: 'linux' }, 'v1.6.2'],
	[{ version: '1.6.0', platform: 'android' }, 'v1.6 · pull down to check for updates'],
	[{}, 'Preview']
])('%o → "%s"', (info, words) => {
	hostInfo.receive(info);
	const { container } = render(VersionFooter);
	expect(container.querySelector('footer')).toHaveTextContent(words);
});
