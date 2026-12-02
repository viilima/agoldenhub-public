// The words of the Claude card and its key field (ClaudeCard, ClaudeKeyField; @agoldenhub/i18n messages `claude_*`).
import { type Locale, m } from '@agoldenhub/i18n';
import type { ClaudeKeyStatus } from '@agoldenhub/page';

/** the words in the language on screen, or in `locale` */
export function claudeTexts(locale?: Locale) {
	const options = locale ? { locale } : {};
	return {
		heading: m.claude_heading({}, options),
		intro: m.claude_intro({}, options),
		placeholder: m.claude_placeholder({}, options),
		/** the field's placeholder when the host keeps a key the page never sees */
		placeholderSealed: m.claude_placeholderSealed({}, options),
		/** the line under the field, for each ClaudeKey status ('error' shows the host's own reason) */
		status: {
			saved: m.claude_status_saved({}, options),
			sealed: m.claude_status_sealed({}, options),
			removed: m.claude_status_removed({}, options),
			saving: m.claude_status_saving({}, options),
			removing: m.claude_status_removing({}, options),
			saveFailed: m.claude_status_saveFailed({}, options),
			'': ''
		} satisfies Record<Exclude<ClaudeKeyStatus, 'error'>, string>
	};
}

export type ClaudeTexts = ReturnType<typeof claudeTexts>;
