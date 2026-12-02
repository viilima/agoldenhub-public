import { describe, expect, test } from 'vitest';
import { hostOf, looksImage, pageImages, skipped, upgrades } from '#lib/addresses/model.js';

describe('hostOf', () => {
	test('drops www.', () => {
		expect(hostOf('https://www.example.com/x.jpg')).toBe('example.com');
	});

	test('is empty for something that is no address', () => {
		expect(hostOf('not an address')).toBe('');
	});
});

describe('looksImage', () => {
	test('knows picture extensions in any case, with a query after them', () => {
		expect(
			['https://a.com/x.JPG', 'https://a.com/x.webp?w=3', 'https://a.com/x.png:large'].map(
				looksImage
			)
		).toEqual([true, true, true]);
	});

	test('knows hosts that serve only pictures', () => {
		expect(looksImage('https://pbs.twimg.com/media/ABC')).toBe(true);
	});

	test('knows a format query', () => {
		expect(looksImage('https://images.example.com/photo-1?fm=webp&w=100')).toBe(true);
	});

	test('a page is not a picture, even with a picture name in its query', () => {
		expect(looksImage('https://a.com/page?file=x.jpg')).toBe(false);
	});

	test('something that is no address is not a picture', () => {
		expect(looksImage('x.jpg')).toBe(false);
	});
});

describe('skipped', () => {
	test('skips search engines and trackers, with country domains and subdomains', () => {
		expect(
			[
				'https://www.google.co.uk/imgres',
				'https://youtube.com/watch',
				'https://ssl.gstatic.com/x.png'
			].map(skipped)
		).toEqual([true, true, true]);
	});

	test("keeps Google's hosts for people's pictures", () => {
		expect(skipped('https://lh3.googleusercontent.com/abc=s400')).toBe(false);
	});

	test('keeps a host that only ends like a skipped one', () => {
		expect(skipped('https://notgoogle.com/x.jpg')).toBe(false);
	});

	test('skips something that is no address', () => {
		expect(skipped('::')).toBe(true);
	});
});

describe('upgrades', () => {
	test('returns something that is no address as it is', () => {
		expect(upgrades('not an address')).toEqual(['not an address']);
	});

	test('returns an address with no known bigger version alone', () => {
		expect(upgrades('https://example.com/photo.jpg')).toEqual(['https://example.com/photo.jpg']);
	});

	test('Twitter: the original, then the 4096 size, then the address', () => {
		expect(upgrades('https://pbs.twimg.com/media/ABC123.jpg')).toEqual([
			'https://pbs.twimg.com/media/ABC123?format=jpg&name=orig',
			'https://pbs.twimg.com/media/ABC123.jpg?name=4096x4096',
			'https://pbs.twimg.com/media/ABC123.jpg'
		]);
	});

	test('Twitter: keeps the format from the query, jpeg as jpg', () => {
		expect(upgrades('https://pbs.twimg.com/media/ABC?format=jpeg&name=small')[0]).toBe(
			'https://pbs.twimg.com/media/ABC?format=jpg&name=orig'
		);
	});

	test('Twitter: drops a :large suffix', () => {
		expect(upgrades('https://pbs.twimg.com/media/ABC.png:large')[0]).toBe(
			'https://pbs.twimg.com/media/ABC?format=png&name=orig'
		);
	});

	test('Reddit: a preview becomes i.redd.it, then the preview without its size', () => {
		expect(upgrades('https://preview.redd.it/abc.jpg?width=640&format=pjpg&auto=webp&s=x')).toEqual(
			[
				'https://i.redd.it/abc.jpg',
				'https://preview.redd.it/abc.jpg?format=pjpg&s=x',
				'https://preview.redd.it/abc.jpg?width=640&format=pjpg&auto=webp&s=x'
			]
		);
	});

	test('Reddit: an external preview is not on i.redd.it', () => {
		expect(upgrades('https://external-preview.redd.it/abc.jpg')).toHaveLength(1);
	});

	test('Imgur: drops the size letter', () => {
		expect(upgrades('https://i.imgur.com/AbCdEfGh.jpg')[0]).toBe('https://i.imgur.com/AbCdEfG.jpg');
	});

	test('Imgur: a full-size address stays alone', () => {
		expect(upgrades('https://i.imgur.com/AbCdEfG.jpg')).toHaveLength(1);
	});

	test('Pinterest: a sized copy becomes the original', () => {
		expect(upgrades('https://i.pinimg.com/236x/ab/cd/ef/abcdef.jpg')[0]).toBe(
			'https://i.pinimg.com/originals/ab/cd/ef/abcdef.jpg'
		);
	});

	test('Discord: drops the size and format, once', () => {
		expect(
			upgrades('https://media.discordapp.net/attachments/1/2/a.png?width=400&height=300&ex=1')
		).toEqual([
			'https://media.discordapp.net/attachments/1/2/a.png?ex=1',
			'https://media.discordapp.net/attachments/1/2/a.png?width=400&height=300&ex=1'
		]);
	});

	test('Wikimedia: a thumbnail becomes the file', () => {
		expect(
			upgrades('https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Cat.jpg/320px-Cat.jpg')[0]
		).toBe('https://upload.wikimedia.org/wikipedia/commons/a/ab/Cat.jpg');
	});

	test('Tumblr: a small size becomes 1280', () => {
		expect(upgrades('https://64.media.tumblr.com/abc/tumblr_xyz_500.jpg')[0]).toBe(
			'https://64.media.tumblr.com/abc/tumblr_xyz_1280.jpg'
		);
	});

	test('Tumblr: 1280 is already the biggest', () => {
		expect(upgrades('https://64.media.tumblr.com/abc/tumblr_xyz_1280.jpg')).toHaveLength(1);
	});

	test('Google: a sized picture becomes =s0', () => {
		expect(upgrades('https://lh3.googleusercontent.com/abcd=w400-h300')[0]).toBe(
			'https://lh3.googleusercontent.com/abcd=s0'
		);
	});

	test('Blogger: a size folder becomes s0', () => {
		expect([
			upgrades('https://blogger.googleusercontent.com/img/b/R29v/s320/pic.jpg')[0],
			upgrades('https://1.bp.blogspot.com/-x/y/w400-h300/pic.jpg')[0]
		]).toEqual([
			'https://blogger.googleusercontent.com/img/b/R29v/s0/pic.jpg',
			'https://1.bp.blogspot.com/-x/y/s0/pic.jpg'
		]);
	});

	test('Flickr: a size suffix becomes _b', () => {
		expect(upgrades('https://live.staticflickr.com/65535/123_abc123_m.jpg')[0]).toBe(
			'https://live.staticflickr.com/65535/123_abc123_b.jpg'
		);
	});

	test('Flickr: a size suffix that is also a hex letter is replaced, not kept', () => {
		expect(upgrades('https://live.staticflickr.com/65535/123_abc123_c.jpg')[0]).toBe(
			'https://live.staticflickr.com/65535/123_abc123_b.jpg'
		);
	});

	test('Flickr: an address already _b has no upgrade', () => {
		expect(upgrades('https://live.staticflickr.com/65535/123_abc123_b.jpg')).toHaveLength(1);
	});

	test('YouTube: a thumbnail becomes maxresdefault', () => {
		expect(upgrades('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg')[0]).toBe(
			'https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg'
		);
	});

	test('ArtStation: 4k, then large, keeping the query', () => {
		expect(
			upgrades('https://cdna.artstation.com/p/assets/images/images/001/medium/pic.jpg?1234')
		).toEqual([
			'https://cdna.artstation.com/p/assets/images/images/001/4k/pic.jpg?1234',
			'https://cdna.artstation.com/p/assets/images/images/001/large/pic.jpg?1234',
			'https://cdna.artstation.com/p/assets/images/images/001/medium/pic.jpg?1234'
		]);
	});

	test('9GAG: a small copy becomes _700b.jpg', () => {
		expect(upgrades('https://img-9gag-fun.9cache.com/photo/aXyZ123_460swp.webp')[0]).toBe(
			'https://img-9gag-fun.9cache.com/photo/aXyZ123_700b.jpg'
		);
	});

	test('Cloudinary: drops the transformations', () => {
		expect(
			upgrades('https://res.cloudinary.com/demo/image/upload/w_300,c_fill/v123/sample.jpg')[0]
		).toBe('https://res.cloudinary.com/demo/image/upload/v123/sample.jpg');
	});

	test('Cloudinary: works on any host with an /image/upload/ path', () => {
		expect(upgrades('https://media.shop.com/image/upload/q_auto/x.jpg')[0]).toBe(
			'https://media.shop.com/image/upload/x.jpg'
		);
	});

	test('WordPress: drops a size and -scaled', () => {
		expect([
			upgrades('https://blog.example.com/wp-content/uploads/photo-300x200.jpg')[0],
			upgrades('https://blog.example.com/wp-content/uploads/photo-scaled.jpg')[0]
		]).toEqual([
			'https://blog.example.com/wp-content/uploads/photo.jpg',
			'https://blog.example.com/wp-content/uploads/photo.jpg'
		]);
	});

	test('Shopify: drops a size, keeping the query', () => {
		expect(upgrades('https://cdn.shopify.com/s/files/1/products/shirt_300x.jpg?v=123')[0]).toBe(
			'https://cdn.shopify.com/s/files/1/products/shirt.jpg?v=123'
		);
	});

	test('Shopify sizes are left alone on other sites', () => {
		expect(upgrades('https://example.com/shirt_large.jpg')).toHaveLength(1);
	});

	test('query sizes are dropped, in any case', () => {
		expect(upgrades('https://images.example.com/pic.jpg?W=400&h=300&fit=crop&id=7')[0]).toBe(
			'https://images.example.com/pic.jpg?id=7'
		);
	});

	test('an address written another way is no upgrade of itself', () => {
		expect([
			upgrades('https://example.com/a b.jpg?id=7'),
			upgrades('https://cdn.discordapp.com/attachments/1/a b.png')
		]).toEqual([
			['https://example.com/a b.jpg?id=7'],
			['https://cdn.discordapp.com/attachments/1/a b.png']
		]);
	});

	test('keeps at most three upgrades, then the address', () => {
		const u = 'https://cdnb.artstation.com/p/assets/images/images/001/small/pic-300x200.jpg?w=10';
		expect(upgrades(u)).toEqual([
			'https://cdnb.artstation.com/p/assets/images/images/001/4k/pic-300x200.jpg?w=10',
			'https://cdnb.artstation.com/p/assets/images/images/001/large/pic-300x200.jpg?w=10',
			'https://cdnb.artstation.com/p/assets/images/images/001/small/pic.jpg',
			u
		]);
	});
});

const BASE = 'https://site.com/post/1';
const scoreOf = (html: string, url: string): number | undefined =>
	pageImages(html, BASE, 50).find((i) => i.url === url)?.score;

describe('pageImages', () => {
	test('og:image scores 9, with the content before or after the name', () => {
		const html =
			'<meta property="og:image" content="https://cdn.site.com/a.jpg"><meta content="/b.jpg" name="twitter:image">';
		expect([
			scoreOf(html, 'https://cdn.site.com/a.jpg'),
			scoreOf(html, 'https://site.com/b.jpg')
		]).toEqual([9, 9]);
	});

	test('link image_src scores 8', () => {
		expect(scoreOf('<link rel="image_src" href="/c.jpg">', 'https://site.com/c.jpg')).toBe(8);
	});

	test('a picture address in JSON scores 7, unescaped', () => {
		const html = '{"contentUrl":"https:\\/\\/cdn.site.com\\/c.png?a=1\\u0026b=2"}';
		expect(scoreOf(html, 'https://cdn.site.com/c.png?a=1&b=2')).toBe(7);
	});

	test('a link to a picture scores 7', () => {
		expect(scoreOf('<a href="/pics/d.webp">', 'https://site.com/pics/d.webp')).toBe(7);
	});

	test('lazy-loading attributes score 6 and src 4', () => {
		const html = '<img data-src="/lazy.jpg" src="/real.jpg">';
		expect([
			scoreOf(html, 'https://site.com/lazy.jpg'),
			scoreOf(html, 'https://site.com/real.jpg')
		]).toEqual([6, 4]);
	});

	test('a src declared narrower than 120 px scores 1', () => {
		expect(scoreOf('<img src="/e.jpg" width="80">', 'https://site.com/e.jpg')).toBe(1);
	});

	test('a data-width does not make the src tiny', () => {
		expect(scoreOf('<img data-width="80" src="/e.jpg">', 'https://site.com/e.jpg')).toBe(4);
	});

	test('the widest srcset entry scores 6', () => {
		const html = '<img srcset="/s1.jpg 300w, /s2.jpg 1200w, /s3.jpg 800w">';
		expect(pageImages(html, BASE, 50)).toEqual([{ url: 'https://site.com/s2.jpg', score: 6 }]);
	});

	test('data-srcset counts when there is no srcset', () => {
		expect(
			scoreOf('<source data-srcset="/p1.jpg 1x, /p2.jpg 2x">', 'https://site.com/p2.jpg')
		).toBe(6);
	});

	test('a loose picture address in text scores 3', () => {
		expect(scoreOf('see https://cdn.x.com/f.jpg here', 'https://cdn.x.com/f.jpg')).toBe(3);
	});

	test('the best score of every mention counts', () => {
		const html = '<img src="/g.jpg"><meta property="og:image" content="/g.jpg">';
		expect(pageImages(html, BASE, 50)).toEqual([{ url: 'https://site.com/g.jpg', score: 9 }]);
	});

	test('addresses that say big gain 1.5, those that say small lose 2', () => {
		const html = '<a href="/orig/h.jpg"><a href="/thumb/i.jpg">';
		expect(pageImages(html, BASE, 50)).toEqual([
			{ url: 'https://site.com/orig/h.jpg', score: 8.5 },
			{ url: 'https://site.com/thumb/i.jpg', score: 5 }
		]);
	});

	test('decodes &amp; in addresses', () => {
		expect(scoreOf('<a href="/j.jpg?a=1&amp;b=2">', 'https://site.com/j.jpg?a=1&b=2')).toBe(7);
	});

	test('drops icons, skipped hosts, data addresses and non-web addresses', () => {
		const html =
			'<img src="/logo.png"><img src="https://www.google.com/k.jpg"><img src="data:image/png;base64,AAAA"><a href="ftp://site.com/l.jpg">';
		expect(pageImages(html, BASE, 50)).toEqual([]);
	});

	test('drops addresses longer than 1500 characters', () => {
		expect(pageImages(`<a href="/${'m'.repeat(1500)}.jpg">`, BASE, 50)).toEqual([]);
	});

	test('returns at most per pictures, best first', () => {
		const html =
			'<a href="/n1.jpg"><meta property="og:image" content="/n2.jpg"><img src="/n3.jpg">';
		expect(pageImages(html, BASE, 2).map((i) => i.url)).toEqual([
			'https://site.com/n2.jpg',
			'https://site.com/n1.jpg'
		]);
	});

	test('reads at most 400 loose addresses', () => {
		const html = Array.from({ length: 410 }, (_, i) => `https://cdn.x.com/i${i}.jpg`).join(' ');
		expect(pageImages(html, BASE, 1000)).toHaveLength(400);
	});

	test('ignores a page whose base address is broken for relative addresses', () => {
		expect(pageImages('<a href="/o.jpg">', 'not a base', 50)).toEqual([]);
	});
});

describe('pageImages on hostile pages', () => {
	test('tens of thousands of unclosed meta tags are read in a moment, not minutes', () => {
		const html = '<meta content="x" '.repeat(20000);
		const t0 = performance.now();
		pageImages(html, 'https://example.com/', 12);
		expect(performance.now() - t0).toBeLessThan(1500);
	});
	test('a very long run with no picture in it stays quick', () => {
		const html = `"image": "https://${'a'.repeat(200000)}" https://${'b/'.repeat(100000)}`;
		const t0 = performance.now();
		pageImages(html, 'https://example.com/', 12);
		expect(performance.now() - t0).toBeLessThan(1500);
	});
	test('the content of a meta tag may come before what it names', () => {
		const html = '<meta content="https://i.example.org/a.jpg" property="og:image">';
		expect(pageImages(html, 'https://example.com/', 5).map((p) => p.url)).toEqual([
			'https://i.example.org/a.jpg'
		]);
	});
});
