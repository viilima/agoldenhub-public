// What shows around the page: the tab, the toast.
import { ToastState } from '@agoldenhub/svelte-components';

export const TABS = ['find', 'hist', 'set'] as const;
export type Tab = (typeof TABS)[number];

class Tabs {
	current = $state<Tab>('find');

	show(tab: Tab): void {
		this.current = tab;
		if (tab !== 'find') window.scrollTo(0, 0);
	}
}

export const tabs = new Tabs();
export const toast = new ToastState();
