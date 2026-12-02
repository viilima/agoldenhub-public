// The way in to this folder from outside it. Operating-system concerns, all of them the kit's
// (@agoldenhub/desktop-kit/platform; one copy at a time and start at sign-in run inside the kit's startApp()): this
// app's own file and its own folder.

export { clean, homeDir } from '@agoldenhub/desktop-kit/platform';

/** the downloaded file itself (what an update replaces), '' when there is none: never a built, unzipped copy */
export { file as portableFile } from '@agoldenhub/desktop-kit/platform';
