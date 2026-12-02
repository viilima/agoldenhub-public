// The report's fixed values: the four levels, the saved level's key, the part makers and their websites. Data only.

/** 0 Minimal, 1 General, 2 Detailed, 3 Highly detailed */
export type Level = 0 | 1 | 2 | 3;
export const LEVELS = [0, 1, 2, 3] as const satisfies readonly Level[];
/** what a new install shows */
export const DEFAULT_LEVEL: Level = 2;
/** each level's name in saved file names (the released app's) */
export const LEVEL_FILE_NAMES = [
	'minimal',
	'general',
	'detailed',
	'highly-detailed'
] as const satisfies readonly string[];

/** the saved level (`agoldenspecs:level`, a number 0…3, as released) */
export const LEVEL_KEY = 'level';

/** a scan that brought nothing back is tried once more after this long (a reader that didn't answer in time) */
export const RETRY_MS = 1500;

/** the device's own line in Minimal is left out when it only says "Desktop PC" */
export const PLAIN_DESKTOP = /^(desktop pc|desktop)$/i;

/** parts not worth a link: summaries and totals ("Drive C:", "Wi-Fi", "32 GB DDR5 memory"…) */
export const NOT_A_PART =
	/^(Drive |Built-in screen|Monitor$|Battery$|Unknown|Wi-Fi$|Ethernet$|\d+(\.\d+)? GB .*memory$)/;

/** company suffixes left out of a search for the part */
export const COMPANY_WORDS =
	/,?\s*\b(Co\.?,?\s*Ltd|Corporation|Corp|Inc|LLC|Technology|Technologies|International)\b\.?/gi;

/** a maker: how its name is found in a vendor or part name, its name, its website */
export interface Maker {
	readonly match: RegExp;
	readonly name: string;
	readonly domain: string;
}

/** The makers whose own website a part links to (first match wins: the vendor first, then the part's name). */
export const MAKERS: readonly Maker[] = (
	[
		[/\bintel\b|killer/i, 'Intel', 'intel.com'],
		[/\bamd\b|advanced micro|radeon|ryzen/i, 'AMD', 'amd.com'],
		[/nvidia|geforce|quadro/i, 'NVIDIA', 'nvidia.com'],
		[/qualcomm|snapdragon|adreno/i, 'Qualcomm', 'qualcomm.com'],
		[/mediatek|\bmt\d{4}|dimensity|helio/i, 'MediaTek', 'mediatek.com'],
		[/samsung|exynos/i, 'Samsung', 'samsung.com'],
		[/kingston|hyperx/i, 'Kingston', 'kingston.com'],
		[/corsair/i, 'Corsair', 'corsair.com'],
		[/g\.?skill/i, 'G.Skill', 'gskill.com'],
		[/crucial/i, 'Crucial', 'crucial.com'],
		[/micron/i, 'Micron', 'micron.com'],
		[/hynix/i, 'SK hynix', 'skhynix.com'],
		[/team ?group|t-?force/i, 'TeamGroup', 'teamgroupinc.com'],
		[/adata|\bxpg\b/i, 'ADATA', 'adata.com'],
		[/patriot/i, 'Patriot', 'patriotmemory.com'],
		[/western digital|\bwdc?\b|wd_?black|sandisk/i, 'Western Digital', 'westerndigital.com'],
		[/seagate|barracuda|ironwolf/i, 'Seagate', 'seagate.com'],
		[/kioxia/i, 'Kioxia', 'kioxia.com'],
		[/toshiba/i, 'Toshiba', 'toshiba.com'],
		[/sabrent/i, 'Sabrent', 'sabrent.com'],
		[/\bpny\b/i, 'PNY', 'pny.com'],
		[/asus|asustek|\brog\b/i, 'ASUS', 'asus.com'],
		[/\bmsi\b|micro-star/i, 'MSI', 'msi.com'],
		[/gigabyte|aorus/i, 'GIGABYTE', 'gigabyte.com'],
		[/asrock/i, 'ASRock', 'asrock.com'],
		[/evga/i, 'EVGA', 'evga.com'],
		[/zotac/i, 'ZOTAC', 'zotac.com'],
		[/sapphire/i, 'Sapphire', 'sapphiretech.com'],
		[/\bxfx\b/i, 'XFX', 'xfxforce.com'],
		[/palit/i, 'Palit', 'palit.com'],
		[/realtek/i, 'Realtek', 'realtek.com'],
		[/broadcom/i, 'Broadcom', 'broadcom.com'],
		[/\blg\b|goldstar/i, 'LG', 'lg.com'],
		[/dell|alienware/i, 'Dell', 'dell.com'],
		[/\bhp\b|hewlett/i, 'HP', 'hp.com'],
		[/lenovo|thinkpad|legion/i, 'Lenovo', 'lenovo.com'],
		[/\bacer\b|predator/i, 'Acer', 'acer.com'],
		[/benq|zowie/i, 'BenQ', 'benq.com'],
		[/\baoc\b/i, 'AOC', 'aoc.com'],
		[/viewsonic/i, 'ViewSonic', 'viewsonic.com'],
		[/logitech|logi\b/i, 'Logitech', 'logitech.com'],
		[/razer/i, 'Razer', 'razer.com'],
		[/steelseries/i, 'SteelSeries', 'steelseries.com'],
		[/hyperx/i, 'HyperX', 'hyperx.com'],
		[/focusrite/i, 'Focusrite', 'focusrite.com'],
		[/creative|sound ?blaster/i, 'Creative', 'creative.com'],
		[/microsoft|xbox|surface/i, 'Microsoft', 'microsoft.com'],
		[/apple|iphone|macbook/i, 'Apple', 'apple.com'],
		[/google|pixel|tensor|chromecast/i, 'Google', 'store.google.com'],
		[/ulefone/i, 'Ulefone', 'ulefone.com'],
		[/xiaomi|redmi|poco/i, 'Xiaomi', 'mi.com'],
		[/oneplus/i, 'OnePlus', 'oneplus.com'],
		[/motorola|moto\b/i, 'Motorola', 'motorola.com'],
		[/\bsony\b|bravia|playstation|dualsense/i, 'Sony', 'sony.com'],
		[/\btcl\b/i, 'TCL', 'tcl.com'],
		[/hisense/i, 'Hisense', 'hisense.com'],
		[/nokia/i, 'Nokia', 'nokia.com'],
		[/amlogic/i, 'Amlogic', 'amlogic.com'],
		[/rockchip/i, 'Rockchip', 'rock-chips.com'],
		[/unisoc|spreadtrum/i, 'Unisoc', 'unisoc.com'],
		[/\bmali\b|\barm\b/i, 'Arm', 'arm.com'],
		[/powervr|imagination/i, 'Imagination', 'imaginationtech.com'],
		[/nzxt/i, 'NZXT', 'nzxt.com'],
		[/cooler ?master/i, 'Cooler Master', 'coolermaster.com'],
		[/8bitdo/i, '8BitDo', '8bitdo.com'],
		[/elgato/i, 'Elgato', 'elgato.com'],
		[/nintendo/i, 'Nintendo', 'nintendo.com'],
		[/valve|steam deck/i, 'Valve', 'steampowered.com'],
		[/nothing phone/i, 'Nothing', 'nothing.tech'],
		[/\boppo\b/i, 'OPPO', 'oppo.com'],
		[/vivo\b/i, 'vivo', 'vivo.com'],
		[/realme/i, 'realme', 'realme.com'],
		[/huawei|kirin/i, 'Huawei', 'huawei.com'],
		[/honor\b/i, 'HONOR', 'honor.com'],
		[/\bzte\b/i, 'ZTE', 'zte.com'],
		[/walton|onn\b/i, 'onn', 'onntvsupport.com'],
		[/nvidia shield/i, 'NVIDIA', 'nvidia.com']
	] as const
).map(([match, name, domain]) => ({ match, name, domain }));
