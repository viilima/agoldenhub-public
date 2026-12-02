import { updatesTexts } from '@agoldenhub/svelte-components';
import { isFrench } from '#lib/state/index.js';

/** the Updates card's words (@agoldenhub/svelte-components) in the page's language */
export const updatesWords = updatesTexts(isFrench);

/** the Updates card's heading, which is also the name of its screen in the start setup */
export const updatesHeading = updatesWords.heading;
