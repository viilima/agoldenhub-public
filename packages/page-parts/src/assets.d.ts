// An imported image is its URL; each page's build inlines it as a data: URI.
declare module '*.png' {
	const src: string;
	export default src;
}
