// GitHub's "latest release" answer, narrowed (it is not ours), and what a refused answer means for the person.
import { asString, isRecord } from '../base/index.js';

/** the parts of GitHub's "latest release" answer that are used */
export interface GhAsset {
	name: string;
	url: string;
	size: number;
	digest?: string;
}
export interface GhRelease {
	tag_name: string;
	assets: GhAsset[];
}
export const isAsset = (v: unknown): v is GhAsset =>
	isRecord(v) &&
	typeof v.name === 'string' &&
	typeof v.url === 'string' &&
	typeof v.size === 'number' &&
	(v.digest === undefined || typeof v.digest === 'string');
// GitHub's answer is not ours: an answer that isn't an object is refused, assets of another shape are skipped
export const asRelease = (v: unknown): GhRelease => {
	if (!isRecord(v)) throw new Error('GitHub gave an answer that is not a release.');
	return {
		tag_name: asString(v.tag_name),
		assets: Array.isArray(v.assets) ? v.assets.filter(isAsset) : []
	};
};

/**
 * What a refused answer means for the person. GitHub limits how often it is asked (60 times an hour without a token): it
 * then answers 403 or 429 with no requests left, which is not the same as an app without releases.
 */
export function failMessage(res: Response): string {
	const left = res.headers.get('x-ratelimit-remaining');
	if ((res.status === 403 || res.status === 429) && left === '0') {
		const reset = Number(res.headers.get('x-ratelimit-reset'));
		const mins = reset ? Math.max(1, Math.ceil((reset * 1000 - Date.now()) / 60000)) : 0;
		return mins
			? `GitHub's hourly limit is used up: try again in ${mins} min.`
			: "GitHub's hourly limit is used up: try again later.";
	}
	if (res.status === 404 || res.status === 401 || res.status === 403)
		return "GitHub couldn't find this app's releases.";
	return `GitHub answered ${res.status}`;
}
