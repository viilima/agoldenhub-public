// Reading a file the user picked (an <input type="file">) into text a page can keep in its storage.

/** the file as a data: URL, or null when it can't be read */
export function readAsDataUrl(file: Blob): Promise<string | null> {
	return new Promise((resolve) => {
		try {
			const reader = new FileReader();
			reader.onload = () => {
				resolve(typeof reader.result === 'string' ? reader.result : null);
			};
			reader.onerror = () => {
				resolve(null);
			};
			reader.readAsDataURL(file);
		} catch {
			resolve(null);
		}
	});
}
