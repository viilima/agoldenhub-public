import { expect, test, vi } from 'vitest';
import { goBack, onBack } from '../src/back.js';

const back = goBack;

test('the newest handler is asked first; one that says false passes it on', () => {
	const order: string[] = [];
	const stopOld = onBack(() => {
		order.push('old');
		return true;
	});
	const stopNew = onBack(() => {
		order.push('new');
		return false;
	});
	expect(back()).toBe(true);
	expect(order).toEqual(['new', 'old']);
	stopNew();
	stopOld();
});

test('a removed handler is not asked any more; removing twice is harmless', () => {
	const handler = vi.fn(() => true);
	const stop = onBack(handler);
	stop();
	stop();
	expect(back()).toBe(false);
	expect(handler).not.toHaveBeenCalled();
});

test('removing one handler leaves the others in place', () => {
	const a = vi.fn(() => false);
	const b = vi.fn(() => true);
	const stopA = onBack(a);
	const stopB = onBack(b);
	stopA();
	expect(back()).toBe(true);
	expect(b).toHaveBeenCalledOnce();
	expect(a).not.toHaveBeenCalled();
	stopB();
});

test('with nothing asking for it, Back is not dealt with', () => {
	expect(goBack()).toBe(false);
});
