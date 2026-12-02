import { base, svelte, ts } from '@agoldenhub/eslint-config';

export default ts.config(...base(import.meta.dirname), ...svelte());
