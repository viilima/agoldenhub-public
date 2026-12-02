// The page's language: French when the host opens it with <html lang="fr…">, English otherwise.
export const isFrench = /^fr/i.test(document.documentElement.lang || '');
