// The page's language: French when <html lang> says so (the hosts set it), English otherwise. Read once, when the
// page loads; each feature's texts.ts picks its words with it.
export const isFrench = /^fr/i.test(document.documentElement.lang || '');
