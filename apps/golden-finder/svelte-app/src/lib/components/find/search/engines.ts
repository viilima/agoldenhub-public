// How each search engine is asked about a picture: by its link (a results address), or by sending the picture the way
// the engine's own page does. Data only: the released app's addresses. Names and hints: options/texts.ts.
import type { EngineId } from '#lib/components/options/index.js';

export interface EngineSpec {
	/** the results address for a picture's link: this, then the link (encoded) */
	readonly byUrl: string;
	/** the form the engine's page sends a picture with */
	readonly post: {
		readonly action: string;
		/** the form field the file goes in ('': the picture goes in `fields` as `@b64`) */
		readonly fileField: string;
		readonly fields: Readonly<Record<string, string>>;
	};
}

export const ENGINES = {
	yandex: {
		byUrl: 'https://yandex.com/images/search?rpt=imageview&url=',
		post: {
			action: 'https://yandex.com/images/search?rpt=imageview',
			fileField: 'upfile',
			fields: {}
		}
	},
	google: {
		byUrl: 'https://lens.google.com/uploadbyurl?url=',
		post: { action: 'https://lens.google.com/v3/upload', fileField: 'encoded_image', fields: {} }
	},
	bing: {
		byUrl:
			'https://www.bing.com/images/search?view=detailv2&iss=sbi&form=SBIVSP&sbisrc=UrlPaste&q=imgurl:',
		post: {
			action:
				'https://www.bing.com/images/search?view=detailv2&iss=sbiupload&FORM=SBIVSP&sbisrc=ImgDropper',
			fileField: '',
			fields: { imgurl: '', cbir: 'sbi', imageBin: '@b64' }
		}
	},
	tineye: {
		// TinEye's search page no longer takes a picture sent to it (it answers 405): its own results address does
		byUrl: 'https://tineye.com/api/v1/result_json/?sort=size&order=desc&url=',
		post: {
			action: 'https://tineye.com/api/v1/result_json/?sort=size&order=desc',
			fileField: 'image',
			fields: {}
		}
	},
	saucenao: {
		byUrl: 'https://saucenao.com/search.php?db=999&url=',
		post: { action: 'https://saucenao.com/search.php', fileField: 'file', fields: { db: '999' } }
	},
	iqdb: {
		byUrl: 'https://iqdb.org/?url=',
		post: { action: 'https://iqdb.org/', fileField: 'file', fields: {} }
	}
} as const satisfies Record<EngineId, EngineSpec>;

/** the file name and type the picture is sent as */
export const POST_NAME = 'picture.jpg';
export const POST_MIME = 'image/jpeg';
/** how long an engine's page may take to show its results (ms): by link, by picture */
export const LINK_WAIT_MS = 18000;
export const POST_WAIT_MS = 20000;
/** a search by link that gave fewer addresses than this is tried again with the picture itself */
export const LINK_ENOUGH = 30;
