import { render, screen } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import SettingRow from '../src/SettingRow.svelte';
import { html } from './snippets.js';

describe('SettingRow', () => {
	test('title, hint under it, then the control', () => {
		const { container } = render(SettingRow, {
			props: {
				title: 'Text size',
				hint: 'Ctrl + wheel too',
				children: html('<button type="button">A+</button>')
			}
		});
		const row = container.firstElementChild;
		expect(row).toHaveClass('ag-row');
		expect(row?.querySelector('.ag-t')).toHaveTextContent('Text sizeCtrl + wheel too');
		expect(row?.querySelector('small')).toHaveTextContent('Ctrl + wheel too');
		expect(row?.lastElementChild).toBe(screen.getByRole('button', { name: 'A+' }));
	});

	test('no hint: no <small>', () => {
		const { container } = render(SettingRow, { props: { title: 'Theme' } });
		expect(container.querySelector('small')).toBeNull();
		expect(container.querySelector('.ag-t')).toHaveTextContent('Theme');
	});

	test('line: the bold Settings row look', () => {
		const { container } = render(SettingRow, {
			props: { title: 'Start with Windows', hint: 'Opens at sign-in', line: true }
		});
		const row = container.firstElementChild;
		expect(row).toHaveClass('sw');
		expect(row).not.toHaveClass('ag-row');
		expect(row?.querySelector('b')).toHaveTextContent('Start with Windows');
		expect(row?.querySelector('small')).toHaveTextContent('Opens at sign-in');
	});

	test('line rows keep an (empty) hint line so all rows line up', () => {
		const { container } = render(SettingRow, { props: { title: 'Menu', line: true } });
		expect(container.querySelector('small')?.textContent).toBe('');
	});

	test('line rows put the control after the title block too', () => {
		const { container } = render(SettingRow, {
			props: {
				title: 'Start with Windows',
				line: true,
				children: html('<input type="checkbox" aria-label="Start with Windows" />')
			}
		});
		const row = container.firstElementChild;
		expect(row?.firstElementChild).toHaveClass('t');
		expect(row?.lastElementChild).toBe(
			screen.getByRole('checkbox', { name: 'Start with Windows' })
		);
	});

	test('a row without a control is just its title', () => {
		const { container } = render(SettingRow, { props: { title: 'Version', hint: '1.2' } });
		expect(container.firstElementChild?.children).toHaveLength(1);
	});

	test('follows a new title and hint from the caller', async () => {
		const { container, rerender } = render(SettingRow, { props: { title: 'Theme' } });
		await rerender({ title: 'Colours', hint: 'Dark, Light or AMOLED' });
		expect(container.querySelector('.ag-t')).toHaveTextContent('ColoursDark, Light or AMOLED');
	});
});
