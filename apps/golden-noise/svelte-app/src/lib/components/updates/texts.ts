// The words of the update line (@agoldenhub/i18n messages `noise_updates_*`), read once when the page loads.
import { m } from '@agoldenhub/i18n';

/** what an update can fail with that has its own words (the host's codes, and the page's own) */
export type UpdateErrorCode =
	'no-token' | 'network' | 'permission' | 'not-portable' | 'no-asset' | 'write';

export const texts = {
	checkOnOpen: m.noise_updates_checkOnOpen(),
	checkOnOpenWhy: m.noise_updates_checkOnOpenWhy(),
	checking: m.noise_updates_checking(),
	pull: m.noise_updates_pull(),
	release: m.noise_updates_release(),
	/** the name bar's button while it checks, then how it went */
	buttonBusy: m.noise_updates_buttonBusy(),
	buttonUpToDate: m.noise_updates_buttonUpToDate(),
	buttonFailed: m.noise_updates_buttonFailed(),
	/** the line at the bottom of the page */
	footer: (v: string) => m.noise_updates_footer({ v }),
	footerAndroid: (v: string) => m.noise_updates_footerAndroid({ v }),
	footerWeb: m.noise_updates_footerWeb(),
	upToDate: (v: string) => m.noise_updates_upToDate({ v }),
	updateTo: (v: string) => m.noise_updates_updateTo({ v }),
	downloading: m.noise_updates_downloading(),
	downloadingPct: (pct: number) => m.noise_updates_downloadingPct({ pct }),
	restarting: m.noise_updates_restarting(),
	androidInstall: m.noise_updates_androidInstall(),
	noUpdate: m.noise_updates_noUpdate(),
	errors: {
		'no-token': m.noise_updates_errors_nomtoken(),
		network: m.noise_updates_errors_network(),
		permission: m.noise_updates_errors_permission(),
		'not-portable': m.noise_updates_errors_notmportable(),
		'no-asset': m.noise_updates_errors_nomasset(),
		write: m.noise_updates_errors_write()
	} satisfies Record<UpdateErrorCode, string>,
	failed: (code: string) => m.noise_updates_failed({ code })
};
