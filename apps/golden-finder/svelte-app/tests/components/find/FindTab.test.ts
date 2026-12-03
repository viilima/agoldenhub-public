import { fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import FindTab from '#lib/components/find/FindTab.svelte';
import { pictures } from '#lib/components/find/picture.js';
import { stop } from '#lib/components/find/search/actions.js';
import { Run } from '#lib/components/find/search/run.svelte.js';
import { find } from '#lib/components/find/state.svelte.js';
import { options } from '#lib/components/options/index.js';
import type { Found } from '#lib/match/index.js';
import { toast } from '#lib/state/index.js';
import { callsOf, fakeHost, fakeInput, openFake, pictureFile } from './fakes.js';

const lim = { imgs: 10, pages: 3, per: 4 };
const mine = { w: 1000, h: 1000, scene: 1 };
const copy = (w: number, h: number, more: Partial<Found> = {}): Found => ({
	url: `https://i.example.com/${w}.jpg`,
	w,
	h,
	bytes: 2048,
	type: 'jpg',
	kind: 'same',
	d: 0,
	part: 0,
	from: 'Yandex',
	page: '',
	host: 'i.example.com',
	ratio: Math.sqrt((w * h) / 1e6),
	thumb: '',
	...more
});
/** a search on screen, as it is after `found` came in */
function showRun(found: Found[], on = false): Run {
	const input = fakeInput(mine);
	find.setInput(input);
	const run = new Run(input, lim, 0);
	found.forEach((f, i) => {
		run.addFound(f, String(i));
	});
	run.on = on;
	find.run = run;
	return run;
}

beforeEach(() => {
	localStorage.clear();
	options.load();
	find.clear();
	toast.close();
	pictures.open = openFake;
	vi.stubGlobal('scrollTo', vi.fn());
});
afterEach(() => {
	stop();
	delete window.HUBW;
	vi.unstubAllGlobals();
});

describe('before a picture', () => {
	test('the drop area offers Choose a picture, Paste and a link field', () => {
		render(FindTab);
		expect(screen.getByText('Drop a picture here')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Choose a picture' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Paste' })).toBeInTheDocument();
		expect(screen.getByRole('textbox', { name: "The picture's link" })).toBeInTheDocument();
	});

	test('a chosen file shows as "Your picture" with its size, in a plain browser too', async () => {
		const { container } = render(FindTab);
		const picker = container.querySelector('input[type="file"]');
		if (!(picker instanceof HTMLInputElement)) throw new Error('no file field');
		await fireEvent.change(picker, {
			target: { files: [pictureFile({ w: 640, h: 480, scene: 1 })] }
		});
		expect(await screen.findByText('Your picture')).toBeInTheDocument();
		expect(screen.getByText('640 × 480')).toBeInTheDocument();
	});

	test('Find (or Enter) in the link field follows the link', async () => {
		render(FindTab);
		const field = screen.getByRole('textbox', { name: "The picture's link" });
		await fireEvent.input(field, { target: { value: 'not a link' } });
		await fireEvent.keyDown(field, { key: 'Enter' });
		await vi.waitFor(() => {
			expect(toast.message).toBe("That doesn't look like a link.");
		});
		toast.close();
		await fireEvent.click(screen.getByRole('button', { name: 'Find this link' }));
		await vi.waitFor(() => {
			expect(toast.shown).toBe(true);
		});
	});

	test('while a link loads, its Find is off and Enter does nothing', async () => {
		const call = fakeHost();
		call.mockImplementation(() => new Promise<unknown>(() => undefined));
		render(FindTab);
		const field = screen.getByRole('textbox', { name: "The picture's link" });
		await fireEvent.input(field, { target: { value: 'https://e.com/a.jpg' } });
		await fireEvent.keyDown(field, { key: 'Enter' });
		expect(screen.getByRole('button', { name: 'Find this link' })).toBeDisabled();
		await fireEvent.keyDown(field, { key: 'Enter' });
		expect(callsOf(call, 'grab')).toHaveLength(1);
	});

	test('a picture dropped on the page is taken', async () => {
		render(FindTab);
		const drop = new Event('drop', { bubbles: true, cancelable: true });
		Object.defineProperty(drop, 'dataTransfer', {
			value: { files: [pictureFile({ w: 300, h: 300, scene: 1 }, 'd.png')], getData: () => '' }
		});
		document.dispatchEvent(drop);
		expect(await screen.findByText('300 × 300')).toBeInTheDocument();
		expect(drop.defaultPrevented).toBe(true);
	});
});

describe('the picture and its search', () => {
	test('in a plain browser, Find the biggest says it needs the app', async () => {
		options.setEngine('yandex', true);
		find.setInput(fakeInput(mine));
		render(FindTab);
		await fireEvent.click(screen.getByRole('button', { name: 'Find the biggest' }));
		expect(toast.message).toBe('Searching works in the Windows and Linux apps.');
	});

	test('while it runs: Stop instead of Find, and the status; stopped: Search again', async () => {
		const run = showRun([], true);
		run.enginesLeft = 1;
		render(FindTab);
		expect(screen.getByText('Asking the search engines… 0 copies found')).toBeInTheDocument();
		expect(screen.getByRole('status')).toHaveTextContent('Searching…');
		await fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
		expect(screen.getByRole('button', { name: 'Search again' })).toBeInTheDocument();
		expect(screen.getByRole('status')).toHaveTextContent(
			'Stopped. 0 pictures checked · 0 copies found.'
		);
	});

	test("an engine's chip: what it gave, Open shows its window, Retry asks again", async () => {
		const call = fakeHost({ engineSearch: () => ({ ok: true, urls: [] }) });
		const run = showRun([]);
		run.setChip('bing', { state: 'bad', note: { key: 'refused', status: 403 } });
		render(FindTab);
		expect(screen.getByText('refused the search (error 403)')).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: "Open Bing's results" }));
		await fireEvent.click(screen.getByRole('button', { name: 'Retry Bing' }));
		expect(callsOf(call, 'engineShow')).toEqual([{ engine: 'bing' }]);
		const jobs = callsOf(call, 'engineSearch');
		expect([jobs.length, jobs[0]?.engine, 'post' in (jobs[0] ?? {})]).toEqual([1, 'bing', true]);
	});

	test('Another picture goes back to the drop area', async () => {
		showRun([]);
		render(FindTab);
		await fireEvent.click(screen.getByRole('button', { name: 'Another picture' }));
		expect(screen.getByText('Drop a picture here')).toBeInTheDocument();
	});
});

describe('the copies found', () => {
	test('the best on top with its gain, then every copy with its tags', () => {
		showRun([copy(1100, 1000), copy(2000, 2000, { kind: 'mirror' }), copy(1000, 980)]);
		render(FindTab);
		expect(screen.getByText('Biggest copy found')).toBeInTheDocument();
		expect(screen.getByText(/2\.0× wider and taller than yours/)).toBeInTheDocument();
		expect(screen.getByText('3 copies found')).toBeInTheDocument();
		expect(
			screen
				.getAllByText(/^(×2\.0 bigger|\+10% pixels|smaller|same size)$/)
				.map((e) => e.textContent.trim())
		).toEqual(['×2.0 bigger', '+10% pixels', 'same size']);
		expect(screen.getByText('Same, mirrored')).toBeInTheDocument();
	});

	test('the order toggles between size and closest match', async () => {
		showRun([copy(1100, 1000)]);
		render(FindTab);
		await fireEvent.click(screen.getByRole('button', { name: 'Sorted by size' }));
		expect(options.current.sort).toBe('match');
		expect(screen.getByRole('button', { name: 'Sorted by closest match' })).toBeInTheDocument();
	});

	test('Save it saves the best, then says Saved and offers its folder', async () => {
		const call = fakeHost({ saveUrl: () => ({ path: '/p/x.jpg', name: 'x.jpg' }) });
		showRun([copy(2000, 2000)]);
		render(FindTab);
		await fireEvent.click(screen.getByRole('button', { name: 'Save it' }));
		await fireEvent.click(await screen.findByRole('button', { name: 'Show in folder' }));
		expect(callsOf(call, 'showPath')).toEqual([{ path: '/p/x.jpg' }]);
		expect(screen.getByRole('button', { name: 'Saved ✓' })).toBeDisabled();
		expect(
			screen.getByRole('button', { name: 'Saved ✓: 2000 × 2000 from i.example.com' })
		).toBeDisabled();
	});

	test('a copy shown large, and closed again', async () => {
		showRun([copy(2000, 2000)]);
		render(FindTab);
		await fireEvent.click(
			screen.getAllByRole('button', { name: 'Show it large' })[0] as HTMLElement
		);
		expect(screen.getByRole('dialog')).toBeInTheDocument();
		await fireEvent.click(screen.getByRole('button', { name: 'Close' }));
		expect(screen.queryByRole('dialog')).toBe(null);
	});

	test('nothing found: says why', () => {
		const run = showRun([]);
		run.setChip('yandex', { state: 'ok', note: { key: 'counts', pictures: 3, pages: 0 } });
		render(FindTab);
		expect(
			screen.getByText(
				'No copy of this picture was found that is at least as big as yours. Settings has a deeper search.'
			)
		).toBeInTheDocument();
	});
});
