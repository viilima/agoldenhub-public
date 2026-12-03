// What a found copy's buttons do with its address: open it in the browser, copy it. Through the desktop app; in a plain
// browser, the browser's own (a new tab, the clipboard).
import { call, hasHost } from '#lib/bridge.js';
import { toast } from '#lib/state/index.js';
import { linkTexts } from './links-texts.js';

export async function openUrl(url: string): Promise<void> {
	if (!hasHost()) {
		window.open(url, '_blank', 'noopener');
		return;
	}
	await call('openUrl', { url }).catch(() => undefined);
}

export async function copyLink(url: string): Promise<void> {
	try {
		if (hasHost()) await call('copyText', { text: url });
		else await navigator.clipboard.writeText(url);
		toast.show(linkTexts.copied);
	} catch {
		toast.show(linkTexts.notCopied);
	}
}
