// The words of Length, File type and Create the file (@agoldenhub/i18n messages `noise_file_*`), read once when the
// page loads.
import { m } from '@agoldenhub/i18n';

/** what making a file can fail with that has its own words (the host's save codes, and the page's own) */
export type FileErrorCode = 'full' | 'toobig' | 'write' | 'open' | 'picker' | 'mp3';

export const texts = {
	length: m.noise_file_length(),
	other: m.noise_file_other(),
	hours: m.noise_file_hours(),
	hoursPlaceholder: m.noise_file_hoursPlaceholder(),
	h: m.noise_file_h(),
	about: m.noise_file_about(),
	fileType: m.noise_file_fileType(),
	formats: {
		'mp3-128': m.noise_file_formats_mp3m128(),
		'mp3-192': m.noise_file_formats_mp3m192(),
		wav: m.noise_file_formats_wav()
	},
	mp3Hint: m.noise_file_mp3Hint(),
	mp3HighHint: m.noise_file_mp3HighHint(),
	wavHint: m.noise_file_wavHint(),
	wavTooBig: (max: number) => m.noise_file_wavTooBig({ max }),
	create: (name: string) => m.noise_file_create({ name }),
	working: m.noise_file_working(),
	cancel: m.noise_file_cancel(),
	noHost: m.noise_file_noHost(),
	making: m.noise_file_making(),
	mp3: (pct: number) => m.noise_file_mp3({ pct }),
	pack: m.noise_file_pack(),
	writing: (pct: number) => m.noise_file_writing({ pct }),
	done: (path: string, length: string, size: string) => m.noise_file_done({ path, length, size }),
	show: m.noise_file_show(),
	stopped: m.noise_file_stopped(),
	nothingSaved: m.noise_file_nothingSaved(),
	errors: {
		full: m.noise_file_errors_full(),
		toobig: m.noise_file_errors_toobig(),
		write: m.noise_file_errors_write(),
		open: m.noise_file_errors_open(),
		picker: m.noise_file_errors_picker(),
		mp3: m.noise_file_errors_mp3()
	} satisfies Record<FileErrorCode, string>,
	failed: m.noise_file_failed(),
	safeBass: (cut: number, setting: string) => m.noise_file_safeBass({ cut, setting }),
	off: m.noise_file_off()
};
