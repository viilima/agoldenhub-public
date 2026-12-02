import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { host, NotificationsWarning } from '#lib/components/native/index.js';
import { NO_HOST } from '#lib/components/native/model.js';

vi.mock('#lib/components/alarms/index.js', () => ({
	alarms: { nativeList: () => [], dismissDue: () => 0 }
}));

const WARNING =
	"Notifications are off for aGoldenTimer, so alarms can't ring while the app is closed or the phone is locked.";

// components share the page's one Svelte, so the host state is reset rather than loaded fresh
function reset(): void {
	host.setInfo(NO_HOST);
	host.setNotificationsAllowed(true);
	delete window.HUBW;
}
beforeEach(reset);
afterEach(reset);

test('nothing shows in a plain browser', () => {
	host.setNotificationsAllowed(false);
	render(NotificationsWarning);
	expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('nothing shows while notifications are allowed', () => {
	host.setInfo({ platform: 'android', version: '', can: ['notifications'] });
	render(NotificationsWarning);
	expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('notifications off: the warning, and its button asks the host to open the setting', async () => {
	const call = vi.fn(() => Promise.resolve({ allowed: true }));
	window.HUBW = { call };
	host.setInfo({ platform: 'android', version: '', can: ['notifications'] });
	host.setNotificationsAllowed(false);
	render(NotificationsWarning);
	expect(screen.getByRole('alert')).toHaveTextContent(WARNING);
	await userEvent.click(screen.getByRole('button', { name: 'Turn on notifications' }));
	expect(call).toHaveBeenCalledWith('notifications', { open: true });
	await vi.waitFor(() => {
		expect(screen.queryByRole('alert')).not.toBeInTheDocument();
	});
});
