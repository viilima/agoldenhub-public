// jsdom (31) has <dialog> but no showModal(), show() or close(). Imported from a test setup file, this adds just what
// Modal relies on, the way Chromium does it: open sets `open` and moves the focus to the first focusable element (an
// `autofocus` one first); Escape fires a cancelable `cancel` on the top open modal and closes it unless prevented,
// even when a listener stopped the keydown (Chromium's close watcher does not care); close() gives the focus back to
// what had it before and fires `close` (after the current task, as Chromium does). It cannot make the page inert or
// trap Tab: the e2e tests check those in real browsers. Not exported from the package's index: tests only.

const FOCUSABLE =
	'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const modals: HTMLDialogElement[] = [];
const before = new WeakMap<HTMLDialogElement, Element | null>();

function open(dialog: HTMLDialogElement, modal: boolean): void {
	if (dialog.open) return;
	before.set(dialog, document.activeElement);
	dialog.setAttribute('open', '');
	if (modal) modals.push(dialog);
	const target =
		dialog.querySelector<HTMLElement>('[autofocus]') ??
		dialog.querySelector<HTMLElement>(FOCUSABLE);
	target?.focus();
}

function topModal(): HTMLDialogElement | undefined {
	for (let i = modals.length - 1; i >= 0; i--) {
		const dialog = modals[i];
		if (dialog?.open && dialog.isConnected) return dialog;
	}
	return undefined;
}

if (typeof (HTMLDialogElement.prototype.showModal as unknown) !== 'function') {
	HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
		open(this, true);
	};
	HTMLDialogElement.prototype.show = function (this: HTMLDialogElement) {
		open(this, false);
	};
	HTMLDialogElement.prototype.close = function (this: HTMLDialogElement, returnValue?: string) {
		if (!this.open) return;
		this.removeAttribute('open');
		if (returnValue !== undefined) this.returnValue = returnValue;
		const at = modals.indexOf(this);
		if (at >= 0) modals.splice(at, 1);
		const previous = before.get(this);
		if (this.contains(document.activeElement) && previous instanceof HTMLElement) previous.focus();
		setTimeout(() => this.dispatchEvent(new Event('close')));
	};
	// capture: sees the key even if a listener stops it; the microtask runs once its dispatch has finished
	window.addEventListener(
		'keydown',
		(event) => {
			if (event.key !== 'Escape') return;
			queueMicrotask(() => {
				const dialog = topModal();
				if (event.defaultPrevented || !dialog) return;
				if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close();
			});
		},
		true
	);
}
