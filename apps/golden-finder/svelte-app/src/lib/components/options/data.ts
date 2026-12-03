// The search engines, how far a search looks, and the settings' defaults: data only. The released app's values.

/** where the settings are kept (the released app's key: "agoldenfinder" + ":opt") */
export const OPTIONS_KEY = 'agoldenfinder:opt';

export const ENGINE_IDS = ['yandex', 'google', 'bing', 'tineye', 'saucenao', 'iqdb'] as const;
export type EngineId = (typeof ENGINE_IDS)[number];

export const DEPTH_IDS = ['quick', 'normal', 'deep'] as const;
export type DepthId = (typeof DEPTH_IDS)[number];

export interface Depth {
	/** pictures checked at most */
	readonly imgs: number;
	/** pages opened at most (with "Look inside the pages") */
	readonly pages: number;
	/** pictures taken from each page */
	readonly per: number;
}
export const DEPTHS = {
	quick: { imgs: 70, pages: 8, per: 8 },
	normal: { imgs: 240, pages: 30, per: 12 },
	deep: { imgs: 700, pages: 90, per: 20 }
} as const satisfies Record<DepthId, Depth>;

export const SORTS = ['size', 'match'] as const;
export type Sort = (typeof SORTS)[number];

/** what a search does, all off at first (as in every aGolden app) */
export interface Options {
	/** Look inside the pages that show it */
	pages: boolean;
	/** Include cropped and edited matches */
	loose: boolean;
	/** Show smaller copies too */
	small: boolean;
	/** Start searching right away */
	auto: boolean;
	/** Save the best one by itself when the search ends */
	save: boolean;
	/** Keep a history of my searches */
	hist: boolean;
	depth: DepthId;
	sort: Sort;
	/** the engines switched on: none at first */
	eng: Record<EngineId, boolean>;
}

export const DEFAULT_OPTIONS: Options = {
	pages: false,
	loose: false,
	small: false,
	auto: false,
	save: false,
	hist: false,
	depth: 'normal',
	sort: 'size',
	eng: { yandex: false, google: false, bing: false, tineye: false, saucenao: false, iqdb: false }
};

/** the switches of Options, in the order Settings shows them */
export const SWITCHES = ['pages', 'loose', 'small', 'auto'] as const;
export type Switch = (typeof SWITCHES)[number] | 'save' | 'hist';
