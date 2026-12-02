// This device's side of the noise page: the Windows / Linux app (window.HUBW) or the Android app (window.HUBA), through
// the transport every aGolden page shares (@agoldenhub/page). The calls: docs/host-bridge.md.
import { hostBridge } from '@agoldenhub/page';

export const NO_HOST = 'Open this inside the aGoldenNoise app.';

export const { call, callRecord, onCallDone } = hostBridge({
	desktop: () => window.HUBW,
	android: () => window.HUBA,
	noHost: NO_HOST
});

/** in the Windows / Linux app or the Android app, not a plain browser */
export const hasHost = (): boolean => !!(window.HUBW || window.HUBA);
