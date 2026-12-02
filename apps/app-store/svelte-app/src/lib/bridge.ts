// This device's side of the page: the Android app (window.HUBA) or the Windows / Linux app (window.HUBW).
import { asString, errorMessage, isRecord, prop } from '@agoldenhub/types';

interface Waiting {
	resolve: (answer: unknown) => void;
	reject: (error: Error) => void;
}

let nextCallId = 0;
const waiting: Record<number, Waiting | undefined> = {};

/** window.hubDone: the Android app's answer to call number `id` */
export function onCallDone(id: number, ok: boolean, text: string): void {
	const call = waiting[id];
	if (!call) return;
	delete waiting[id];
	let answer: unknown = {};
	try {
		answer = JSON.parse(text || '{}');
	} catch {}
	if (ok) call.resolve(answer);
	else call.reject(new Error(asString(prop(answer, 'error')) || 'Something went wrong.'));
}

/** Asks the app to do something. What comes back is for the caller to look at: nothing is known about it here. */
export function call(name: string, args?: Record<string, unknown>): Promise<unknown> {
	const host = window.HUBW;
	if (host)
		return host.call(name, args || {}).then((answer) => {
			if (isRecord(answer) && answer.error) throw new Error(errorMessage(answer.error));
			return answer || {};
		});
	const android = window.HUBA;
	if (android)
		return new Promise((resolve, reject) => {
			const id = ++nextCallId;
			waiting[id] = { resolve, reject };
			android.call(name, JSON.stringify(args || {}), id);
		});
	return Promise.reject(new Error('Open this inside the aGoldenHub app.'));
}

/** `call` for the answers that are an object (nearly all of them): anything else counts as an empty one */
export async function callRecord(
	name: string,
	args?: Record<string, unknown>
): Promise<Record<string, unknown>> {
	const answer = await call(name, args);
	return isRecord(answer) ? answer : {};
}
