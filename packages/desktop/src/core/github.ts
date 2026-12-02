import { net } from 'electron';
import { asString, errorMessage, errorName, isRecord, OSN, sleep, state } from '../base/index.js';
import type { Latest } from '../base/index.js';
import { APPS } from './catalog.js';
import { D, save } from './settings.js';
import { assetOf } from './locations.js';
/** whose repos a catalog `repo` without an owner is under (github.com/<OWNER>/<repo>) */
const OWNER = 'SirGoldenTaco';
/** a catalog `repo` ("name" or "owner/name") as "owner/name"; anything else is refused, so it can't change the URL's path */
export function repoSlug(repo: string): string {
	if (!/^(?:[\w-][\w.-]*\/)?[\w-][\w.-]*$/.test(repo))
		throw new Error('That is not a GitHub repo.');
	return repo.includes('/') ? repo : `${OWNER}/${repo}`;
}
/** how old GitHub's answers may get before a background check asks again */
export const CHECK_EVERY = 3 * 3600 * 1000;
const gh = (accept: string): Record<string, string> => ({
	Accept: accept,
	...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
	'User-Agent': `aGoldenHub-${OSN}`,
	'X-GitHub-Api-Version': '2022-11-28'
});
/** GET api.github.com/repos/<owner>/<repo>/<path> as JSON (15 s limit); `extra` adds request headers */
export const ghFetch = (
	repo: string,
	path: string,
	extra?: Record<string, string>
): Promise<Response> =>
	net.fetch(`https://api.github.com/repos/${repoSlug(repo)}/${path}`, {
		headers: { ...gh('application/vnd.github+json'), ...extra },
		signal: AbortSignal.timeout(15000)
	});

/** the parts of GitHub's "latest release" answer that are used */
interface GhAsset {
	name: string;
	url: string;
	size: number;
	digest?: string;
}
interface GhRelease {
	tag_name: string;
	assets: GhAsset[];
}
const isAsset = (v: unknown): v is GhAsset =>
	isRecord(v) &&
	typeof v.name === 'string' &&
	typeof v.url === 'string' &&
	typeof v.size === 'number' &&
	(v.digest === undefined || typeof v.digest === 'string');
// GitHub's answer is not ours: an answer that isn't an object is refused, assets of another shape are skipped
const asRelease = (v: unknown): GhRelease => {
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
function failMessage(res: Response): string {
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

let latestBusy: Promise<void> | null = null;
function fetchLatest(): Promise<void> {
	return (
		latestBusy ||
		(latestBusy = fetchLatestNow().finally(() => {
			latestBusy = null;
		}))
	);
}
async function fetchLatestNow(): Promise<void> {
	await Promise.all(
		APPS.filter((a) => a.source !== 'self').map(async (a) => {
			try {
				// a slow or dropped answer is asked for once more before this app is marked "couldn't reach GitHub"
				// "If-None-Match": when nothing changed GitHub answers 304 with no body (faster, and doesn't use up the hourly limit)
				const prev: Latest = D.latest[a.key] || {};
				const ask = (): Promise<Response> =>
					ghFetch(
						a.repo,
						'releases/latest',
						prev.etag &&
							prev.version &&
							prev.url &&
							a.win &&
							prev.asset === assetOf(a) &&
							prev.sha !== undefined
							? { 'If-None-Match': prev.etag }
							: {}
					);
				let res: Response;
				try {
					res = await ask();
					if (res.status >= 500 || res.status === 429) throw new TypeError('retry');
				} catch (e) {
					if (errorName(e) !== 'TimeoutError' && errorName(e) !== 'TypeError') throw e;
					await sleep(1200);
					res = await ask();
				}
				if (res.status === 304) {
					const kept = Object.assign({}, prev, { at: Date.now() });
					delete kept.error;
					D.latest[a.key] = kept;
					return;
				}
				if (!res.ok) throw new Error(failMessage(res));
				const rel = asRelease(await res.json());
				const asset = a.win && rel.assets.find((x) => x.name === assetOf(a));
				// asset: which file name this answer was for. The answer GitHub said was unchanged ("304") was reused even after the
				// apps' Windows file names changed, so it kept "no Windows file" for the new names: it's only reused for the same name now.
				D.latest[a.key] = {
					version: rel.tag_name.replace(/^v/, ''),
					url: asset ? asset.url : '',
					size: asset ? asset.size : 0,
					sha: asset && asset.digest ? asset.digest.replace(/^sha256:/, '').toLowerCase() : '',
					at: Date.now(),
					etag: res.headers.get('etag') || '',
					asset: assetOf(a)
				};
			} catch (e) {
				D.latest[a.key] = Object.assign({}, D.latest[a.key], {
					error:
						errorName(e) === 'TimeoutError' || errorName(e) === 'TypeError'
							? "Couldn't reach GitHub."
							: errorMessage(e)
				});
				return;
			}
			const entry = D.latest[a.key];
			if (entry) delete entry.error;
		})
	);
	D.checkedAt = Date.now();
	await save();
}

export { failMessage, fetchLatest, gh, latestBusy };
