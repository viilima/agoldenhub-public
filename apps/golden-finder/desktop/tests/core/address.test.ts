import { describe, expect, test } from 'vitest';
import { publicUrl } from '../../src/core/address.js';

describe('publicUrl', () => {
	test.each([
		'https://example.com/a.jpg',
		'http://images.example.co.uk/x?y=1',
		'https://8.8.8.8/',
		'https://172.32.0.1/', // just past 172.16–31
		'https://100.128.0.1/', // just past carrier-grade NAT
		'https://[2606:4700:4700::1111]/',
		'https://[::ffff:8.8.8.8]/',
		'https://example.com./'
	])('%s is public', (u) => {
		expect(publicUrl(u)).toBe(true);
	});

	test.each([
		// not http(s), or not an address
		'ftp://example.com/',
		'file:///etc/passwd',
		'javascript:alert(1)',
		'data:image/png;base64,AA',
		'',
		'not a url',
		'https://user:pw@example.com/',
		// this PC
		'http://localhost/',
		'http://LOCALHOST:8080/',
		'http://localhost./',
		'http://app.localhost/',
		'http://127.0.0.1/',
		'http://127.8.9.1/',
		'http://2130706433/', // 127.0.0.1 written as one number
		'http://0x7f.1/',
		'http://0.0.0.0/',
		'http://[::1]/',
		'http://[::]/',
		'http://[::ffff:127.0.0.1]/',
		// the home network
		'http://10.0.0.1/',
		'http://192.168.1.1/',
		'http://172.16.0.1/',
		'http://172.31.255.255/',
		'http://169.254.169.254/latest/meta-data',
		'http://100.64.0.1/',
		'http://[fc00::1]/',
		'http://[fd12:3456::1]/',
		'http://[fe80::1]/',
		'http://[::ffff:192.168.0.1]/',
		'http://printer.local/',
		'http://nas.lan/',
		'http://db.internal/',
		'http://router.home.arpa/',
		'http://router/',
		// multicast, broadcast
		'http://224.0.0.1/',
		'http://255.255.255.255/'
	])('%s is refused', (u) => {
		expect(publicUrl(u)).toBe(false);
	});

	test('anything but a string is refused', () => {
		expect(publicUrl(null)).toBe(false);
		expect(publicUrl(new URL('https://example.com/'))).toBe(false);
	});
});
