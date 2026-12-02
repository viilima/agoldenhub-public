import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { tick } from 'svelte';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import RollingBar from '../src/RollingBar.svelte';

const items = [
	{ icon: '⏱', title: 'Timer', line: 'Timers' },
	{ icon: '🔎', title: 'Finder', line: 'Finds' }
];
const show = (onclose = vi.fn(), onaction = vi.fn()) =>
	render(RollingBar, {
		props: {
			items,
			label: 'More apps',
			actionText: 'Get the hub',
			onaction,
			closeText: 'Hide the bar',
			onclose,
			every: 1000
		}
	});

beforeEach(() => {
	vi.useFakeTimers();
	vi.spyOn(Math, 'random').mockReturnValue(0);
	vi.stubGlobal('matchMedia', () => ({ matches: true }));
});
afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

test('a labelled bar with one item, its action and a close button', async () => {
	vi.useRealTimers();
	const onaction = vi.fn();
	show(vi.fn(), onaction);
	expect(screen.getByRole('complementary', { name: 'More apps' })).toBeInTheDocument();
	expect(screen.getByText('Timer')).toBeInTheDocument();
	await userEvent.click(screen.getByRole('button', { name: 'Get the hub' }));
	expect(onaction).toHaveBeenCalledOnce();
});

test('the next item comes after the given time, and it goes round', async () => {
	show();
	await vi.advanceTimersByTimeAsync(1010);
	await tick();
	expect(screen.getByText('Finder')).toBeInTheDocument();
	await vi.advanceTimersByTimeAsync(1010);
	await tick();
	expect(screen.getByText('Timer')).toBeInTheDocument();
});

test('close calls onclose', async () => {
	vi.useRealTimers();
	const onclose = vi.fn();
	show(onclose);
	await userEvent.click(screen.getByRole('button', { name: 'Hide the bar' }));
	expect(onclose).toHaveBeenCalledOnce();
});
