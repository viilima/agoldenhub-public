import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { HistoryEntry } from '#lib/components/history/saved.js';
import { DEFAULTS, RANDOM_KEYS, type SoundParams } from '#lib/components/sound/presets.js';

const MINUTE = 60_000;

// the card shows singletons (History, the sound): each test loads fresh ones and the card with them. Svelte and
// Testing Library are loaded fresh too, so the card and its renderer share one Svelte.
const testing = async () => ({
	...(await import('@testing-library/svelte')),
	tick: (await import('svelte')).tick
});
let tl: Awaited<ReturnType<typeof testing>>;

const show = async (list: HistoryEntry[] = []) => {
	localStorage.setItem('agn.s', JSON.stringify({ hist: list }));
	const { history } = await import('#lib/components/history/history.svelte.js');
	const { sound, toast } = await import('#lib/state/index.js');
	const { default: HistoryCard } = await import('#lib/components/history/HistoryCard.svelte');
	sound.load();
	history.load();
	tl.render(HistoryCard);
	return { history, sound, toast };
};
const entry = (
	id: string,
	changes: Partial<SoundParams>,
	{ fav = false, t = Date.now() }: { fav?: boolean; t?: number } = {}
): HistoryEntry => {
	const p: SoundParams = { ...DEFAULTS, ...changes };
	return {
		id,
		p: Object.fromEntries(RANDOM_KEYS.map((key) => [key, p[key]])),
		fav,
		t,
		name: `Sound ${id}`
	};
};
const names = (): string[] =>
	tl.screen
		.queryAllByRole('listitem')
		.map((item) => item.querySelector('.n, input')?.textContent ?? '')
		.filter(Boolean);
const pick = (name: string): HTMLElement =>
	tl.screen.getByRole('button', { name: new RegExp(`^${name}`) });

beforeEach(async () => {
	localStorage.clear();
	vi.resetModules();
	tl = await testing();
});
afterEach(() => {
	tl.cleanup();
	vi.useRealTimers();
});

test('lists the kept sounds, newest first', async () => {
	await show([entry('a', { tilt: 0 }), entry('b', { tilt: -3 })]);
	expect(names()).toEqual(['Sound a', 'Sound b']);
});

test('says where sounds will show when the list is empty', async () => {
	await show();
	expect(tl.screen.getByText('Sounds you try show up here.')).toBeInTheDocument();
});

test('★ stars an entry, and pressing it again unstars it', async () => {
	const { history } = await show([entry('a', { tilt: 0 })]);
	const star = tl.screen.getByRole('button', { name: 'Favorite: keep it for good' });
	expect(star).toHaveAttribute('aria-pressed', 'false');
	await tl.fireEvent.click(star);
	expect(history.list[0]?.fav).toBe(true);
	const unstar = tl.screen.getByRole('button', { name: 'Unfavorite' });
	expect(unstar).toHaveAttribute('aria-pressed', 'true');
	await tl.fireEvent.click(unstar);
	expect(history.list[0]?.fav).toBe(false);
});

test('Favorites shows only the starred sounds; All shows them all again', async () => {
	const { history } = await show([
		entry('a', { tilt: 0 }),
		entry('b', { tilt: -3 }, { fav: true })
	]);
	await tl.fireEvent.click(tl.screen.getByRole('button', { name: '★ Favorites' }));
	expect(names()).toEqual(['Sound b']);
	expect(history.view).toBe('fav');
	await tl.fireEvent.click(tl.screen.getByRole('button', { name: 'All' }));
	expect(names()).toEqual(['Sound a', 'Sound b']);
});

test('Favorites without any says how to star one', async () => {
	await show([entry('a', { tilt: 0 })]);
	await tl.fireEvent.click(tl.screen.getByRole('button', { name: '★ Favorites' }));
	expect(
		tl.screen.getByText('No favorites yet: press ☆ on a sound to keep it.')
	).toBeInTheDocument();
});

test('rename, then Enter, keeps the new name', async () => {
	const { history } = await show([entry('a', { tilt: 0 })]);
	await tl.fireEvent.click(tl.screen.getByRole('button', { name: 'Rename' }));
	const field = tl.screen.getByRole('textbox', { name: 'Rename' });
	expect(field).toHaveValue('Sound a');
	await tl.fireEvent.input(field, { target: { value: 'Rain at night' } });
	await tl.fireEvent.keyDown(field, { key: 'Enter' });
	expect(history.list[0]?.name).toBe('Rain at night');
	expect(tl.screen.queryByRole('textbox', { name: 'Rename' })).not.toBeInTheDocument();
	expect(pick('Rain at night')).toBeInTheDocument();
});

test('rename, then Escape, keeps the old name', async () => {
	const { history } = await show([entry('a', { tilt: 0 })]);
	await tl.fireEvent.click(tl.screen.getByRole('button', { name: 'Rename' }));
	const field = tl.screen.getByRole('textbox', { name: 'Rename' });
	await tl.fireEvent.input(field, { target: { value: 'Rain at night' } });
	await tl.fireEvent.keyDown(field, { key: 'Escape' });
	expect(history.list[0]?.name).toBe('Sound a');
	expect(tl.screen.queryByRole('textbox', { name: 'Rename' })).not.toBeInTheDocument();
});

test('leaving the name field keeps what was typed', async () => {
	const { history } = await show([entry('a', { tilt: 0 })]);
	await tl.fireEvent.click(tl.screen.getByRole('button', { name: 'Rename' }));
	const field = tl.screen.getByRole('textbox', { name: 'Rename' });
	await tl.fireEvent.input(field, { target: { value: 'Rain at night' } });
	await tl.fireEvent.blur(field);
	expect(history.list[0]?.name).toBe('Rain at night');
});

test('Delete takes the entry out of the list', async () => {
	const { toast } = await show([entry('a', { tilt: 0 }), entry('b', { tilt: -3 })]);
	const [first] = tl.screen.getAllByRole('button', { name: 'Delete' });
	if (!first) throw new Error('no Delete button');
	await tl.fireEvent.click(first);
	expect(names()).toEqual(['Sound b']);
	expect(toast.message).toBe('Deleted from history.');
});

test('Clear non-favorites leaves the starred sounds', async () => {
	await show([entry('a', { tilt: 0 }), entry('b', { tilt: -3 }, { fav: true })]);
	await tl.fireEvent.click(tl.screen.getByRole('button', { name: 'Clear non-favorites' }));
	expect(names()).toEqual(['Sound b']);
});

test('clicking an entry loads its sound', async () => {
	const { sound } = await show([entry('a', { tilt: 0, grain: 'crackle' })]);
	await tl.fireEvent.click(pick('Sound a'));
	expect(sound.params).toMatchObject({ tilt: 0, grain: 'crackle' });
});

test('an entry describes its sound', async () => {
	await show([entry('a', { tilt: 0, grain: 'crackle', bass: 3 })]);
	expect(pick('Sound a')).toHaveTextContent('0 dB/oct · crackle · low cut 20 Hz · bass +3 dB');
});

test('a sound kept a moment ago says "just now"', async () => {
	await show([entry('a', { tilt: 0 })]);
	expect(pick('Sound a')).toHaveTextContent('just now');
});

test('a sound kept 5 minutes ago says "5 min ago"', async () => {
	await show([entry('a', { tilt: 0 }, { t: Date.now() - 5 * MINUTE })]);
	expect(pick('Sound a')).toHaveTextContent('5 min ago');
});

test('the time labels are redrawn every minute', async () => {
	vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
	await show([entry('a', { tilt: 0 })]);
	vi.advanceTimersByTime(5 * MINUTE);
	await tl.tick();
	expect(pick('Sound a')).toHaveTextContent('5 min ago');
});
