import { expect, test } from 'vitest';
import { paused, question, readAnswer, request } from '#lib/components/speakers/lookup.js';

const answer = (text: string, extra: Record<string, unknown> = {}) => ({
	content: [{ type: 'text', text, citations: [{ url: 'https://cited.example/' }] }],
	...extra
});

test('the question names the speakers and asks for one JSON object', () => {
	expect(question('ACME X1')).toContain('ACME X1');
	expect(question('ACME X1')).toContain('ONLY one JSON object');
});

test('the request turns on web search', () => {
	const body = request('claude-haiku-5-5', [{ role: 'user', content: 'q' }]);
	expect(body.model).toBe('claude-haiku-5-5');
	expect(body.tools).toEqual([{ type: 'web_search_20250305', name: 'web_search', max_uses: 5 }]);
});

test('a paused search is noticed', () => {
	expect(paused({ stop_reason: 'pause_turn' })).toBe(true);
	expect(paused({ stop_reason: 'end_turn' })).toBe(false);
});

test('the JSON in the text is read, with the cited pages added to its sources', () => {
	const reading = readAnswer(
		answer(
			'Here:\n```json\n{"found": true, "name": "Acme X1", "kind": "passive", "rms_each": 20, "low_hz": "55", "confidence": "medium", "sources": ["https://maker.example/x1"]}\n```'
		),
		'acme x1',
		42
	);
	expect(reading.ok).toBe(true);
	if (!reading.ok) return;
	expect(reading.found).toMatchObject({
		name: 'Acme X1',
		kind: 'passive',
		rms_each: 20,
		rms_w: 40,
		low_hz: 55,
		confidence: 'medium',
		at: 42,
		manual: false
	});
	expect(reading.found.sources).toEqual(['https://maker.example/x1', 'https://cited.example/']);
});

test('no name in the answer keeps what was typed', () => {
	const reading = readAnswer(answer('{"found": true}'), 'acme x1', 0);
	expect(reading.ok && reading.found.name).toBe('acme x1');
});

test('found: false, and answers with no JSON, say so', () => {
	expect(readAnswer(answer('{"found": false}'), 'x', 0)).toEqual({ ok: false, why: 'not-found' });
	expect(readAnswer(answer('sorry'), 'x', 0)).toEqual({ ok: false, why: 'unreadable' });
	expect(readAnswer(null, 'x', 0)).toEqual({ ok: false, why: 'unreadable' });
});
