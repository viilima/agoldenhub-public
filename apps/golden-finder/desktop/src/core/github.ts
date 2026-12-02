// How this app asks GitHub: its name in the User-Agent, and the token CI writes into the app's own folder
// (update-config.json, { token }), when there is one: without it GitHub answers 60 times an hour.
import path from 'node:path';
import { app } from 'electron';
import { asString, prop } from '@agoldenhub/types';
import { APP_NAME, LNX, readJson } from '../base/index.js';

let token: Promise<string> | null = null;
const loadToken = (): Promise<string> =>
	(token ||= readJson(path.join(app.getAppPath(), 'update-config.json')).then(
		(j) => asString(prop(j, 'token')),
		() => ''
	));

/** the headers for GitHub's API (`accept` for a download) */
export async function ghHeaders(
	accept = 'application/vnd.github+json'
): Promise<Record<string, string>> {
	const t = await loadToken();
	return {
		Accept: accept,
		...(t ? { Authorization: `Bearer ${t}` } : {}),
		'User-Agent': `${APP_NAME}-${LNX ? 'Linux' : 'Windows'}`,
		'X-GitHub-Api-Version': '2022-11-28'
	};
}
