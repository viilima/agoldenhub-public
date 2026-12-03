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
/**
 * How long GitHub asked to wait before asking again (its Retry-After header: seconds, or an HTTP date), in ms; null when
 * it didn't say (or said something that isn't a time).
 */
export function retryAfterMs(res: Response, now = Date.now()): number | null {
	const v = res.headers.get('retry-after')?.trim();
	if (!v) return null;
	if (/^\d+$/.test(v)) return Number(v) * 1000;
	const at = Date.parse(v);
	return Number.isNaN(at) ? null : Math.max(0, at - now);
}

export function failMessage(res: Response): string {
	const left = res.headers.get('x-ratelimit-remaining');
	const wait = retryAfterMs(res);
	// GitHub's other limit (too many asks at once): it says how long to wait, with requests still left this hour
	if ((res.status === 403 || res.status === 429) && wait !== null && left !== '0') {
		const mins = Math.max(1, Math.ceil(wait / 60000));
		return `GitHub asked to wait a moment: try again in ${mins} min.`;
	}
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

/** a release's file for this computer, as the update check needs it */
export interface ReleaseFile {
	/** the release's version, without a leading v */
	version: string;
	/** the asset's API URL ('' when the release has no file of that name) */
	url: string;
	size: number;
	/** its SHA-256 as GitHub lists it (lower-case hex), '' when GitHub gave none */
	sha: string;
}
/** the file named `asset` in a release */
export function releaseFile(rel: GhRelease, asset: string): ReleaseFile {
	const a = rel.assets.find((x) => x.name === asset);
	return {
		version: rel.tag_name.replace(/^v/, ''),
		url: a?.url ?? '',
		size: a?.size ?? 0,
		sha: a?.digest ? a.digest.replace(/^sha256:/, '').toLowerCase() : ''
	};
}

/**
 * The headers for GitHub's API: `accept` (a download asks for application/octet-stream), the token when there is one
 * (without it GitHub answers 60 times an hour), the app in the User-Agent, and the API version.
 */
export function githubHeaders(
	userAgent: string,
	token: string,
	accept = 'application/vnd.github+json'
): Record<string, string> {
	return {
		Accept: accept,
		...(token ? { Authorization: `Bearer ${token}` } : {}),
		'User-Agent': userAgent,
		'X-GitHub-Api-Version': '2022-11-28'
	};
}

/** how a request goes out: the global fetch, or Electron's net.fetch (the system's proxy settings) */
export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

/** GET api.github.com/repos/<repo>/<apiPath> (repo: owner/name) with `headers`, 15 s at most */
export function githubGet(
	repo: string,
	apiPath: string,
	headers: Record<string, string>,
	fetcher: Fetcher = (url, init) => fetch(url, init)
): Promise<Response> {
	return fetcher(`https://api.github.com/repos/${repo}/${apiPath}`, {
		headers,
		signal: AbortSignal.timeout(15000)
	});
}

/**
 * Asks GitHub for `repo`'s newest release (owner/name) and its file `asset`. `status` is GitHub's answer (the file only
 * when it is 200). Rejects only when GitHub can't be reached (15 s at most).
 */
export async function latestRelease(
	repo: string,
	asset: string,
	headers: Record<string, string>
): Promise<{ status: number; file: ReleaseFile | null }> {
	const res = await githubGet(repo, 'releases/latest', {
		Accept: 'application/vnd.github+json',
		...headers
	});
	if (!res.ok) return { status: res.status, file: null };
	return { status: res.status, file: releaseFile(asRelease(await res.json()), asset) };
}
