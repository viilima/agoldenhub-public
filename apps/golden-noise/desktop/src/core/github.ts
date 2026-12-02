// How this app asks GitHub: its name in the User-Agent, and the token CI writes into the app's own folder
// (update-config.json, { token }), when there is one (the kit's githubHeaders).
import path from 'node:path';
import { app } from 'electron';
import { githubHeaders } from '@agoldenhub/desktop-kit/core';
import { APP_NAME, LNX } from '../base/index.js';

/** the headers for GitHub's API (`accept` for a download) */
export const ghHeaders = githubHeaders(`${APP_NAME}-${LNX ? 'Linux' : 'Windows'}`, () =>
	path.join(app.getAppPath(), 'update-config.json')
);
