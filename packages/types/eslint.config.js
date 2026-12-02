import { base, ts } from '@agoldenhub/eslint-config';

export default ts.config({ ignores: ['dist/'] }, ...base(import.meta.dirname));
