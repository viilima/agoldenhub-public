import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import NameBar from '../src/NameBar.svelte';
import { platformName } from '../src/name-bar.js';

describe('platformName', () => {
	test.each([
		['Mozilla/5.0 (Linux; Android 14) AppleWebKit Chrome/120 Mobile', 'Android'],
		[
			'Mozilla/5.0 (Windows NT 10.0; Win64; x64) aGoldenNoise/1.6 Chrome Electron/45.4.1',
			'Windows'
		],
		['Mozilla/5.0 (X11; Linux x86_64) aGoldenNoise/1.6 Chrome Electron/45.4.1', 'Linux'],
		['Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0', 'Web']
	])('%s → %s', (userAgent, name) => {
		expect(platformName(userAgent)).toBe(name);
	});
});

describe('NameBar', () => {
	test('shows the name, the version and the system', () => {
		const { container } = render(NameBar, {
			props: { name: 'Noise', icon: 'data:,', version: '1.6' }
		});
		expect(container).toHaveTextContent('aGoldenNoise');
		expect(container).toHaveTextContent('v1.6');
		expect(container).toHaveTextContent('Web');
	});

	test('no version: no pill; no button: nothing on the right', () => {
		const { container } = render(NameBar, { props: { name: 'Noise', icon: 'data:,' } });
		expect(container.querySelector('.version')).toBeNull();
		expect(screen.queryByRole('button')).toBeNull();
	});

	test('the button says its words and runs its action', async () => {
		const onclick = vi.fn();
		render(NameBar, {
			props: { name: 'Noise', icon: 'data:,', button: { label: 'Check for updates', onclick } }
		});
		await userEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
		expect(onclick).toHaveBeenCalledOnce();
	});

	test('a disabled, faded button', () => {
		render(NameBar, {
			props: {
				name: 'Noise',
				icon: 'data:,',
				button: { label: 'Checking…', onclick: vi.fn(), disabled: true, faded: true }
			}
		});
		const button = screen.getByRole('button', { name: 'Checking…' });
		expect(button).toBeDisabled();
		expect(button).toHaveStyle({ opacity: '0' });
	});
});
