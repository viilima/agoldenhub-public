// The desktop app's side of the page, faked in the browser: window.HUBW answers each host call from a table set up
// by the test, and remembers the calls. It goes in as an init script, so it is there before the page's own script runs.
import { browser } from '@wdio/globals';
import { PAGE_URL } from '../../wdio.conf.js';

/** what each host call answers, by call name; a name without one answers {} */
export type Answers = Partial<Record<string, unknown>>;

interface Call {
	name: string;
	args: Record<string, unknown>;
}

/** the page's window, with what the fake host adds to it */
interface FakeHostWindow {
	HUBW?: { call: (name: string, args: Record<string, unknown>) => Promise<unknown> };
	e2eCalls?: Call[];
}

let removeHost: (() => Promise<void>) | undefined;

/** Opens the page with a fresh device (nothing stored but "start setup done") and a desktop host answering `answers`. */
export async function openHub(answers: Answers): Promise<void> {
	await removeHost?.();
	const script = await browser.addInitScript((json: string) => {
		const table = JSON.parse(json) as Partial<Record<string, unknown>>;
		const page = window as FakeHostWindow;
		const calls: Call[] = [];
		page.e2eCalls = calls;
		page.HUBW = {
			call: (name, args) => {
				calls.push({ name, args });
				return Promise.resolve(table[name] ?? {});
			}
		};
		// the start setup would cover the screen
		localStorage.setItem('ag-setup-done', '1');
	}, JSON.stringify(answers));
	removeHost = () => script.remove();
	await browser.url(PAGE_URL);
	// what an earlier test stored (the theme, the list from last time) must not carry over
	await browser.execute(() => {
		localStorage.clear();
		localStorage.setItem('ag-setup-done', '1');
	});
	await browser.refresh();
}

/** the names of the host calls the page made since it was last loaded, in order */
export async function hostCalls(): Promise<string[]> {
	return browser.execute(() =>
		((window as FakeHostWindow).e2eCalls ?? []).map((call) => call.name)
	);
}
