import { beforeEach, expect, test, vi } from 'vitest';

const load = async () => (await import('#lib/components/file/making.svelte.js')).making;

beforeEach(() => {
	vi.resetModules();
});

test('nothing is being made at first, and nothing came of a last file', async () => {
	const making = await load();
	expect({
		busy: making.busy,
		progress: making.progress,
		phase: making.phase,
		outcome: making.outcome,
		stopAsked: making.stopAsked
	}).toEqual({
		busy: false,
		progress: 0,
		phase: null,
		outcome: { kind: 'none' },
		stopAsked: false
	});
});

test('the way in to the file hands out the same state', async () => {
	const making = await load();
	making.outcome = { kind: 'failed', code: 'full' };
	expect((await import('#lib/components/file/index.js')).making.outcome).toEqual({
		kind: 'failed',
		code: 'full'
	});
});
