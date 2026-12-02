import { expect, test } from 'vitest';
import { hostInfo } from '#lib/state/index.js';

test('the info answer is narrowed; anything unknown stays the plain browser', () => {
	hostInfo.receive({ version: '1.6.0', platform: 'android', canShow: false, canShare: true });
	expect([hostInfo.version, hostInfo.platform, hostInfo.canShow, hostInfo.canShare]).toEqual([
		'1.6.0',
		'android',
		false,
		true
	]);
	hostInfo.receive({ platform: 'mac', version: 7 });
	expect([hostInfo.version, hostInfo.platform, hostInfo.canShare]).toEqual(['', 'web', false]);
	hostInfo.receive('nonsense');
	expect(hostInfo.platform).toBe('web');
});
