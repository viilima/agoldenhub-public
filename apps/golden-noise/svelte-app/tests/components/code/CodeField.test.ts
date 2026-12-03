import { screen } from '@testing-library/svelte';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { codeOf } from '#lib/components/code/model.js';
import { DEFAULTS } from '#lib/components/sound/presets.js';

/** codeOf(DEFAULTS) */
const DEFAULT_CODE = 'AGN1-092HNN-3AGR3-SJZHC-PBK9D-H3RDX';
const PINK = { ...DEFAULTS, tilt: -3, space: 30 };
const PINK_CODE = codeOf(PINK);

// each test loads a fresh page (vi.resetModules), Svelte and Testing Library included, so they share one Svelte
let fireEvent: typeof import('@testing-library/svelte').fireEvent;
let unmount = (): void => undefined;

/** a fresh page with the code field on screen */
const show = async () => {
	const testing = await import('@testing-library/svelte');
	fireEvent = testing.fireEvent;
	unmount = testing.cleanup;
	const state = await import('#lib/state/index.js');
	state.loadSaved();
	const { default: CodeField } = await import('#lib/components/code/CodeField.svelte');
	testing.render(CodeField);
	return { ...state, field: screen.getByRole('textbox', { name: 'Sound code' }) };
};

const paste = (text: string) => ({ clipboardData: { getData: () => text } });
const loadButton = () => screen.queryByRole('button', { name: 'Load it' });

beforeEach(() => {
	localStorage.clear();
	vi.resetModules();
});
afterEach(() => {
	unmount();
	vi.unstubAllGlobals();
});

test('shows the code of the sound being made', async () => {
	const { field } = await show();
	expect(field).toHaveValue(DEFAULT_CODE);
});

test('the code follows the sound', async () => {
	const { sound, field } = await show();
	sound.set(PINK);
	await vi.waitFor(() => {
		expect(field).toHaveValue(PINK_CODE);
	});
});

test('without a clipboard, Copy code selects the code in its field to copy by hand', async () => {
	vi.stubGlobal('navigator', {});
	const { field } = await show();
	await fireEvent.click(screen.getByRole('button', { name: 'Copy code' }));
	await vi.waitFor(() => {
		expect(document.activeElement).toBe(field);
	});
	const input = field as HTMLInputElement;
	expect([input.selectionStart, input.selectionEnd]).toEqual([0, DEFAULT_CODE.length]);
});

test('Copy code copies the code shown', async () => {
	const writeText = vi.fn(() => Promise.resolve());
	vi.stubGlobal('navigator', { clipboard: { writeText } });
	const { toast } = await show();
	await fireEvent.click(screen.getByRole('button', { name: 'Copy code' }));
	expect(writeText).toHaveBeenCalledWith(DEFAULT_CODE);
	await vi.waitFor(() => {
		expect(toast.message).toBe('Code copied');
	});
});

test('no Load it button until a different sound’s code is typed', async () => {
	const { field } = await show();
	expect(loadButton()).not.toBeInTheDocument();
	await fireEvent.input(field, { target: { value: DEFAULT_CODE.toLowerCase() } });
	expect(loadButton()).not.toBeInTheDocument();
	await fireEvent.input(field, { target: { value: 'AGN1-not-a-code' } });
	expect(loadButton()).not.toBeInTheDocument();
	await fireEvent.input(field, { target: { value: PINK_CODE } });
	expect(loadButton()).toBeInTheDocument();
});

test('Load it loads the typed code, then goes away', async () => {
	const { sound, toast, field } = await show();
	await fireEvent.input(field, { target: { value: PINK_CODE } });
	const button = loadButton();
	expect(button).not.toBeNull();
	if (button) await fireEvent.click(button);
	expect(sound.params).toEqual(PINK);
	expect(toast.message).toBe('Sound loaded from its code');
	expect(loadButton()).not.toBeInTheDocument();
	expect(field).toHaveValue(PINK_CODE);
});

test('Enter loads the typed code', async () => {
	const { sound, field } = await show();
	await fireEvent.input(field, { target: { value: PINK_CODE } });
	await fireEvent.keyDown(field, { key: 'Enter' });
	expect(sound.params).toEqual(PINK);
});

test('Enter on text that is no code: the field shows it is wrong and the toast says why', async () => {
	const { sound, toast, field } = await show();
	await fireEvent.input(field, { target: { value: 'AGN1-not-a-code' } });
	expect(field).toHaveClass('bad');
	await fireEvent.keyDown(field, { key: 'Enter' });
	expect(sound.params).toEqual(DEFAULTS);
	expect(toast.message).toBe("That isn't a sound code (or it has a typo).");
});

test('an emptied field is not shown as wrong', async () => {
	const { field } = await show();
	await fireEvent.input(field, { target: { value: '  ' } });
	expect(field).not.toHaveClass('bad');
});

test('leaving the field with no code to load puts the current code back', async () => {
	const { field } = await show();
	await fireEvent.input(field, { target: { value: 'something else' } });
	await fireEvent.blur(field);
	expect(field).toHaveValue(DEFAULT_CODE);
	expect(field).not.toHaveClass('bad');
});

test('leaving the field with a code to load keeps it, and Load it with it', async () => {
	const { field } = await show();
	await fireEvent.input(field, { target: { value: PINK_CODE } });
	await fireEvent.blur(field);
	expect(field).toHaveValue(PINK_CODE);
	expect(loadButton()).toBeInTheDocument();
});

test('a code pasted into the field loads at once', async () => {
	const { sound, field } = await show();
	await fireEvent.paste(field, paste(`my sound: ${PINK_CODE}`));
	expect(sound.params).toEqual(PINK);
});

test('a code pasted anywhere outside a text field loads it', async () => {
	const { sound } = await show();
	await fireEvent.paste(document.body, paste(PINK_CODE));
	expect(sound.params).toEqual(PINK);
});

test('pasting into another text field is left to that field', async () => {
	const { sound } = await show();
	const other = document.createElement('input');
	document.body.append(other);
	await fireEvent.paste(other, paste(PINK_CODE));
	expect(sound.params).toEqual(DEFAULTS);
	other.remove();
});

test('pasting text that is no code outside a field changes nothing and says nothing', async () => {
	const { sound, toast } = await show();
	await fireEvent.paste(document.body, paste('hello'));
	expect(sound.params).toEqual(DEFAULTS);
	expect(toast.shown).toBe(false);
});
