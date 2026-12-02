// This device's side of the finder page: the Windows / Linux app (window.HUBW), through the transport every aGolden
// page shares (@agoldenhub/page). There is no Android app. The calls: docs/host-bridge.md.
import { isFrench, hostBridge } from '@agoldenhub/page';

/** what every call says in a plain browser */
export const NO_HOST = isFrench
	? "Ouvrez ceci dans l'app aGoldenFinder."
	: 'Open this inside the aGoldenFinder app.';

export const { call } = hostBridge({
	desktop: () => window.HUBW,
	android: () => undefined,
	noHost: NO_HOST
});

/** in the Windows / Linux app, not a plain browser */
export const hasHost = (): boolean => !!window.HUBW;
