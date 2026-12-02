import { afterEach, beforeEach, expect, test, vi } from 'vitest';

/** a stand-in for Web Audio that records what plays */
function fakeAudio(decodes: boolean) {
	const played: string[] = [];
	const node = () => ({
		connect: (next: unknown) => next,
		start: () => played.push('buffer'),
		stop: () => undefined,
		buffer: null,
		frequency: { value: 0 },
		type: '',
		gain: {
			value: 0,
			setValueAtTime: () => undefined,
			linearRampToValueAtTime: () => undefined,
			exponentialRampToValueAtTime: () => undefined
		}
	});
	const decode = vi.fn(() =>
		decodes ? Promise.resolve({ duration: 1 }) : Promise.reject(new Error('bad file'))
	);
	class FakeContext {
		state = 'running';
		currentTime = 0;
		sampleRate = 8000;
		destination = {};
		decodeAudioData = decode;
		createBufferSource = node;
		createGain = node;
		createBiquadFilter = node;
		createOscillator = () => ({ ...node(), start: () => played.push('ping') });
		createBuffer = (_channels: number, length: number) => ({
			getChannelData: () => new Float32Array(length)
		});
	}
	vi.stubGlobal('AudioContext', FakeContext);
	return { played, decode };
}

const SOUND = 'data:audio/mpeg;base64,AAAA';

beforeEach(() => {
	vi.resetModules();
});

afterEach(() => {
	vi.unstubAllGlobals();
});

test('without Web Audio nothing plays and nothing fails', async () => {
	vi.stubGlobal('AudioContext', undefined);
	const { audio, playFlipSound } = await import('#lib/components/coin/sound.js');
	expect(audio()).toBeNull();
	expect(() => {
		playFlipSound(SOUND);
	}).not.toThrow();
});

test('a sound that decodes is played as it is', async () => {
	const { played } = fakeAudio(true);
	const { playFlipSound } = await import('#lib/components/coin/sound.js');
	playFlipSound(SOUND);
	await vi.waitFor(() => {
		expect(played).toEqual(['buffer']);
	});
});

test('a sound that does not decode plays the synthesized coin instead', async () => {
	const { played } = fakeAudio(false);
	const { playFlipSound } = await import('#lib/components/coin/sound.js');
	playFlipSound(SOUND);
	await vi.waitFor(() => {
		expect(played).toContain('ping');
	});
});

test('a decoded sound is decoded once, and again when the sound changes', async () => {
	const { decode } = fakeAudio(true);
	const { loadSound } = await import('#lib/components/coin/sound.js');
	await loadSound(SOUND);
	await loadSound(SOUND);
	expect(decode).toHaveBeenCalledTimes(1);
	await loadSound('data:audio/wav;base64,BBBB');
	expect(decode).toHaveBeenCalledTimes(2);
});
