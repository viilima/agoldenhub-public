// What shows over or around the page: the tab, the toast.
import { ToastState } from '@agoldenhub/svelte-components';

export type Tab = 'make' | 'set';

class Tabs {
	current = $state<Tab>('make');

	show(tab: Tab): void {
		this.current = tab;
		if (tab === 'set') window.scrollTo(0, 0);
	}
}

export const tabs = new Tabs();
export const toast = new ToastState();
