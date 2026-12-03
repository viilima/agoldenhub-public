// The way in to this folder from outside it. Operating-system concerns, all of them the kit's
// (@agoldenhub/desktop-kit/platform): one copy at a time, this app's own file, its own folder, start at sign-in.
export {
	claim,
	clean,
	homeDir,
	setupHome,
	startAtSignIn,
	startsAtSignIn
} from '@agoldenhub/desktop-kit/platform';

/** this app's own file (the portable .exe or the AppImage; a built, unzipped .exe too), '' when run from source */
export { ownFile } from '@agoldenhub/desktop-kit/platform';

/** the downloaded file itself (what an update replaces), '' when there is none: never a built, unzipped copy */
export { file as portableFile } from '@agoldenhub/desktop-kit/platform';
