import { assert, test } from 'vitest';
import * as s from '../../src/base/security.js';

test('isWebUrl only lets http(s) through', () => {
	assert.isTrue(s.isWebUrl('https://github.com/x'));
	for (const u of [
		'file:///etc/passwd',
		'javascript:alert(1)',
		'ms-msdt:/x',
		'smb://h/s',
		'',
		null,
		'not a url'
	])
		assert.strictEqual(s.isWebUrl(u), false, String(u));
});

test('router: own entries only, plain args, errors contained', async () => {
	const route = s.createRouter({
		ok: (a) => a,
		boom: () => {
			throw new Error('bad');
		}
	});
	assert.deepStrictEqual(await route('ok', { a: 1 }), { a: 1 });
	assert.deepStrictEqual(await route('ok', [1]), {});
	assert.deepStrictEqual(await route('ok', null), {});
	assert.deepStrictEqual(await route('boom', {}), { error: 'bad' });
	for (const n of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 1, null])
		assert.deepStrictEqual(await route(n, {}), { error: 'Not found' }, String(n));
});

test('trusted sender must be the built page', () => {
	const page = 'file:///app/ui-build/index.html';
	assert.isTrue(s.isTrustedSender({ senderFrame: { url: `${page}#x` } }, page));
	assert.strictEqual(
		s.isTrustedSender({ senderFrame: { url: 'https://evil.example/' } }, page),
		false
	);
	assert.strictEqual(s.isTrustedSender({}, page), false);
});

test('navigation stays inside the app', () => {
	assert.isTrue(s.isInternalNavigation('file:///a/index.html#x', 'file:///a/index.html'));
	assert.strictEqual(s.isInternalNavigation('https://evil.example', 'file:///a/index.html'), false);
});

test('isWebUrl: the scheme decides, whatever its case; half a URL is refused', () => {
	assert.isTrue(s.isWebUrl('HTTP://example.com'));
	assert.isTrue(s.isWebUrl(new URL('https://example.com/a?b')));
	for (const u of ['https:', '//example.com', 'data:text/html,hi', 'https//example.com'])
		assert.strictEqual(s.isWebUrl(u), false, u);
});

test('trusted sender: the query and hash are ignored, nothing else is', () => {
	const page = 'file:///app/page/index.html';
	assert.isTrue(s.isTrustedSender({ senderFrame: { url: `${page}?lang=fr#top` } }, page));
	for (const url of [
		'file:///app/page/index.html.evil',
		'file:///app/page/other.html',
		'file:///other/page/index.html'
	])
		assert.strictEqual(s.isTrustedSender({ senderFrame: { url } }, page), false, url);
	// a frame that is gone (null) or has no URL is never trusted
	assert.strictEqual(s.isTrustedSender({ senderFrame: null }, page), false);
	assert.strictEqual(s.isTrustedSender({ senderFrame: {} }, page), false);
});

test('navigation: a new hash or another app page is fine, the web is not', () => {
	const here = 'file:///a/index.html#one';
	assert.isTrue(s.isInternalNavigation('file:///a/index.html#two', here));
	assert.isTrue(s.isInternalNavigation('file:///a/other.html', here));
	assert.strictEqual(s.isInternalNavigation('http://localhost/', here), false);
	assert.strictEqual(s.isInternalNavigation('javascript:alert(1)', here), false);
});

test('navigation: a local file outside the page folder is refused, however it is written', () => {
	const page = 'file:///app/page/index.html';
	assert.isTrue(s.isInternalNavigation('file:///app/page/index.html?lang=fr', page));
	for (const url of [
		'file:///etc/passwd',
		'file:///app/page-evil/index.html',
		'file:///app/page/../secret.html',
		'file:///app/page/%2e%2e/secret.html',
		'file://otherhost/app/page/index.html',
		'not a url'
	])
		assert.strictEqual(s.isInternalNavigation(url, page), false, url);
});

test('arguments are narrowed: wrong types become empty', () => {
	const args = { key: 'timer', n: 5, on: true, off: 'true', obj: { a: 1 } };
	assert.strictEqual(s.argStr(args, 'key'), 'timer');
	assert.strictEqual(s.argStr(args, 'n'), '');
	assert.strictEqual(s.argStr(args, 'missing'), '');
	assert.isTrue(s.argBool(args, 'on'));
	assert.strictEqual(s.argBool(args, 'off'), false);
	assert.strictEqual(s.argBool(args, 'obj'), false);
});

test('router: async answers are awaited, every kind of failure becomes a plain message', async () => {
	const route = s.createRouter({
		later: async (a) => {
			await Promise.resolve();
			return { got: a['x'] };
		},
		rejects: () => Promise.reject(new Error('nope')),
		throwsString: () => {
			// eslint-disable-next-line @typescript-eslint/only-throw-error -- what a careless handler might do
			throw 'raw';
		},
		emptyMessage: () => {
			throw new Error('');
		}
	});
	assert.deepStrictEqual(await route('later', { x: 1 }), { got: 1 });
	assert.deepStrictEqual(await route('rejects', {}), { error: 'nope' });
	assert.deepStrictEqual(await route('throwsString', {}), { error: 'Something went wrong.' });
	assert.deepStrictEqual(await route('emptyMessage', {}), { error: 'Something went wrong.' });
});

test('a page the app serves at its own http address stays on that address, in its folder', () => {
	const page = 'http://localhost:47813/';
	assert.isTrue(s.isInternalNavigation('http://localhost:47813/#timers', page));
	assert.isTrue(s.isInternalNavigation('http://localhost:47813/index.html?lang=fr', page));
	for (const url of [
		'http://localhost:47814/',
		'https://localhost:47813/',
		'http://127.0.0.1:47813/',
		'file:///index.html',
		'http://evil.example/'
	])
		assert.strictEqual(s.isInternalNavigation(url, page), false, url);
});

test('only file: and http: pages have an inside', () => {
	assert.strictEqual(s.isInternalNavigation('https://a.example/x', 'https://a.example/'), false);
	assert.strictEqual(s.isInternalNavigation('data:text/html,hi', 'data:text/html,hi'), false);
});
