// The words of copying a link, English and French. Data only.
import { isFrench } from '@agoldenhub/page';

export const linkTexts = isFrench
	? { copied: 'Lien copié.', notCopied: "Le lien n'a pas pu être copié." }
	: { copied: 'Link copied.', notCopied: "The link couldn't be copied." };
