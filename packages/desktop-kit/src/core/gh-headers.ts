// How an aGolden app asks GitHub: its name and system in the User-Agent, and the token CI writes into the app's own
// folder (update-config.json, { token }), when there is one: without it GitHub answers 60 times an hour. Moved from
// aGoldenNoise's main process.
import path from 'node:path';
import { app } from 'electron';
import { asString, LNX, prop, readJson } from '../base/index.js';

/** `headers(accept?)` for GitHub's API (`accept` for a download); the token is read once, on first use */
export function githubHeaders(
	appName: string
): (accept?: string) => Promise<Record<string, string>> {
	let token: Promise<string> | null = null;
	const loadToken = (): Promise<string> =>
		(token ||= readJson(path.join(app.getAppPath(), 'update-config.json')).then(
			(j) => asString(prop(j, 'token')),
			() => ''
		));
	return async (accept = 'application/vnd.github+json') => {
		const t = await loadToken();
		return {
			Accept: accept,
			...(t ? { Authorization: `Bearer ${t}` } : {}),
			'User-Agent': `${appName}-${LNX ? 'Linux' : 'Windows'}`,
			'X-GitHub-Api-Version': '2022-11-28'
		};
	};
}
