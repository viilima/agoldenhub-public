// Apps | Settings: which of the two screens shows. Both stay on the page (the one that is not shown is hidden), so
// what is typed or scrolled in one is still there when you come back.
export type Tab = 'apps' | 'set';

class Tabs {
	current = $state<Tab>('apps');

	show(tab: Tab): void {
		if (tab === 'set') scrollTo(0, 0);
		this.current = tab;
	}
}

export const tabs = new Tabs();
