// What shows around the page: the tab, the toast.
import { ToastState } from '@agoldenhub/svelte-components';

export type Tab = 'main' | 'set';

class Tabs {
	current = $state<Tab>('main');

	show(tab: Tab): void {
		this.current = tab;
		if (tab === 'set') window.scrollTo(0, 0);
	}
}

export const tabs = new Tabs();
export const toast = new ToastState();
