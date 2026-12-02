// The words of My speakers and Settings → Speakers (@agoldenhub/i18n messages `noise_speakers_*`), read once when the
// page loads.
import { m } from '@agoldenhub/i18n';
import type { ClaudeErrorCode } from '@agoldenhub/page';
import type { LimitedKey } from './presets.js';
import type { Speaker } from './saved.js';

type Confidence = NonNullable<Speaker['confidence']>;
/** why Claude gave no answer, other than an HTTP status (claudeFailed / claudeReason) */
type ClaudeWordedCode = Exclude<ClaudeErrorCode, `http:${number}`>;

export const texts = {
	heading: m.noise_speakers_heading(),
	intro: m.noise_speakers_intro(),
	namePlaceholder: m.noise_speakers_namePlaceholder(),
	lookUp: m.noise_speakers_lookUp(),
	byHand: m.noise_speakers_byHand(),
	byHandWhy: m.noise_speakers_byHandWhy(),
	typeFirst: m.noise_speakers_typeFirst(),
	added: m.noise_speakers_added(),
	needKey: m.noise_speakers_needKey(),
	looking: (name: string) => m.noise_speakers_looking({ name }),
	found: (name: string) => m.noise_speakers_found({ name }),
	unreadable: m.noise_speakers_unreadable(),
	claudeErrors: {
		'no-key': m.noise_speakers_claudeErrors_noKey(),
		offline: m.noise_speakers_claudeErrors_offline(),
		'bad-key': m.noise_speakers_claudeErrors_badKey(),
		busy: m.noise_speakers_claudeErrors_busy(),
		unreadable: m.noise_speakers_claudeErrors_unreadable()
	} satisfies Record<ClaudeWordedCode, string>,
	/** another HTTP status, with no reason given */
	claudeFailed: (status: string) => m.noise_speakers_claudeFailed({ status }),
	/** put before the API's own reason (which is in English) */
	claudeReason: m.noise_speakers_claudeReason(),
	notFound: (name: string) => m.noise_speakers_notFound({ name }),
	inUse: m.noise_speakers_inUse(),
	use: m.noise_speakers_use(),
	edit: m.noise_speakers_edit(),
	again: m.noise_speakers_again(),
	remove: m.noise_speakers_remove(),
	noSpecs: m.noise_speakers_noSpecs(),
	confidence: (c: Confidence) => m.noise_speakers_confidence({ c }),
	confidenceWhy: m.noise_speakers_confidenceWhy(),
	powered: m.noise_speakers_powered(),
	passive: m.noise_speakers_passive(),
	from: m.noise_speakers_from(),
	rms: (watts: number, each: number | null) =>
		`${m.noise_speakers_rms({ watts })}${each ? m.noise_speakers_rmsEach({ each }) : ''}`,
	woofer: (inches: number) => m.noise_speakers_woofer({ inches }),
	tweeter: (inches: number) => m.noise_speakers_tweeter({ inches }),
	fields: {
		low_hz: m.noise_speakers_fields_low_hz(),
		high_hz: m.noise_speakers_fields_high_hz(),
		rms_w: m.noise_speakers_fields_rms_w(),
		woofer_in: m.noise_speakers_fields_woofer_in()
	},
	recLow: (low: number) => m.noise_speakers_recLow({ low }),
	recLowSteep: m.noise_speakers_recLowSteep(),
	recLowWhy: m.noise_speakers_recLowWhy(),
	lowFromSpec: (low: number) => m.noise_speakers_lowFromSpec({ low }),
	lowFromWoofer: (inches: number, low: number) => m.noise_speakers_lowFromWoofer({ inches, low }),
	lowTypical: m.noise_speakers_lowTypical(),
	recColor: m.noise_speakers_recColor(),
	recColorWhich: m.noise_speakers_recColorWhich(),
	recColorWhy: m.noise_speakers_recColorWhy(),
	recMax: (bass: number, treble: number, warmth: number) =>
		m.noise_speakers_recMax({ bass, treble, warmth }),
	recLevel: (level: number) => m.noise_speakers_recLevel({ level }),
	recLevelWhy: m.noise_speakers_recLevelWhy(),
	recHigh: (high: string) => m.noise_speakers_recHigh({ high }),
	recVolume: m.noise_speakers_recVolume(),
	recVolumeWatts: (w: number) => m.noise_speakers_recVolumeWatts({ w }),
	recVolumeNoWatts: m.noise_speakers_recVolumeNoWatts(),
	recVolumeEnd: m.noise_speakers_recVolumeEnd(),
	outside: (name: string, list: string) => m.noise_speakers_outside({ name, list }),
	makeSafe: m.noise_speakers_makeSafe(),
	// Settings → Speakers
	settingsHeading: m.noise_speakers_settingsHeading(),
	safeBass: m.noise_speakers_safeBass(),
	safeBassWhy: m.noise_speakers_safeBassWhy(),
	keepSafe: m.noise_speakers_keepSafe(),
	holdsWhy: m.noise_speakers_holdsWhy(),
	lockAll: m.noise_speakers_lockAll(),
	unlockAll: m.noise_speakers_unlockAll(),
	allHeld: m.noise_speakers_allHeld(),
	noneHeld: m.noise_speakers_noneHeld(),
	held: m.noise_speakers_held(),
	freed: m.noise_speakers_freed(),
	safeFor: (name: string, value: string, min: boolean, held: boolean) =>
		m.noise_speakers_safeFor({
			name,
			value,
			bound: min ? 'min' : 'max',
			held: held ? 'yes' : 'no'
		}),
	colorHeld: (name: string) => m.noise_speakers_colorHeld({ name }),
	steepHeld: (name: string) => m.noise_speakers_steepHeld({ name }),
	// Settings → Claude
	model: m.noise_speakers_model(),
	keyWhy: m.noise_speakers_keyWhy(),
	limitNames: {
		low: m.noise_speakers_limitNames_low(),
		steep: m.noise_speakers_limitNames_steep(),
		tilt: m.noise_speakers_limitNames_tilt(),
		bass: m.noise_speakers_limitNames_bass(),
		treble: m.noise_speakers_limitNames_treble(),
		warmth: m.noise_speakers_limitNames_warmth(),
		level: m.noise_speakers_limitNames_level()
	} satisfies Record<LimitedKey, string>
};
