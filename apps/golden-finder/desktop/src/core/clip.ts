/* The clipboard, with Electron 44+'s API (read() items and promises; readImage and writeImage are gone): what the
 * page pastes (clip) and the text it copies (copyText). */
import { clipboard, nativeImage } from 'electron';

export type ClipAnswer = { image: string } | { text: string } | Record<string, never>;

/** a picture on the clipboard as a PNG data URL, '' when there is none */
async function clipImage(): Promise<string> {
	for (const item of await clipboard.read()) {
		const type = item.types.find((t) => /^image\//i.test(t));
		if (!type) continue;
		const blob = await item.getType(type);
		if (!('arrayBuffer' in blob)) continue;
		const img = nativeImage.createFromBuffer(Buffer.from(await blob.arrayBuffer()));
		if (!img.isEmpty()) return img.toDataURL();
	}
	return '';
}

/** clip: the picture on the clipboard, else its text; {} when it can't be read */
export async function readClip(): Promise<ClipAnswer> {
	try {
		const image = await clipImage();
		return image ? { image } : { text: await clipboard.readText() };
	} catch {
		return {};
	}
}

/** copyText */
export async function copyText(text: string): Promise<Record<string, never>> {
	await clipboard.writeText(text);
	return {};
}
