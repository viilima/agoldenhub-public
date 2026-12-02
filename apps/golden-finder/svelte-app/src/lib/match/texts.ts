import { isFrench } from '@agoldenhub/page';
import type { SizeUnits } from './results.js';

export const UNITS_EN: SizeUnits = { b: 'B', kb: 'KB', mb: 'MB', gb: 'GB', mp: 'MP', decimal: '.' };
export const UNITS_FR: SizeUnits = {
	b: 'o',
	kb: 'Ko',
	mb: 'Mo',
	gb: 'Go',
	mp: 'Mpx',
	decimal: ','
};

/** the unit words sizes and megapixels are shown with */
export const units = isFrench ? UNITS_FR : UNITS_EN;
