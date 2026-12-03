// A search's queue: the pictures and pages waiting, each address once, and the copies already listed. Plain (not
// shown on screen): Run keeps what is shown.
import { PAGES_SEEN_MAX, SEEN_MAX } from './data.js';
import { type ImageJob, nextKind, type PageJob, type QueueView, topIndex } from './model.js';

export type Job = { readonly image: ImageJob } | { readonly page: PageJob };

export class Queue {
	readonly #images: ImageJob[] = [];
	readonly #pages: PageJob[] = [];
	readonly #seen = new Set<string>();
	readonly #seenPages = new Set<string>();
	readonly #keys = new Set<string>();

	/** pictures waiting */
	get images(): number {
		return this.#images.length;
	}

	/** pages waiting */
	get pages(): number {
		return this.#pages.length;
	}

	/** Queues a picture, once per address (up to SEEN_MAX). */
	addImage(job: ImageJob): void {
		if (this.#seen.has(job.url) || this.#seen.size >= SEEN_MAX) return;
		this.#seen.add(job.url);
		this.#images.push(job);
	}

	/** Queues a page, once per page (up to PAGES_SEEN_MAX); false when it was not new. */
	addPage(job: PageJob): boolean {
		if (this.#seenPages.has(job.key) || this.#seenPages.size >= PAGES_SEEN_MAX) return false;
		this.#seenPages.add(job.key);
		this.#pages.push(job);
		return true;
	}

	/** The next job, or null: the surest picture first, then the oldest page. */
	take(view: Omit<QueueView, 'images' | 'pages'>): Job | null {
		const kind = nextKind({ ...view, images: this.images, pages: this.pages });
		if (kind === 'image') {
			const [image] = this.#images.splice(topIndex(this.#images), 1);
			return image ? { image } : null;
		}
		const page = kind === 'page' ? this.#pages.shift() : undefined;
		return page ? { page } : null;
	}

	/** First time this copy (by its size and file length) is listed? */
	isNewCopy(key: string): boolean {
		if (this.#keys.has(key)) return false;
		this.#keys.add(key);
		return true;
	}
}
