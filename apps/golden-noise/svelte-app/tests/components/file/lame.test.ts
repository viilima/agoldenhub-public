import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const load = async () => await import('#lib/components/file/lame.js');
const scripts = () => document.head.querySelectorAll('script');

class FakeEncoder {
	constructor(
		readonly channels: number,
		readonly rate: number,
		readonly kbps: number
	) {}
	encodeBuffer(): Uint8Array {
		return new Uint8Array();
	}
	flush(): Uint8Array {
		return new Uint8Array();
	}
}

beforeEach(() => {
	vi.resetModules();
	document.head.innerHTML = '';
	delete window.lamejs;
});
afterEach(() => {
	delete window.lamejs;
});

test('nothing is loaded until an encoder is asked for', async () => {
	await load();
	expect(scripts()).toHaveLength(0);
});

test('the first encoder loads lamejs.js once; the next ones reuse it', async () => {
	const { mp3Encoder, LAME_FILE } = await load();
	const first = mp3Encoder(128);
	const script = scripts()[0];
	expect(script?.getAttribute('src')).toBe(LAME_FILE);
	window.lamejs = { Mp3Encoder: FakeEncoder };
	script?.dispatchEvent(new Event('load'));
	expect(await first).toMatchObject({ channels: 2, rate: 44100, kbps: 128 });
	await mp3Encoder(192);
	expect(scripts()).toHaveLength(1);
});

test('a file that fails to load says "mp3", and the next try loads it again', async () => {
	const { mp3Encoder } = await load();
	const first = mp3Encoder(128);
	scripts()[0]?.dispatchEvent(new Event('error'));
	await expect(first).rejects.toThrow('mp3');
	expect(scripts()).toHaveLength(0);
	void mp3Encoder(128).catch(() => undefined);
	expect(scripts()).toHaveLength(1);
});
