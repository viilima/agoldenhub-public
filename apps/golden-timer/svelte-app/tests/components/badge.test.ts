import { expect, test } from 'vitest';
import { timersBadge } from '#lib/components/badge.js';

test('nothing going: no badge', () => {
	expect(timersBadge([], 'idle')).toEqual({});
});

test('counts every timer going, the random timer too', () => {
	expect(timersBadge([{ state: 'running' }, { state: 'paused' }], 'paused')).toEqual({
		badge: '3'
	});
});

test('"!" while anything rings', () => {
	expect(timersBadge([{ state: 'running' }], 'ringing')).toEqual({ badge: '!', alert: true });
	expect(timersBadge([{ state: 'ringing' }], 'idle')).toEqual({ badge: '!', alert: true });
});
