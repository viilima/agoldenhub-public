// This device's side of the timer page: the Android app (window.HUBA) or the Windows / Linux app (window.HUBW), through
// the transport every aGolden page shares (@agoldenhub/page). The timer's hosts use the hub's bridge names.
import { hostBridge } from '@agoldenhub/page';

export const { call, callRecord, onCallDone } = hostBridge({
	desktop: () => window.HUBW,
	android: () => window.HUBA,
	noHost: 'Open this inside the aGoldenTimer app.'
});
