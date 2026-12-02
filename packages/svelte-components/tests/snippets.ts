// Snippet props for components rendered straight from a test (no wrapper .svelte file needed)
import { createRawSnippet, type Snippet } from 'svelte';

/** a snippet that renders this one element's HTML (a snippet must render exactly one root element) */
export const html = (markup: string): Snippet => createRawSnippet(() => ({ render: () => markup }));

/** a snippet that renders the text in a <span> */
export const text = (words: string): Snippet => html(`<span>${words}</span>`);
