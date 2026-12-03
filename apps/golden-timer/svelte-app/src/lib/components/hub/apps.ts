// The other aGolden apps Settings → aGoldenHub and the bar show (HubCard, HubBar from @agoldenhub/svelte-components):
// aGoldenHub's catalog.json, read at build time; aGoldenHub itself and this app (`flipfuse`) are left out.
import { otherApps } from '@agoldenhub/page';
import catalog from '@agoldenhub/app-store-svelte-app/catalog.json';

export const OTHER_APPS = otherApps(catalog, ['flipfuse', 'hub']);
