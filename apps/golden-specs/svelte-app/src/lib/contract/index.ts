// The shapes the specs page and its hosts share. The desktop main process imports them type-only
// (`import type { WireReport } from '@agoldenhub/golden-specs-svelte-app/contract'`), so nothing here runs there.
export {
	type Detail,
	type Device,
	type Field,
	ICON_NAMES,
	type IconName,
	type Part,
	parseReport,
	type Report,
	type Section,
	type WireReport
} from './report.js';
