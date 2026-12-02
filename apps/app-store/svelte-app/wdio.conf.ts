// End-to-end tests: the built page (build/index.html, the file both hosts load) in real browsers through WebdriverIO,
// with a fake desktop host (tests/e2e/host.ts). WebDriver is a W3C standard, so the same specs drive any installed
// browser: Chrome and Firefox here. docs: README.md#end-to-end-tests
import { fileURLToPath } from 'node:url';

/** which browsers to run, comma-separated: `chrome`, `firefox`, `msedge`, `safari` (default: chrome,firefox) */
const browsers = (process.env.E2E_BROWSERS ?? 'chrome,firefox')
	.split(',')
	.map((name) => name.trim());

/** headless where the browser has a headless mode (Safari has none) */
const capability = (browserName: string): WebdriverIO.Capabilities => {
	switch (browserName) {
		case 'chrome':
			return {
				browserName,
				// a fixed language: the page is French under a French browser
				'goog:chromeOptions': {
					args: ['headless=new', 'disable-gpu', 'lang=en-US', 'window-size=420,900']
				}
			};
		case 'msedge':
			return {
				browserName,
				'ms:edgeOptions': {
					args: ['headless=new', 'disable-gpu', 'lang=en-US', 'window-size=420,900']
				}
			};
		case 'firefox':
			return {
				browserName,
				'moz:firefoxOptions': {
					args: ['-headless', '-width=420', '-height=900'],
					prefs: { 'intl.accept_languages': 'en-US' }
				}
			};
		default:
			return { browserName };
	}
};

/** the page under test, as the desktop app and the Android WebView open it: a file, not a server */
export const PAGE_URL = new URL('./build/index.html', import.meta.url).href;

export const config: WebdriverIO.Config = {
	runner: 'local',
	tsConfigPath: fileURLToPath(new URL('./tests/e2e/tsconfig.json', import.meta.url)),
	specs: ['./tests/e2e/**/*.e2e.ts'],
	// one browser at a time: run side by side, headless Chrome sometimes loses localStorage across a reload
	maxInstances: 1,
	capabilities: browsers.map(capability),
	logLevel: 'warn',
	waitforTimeout: 5000,
	framework: 'mocha',
	reporters: ['spec'],
	mochaOpts: { ui: 'bdd', timeout: 30000 }
};
