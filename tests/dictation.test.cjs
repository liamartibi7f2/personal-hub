const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../modules/dictation/core');
test('Starter conversations have alternating roles and matching local audio cues', () => {
  for (const l of C.samples) {
    assert.equal(l.lines.length, 6);
    assert.equal(l.lines[1].role, 'B');
    if (!l.track) continue;
    const f = fs.readFileSync(path.resolve(__dirname, '..', l.track));
    assert.equal(f.toString('ascii', 0, 4), 'RIFF');
    const length = f.readUInt32LE(f.indexOf('data') + 4) / f.readUInt32LE(28);
    assert.ok(Math.abs(length - l.lines.at(-1).end) < 0.002);
    for (let n = 1; n < l.lines.length; n++) assert.equal(l.lines[n].start, l.lines[n - 1].end);
  }
});
test('Align a missing word, substitution and extra word without shifting subsequent words', () => {
  const r = C.score('We have been waiting for three years', 'we been waiting since three years already');
  assert.deepEqual(
    r.diff.filter((x) => x.type !== 'ok').map((x) => x.type),
    ['miss', 'replace', 'extra'],
  );
  assert.equal(r.pct, 57);
});
test('Contractions, punctuation and capitalization are independent options', () => {
  assert.equal(C.score("I’m sure you won't mind.", 'i am sure you will not mind').pct, 100);
  assert.notEqual(C.score("I'm here", 'I am here', { exact: true }).pct, 100);
  assert.equal(C.score('Yes!', 'yes', { caps: true, punct: true }).pct, 0);
  assert.equal(C.score('yes', '').pct, 0);
  assert.ok(C.score('yes '.repeat(300), 'yes '.repeat(299)).pct < 100);
});
test('SRT, WebVTT and two-speaker dialogue input', () => {
  const a = C.parse(
    '1\r\n00:00:00,200 --> 00:00:02,000\r\nA: Hi\r\nthere!\r\n\r\n2\r\n00:00:02,000 --> 00:00:04,000\r\nB: Hey!',
  );
  assert.deepEqual(a[0], { role: 'A', text: 'Hi there!', start: 0.2, end: 2 });
  const b = C.parse('WEBVTT\n\n00:20.010 --> 00:23.700 align:start\n<v B><b>Yes!</b>');
  assert.equal(b[0].role, 'B');
  assert.equal(b[0].text, 'Yes!');
  assert.equal(b[0].end, 23.7);
  assert.equal(C.parse('A: Hi. How are you?\nB: Fine.').length, 2);
  assert.throws(() => C.parse('00:03.000 --> 00:02.000\nHi'));
  assert.throws(() => C.parse('WEBVTT'));
});
test('Scheduling respects due dates, retains the original mistake, and resets on failure', () => {
  const s = C.initial();
  assert.equal(s.settings.goal, 30);
  C.review(s, 'coffee', 1, 'error', false, ['miss']);
  C.review(s, 'coffee', 1, 'right', true);
  C.review(s, 'coffee', 1, 'right', true);
  assert.equal(s.reviews['coffee:1'].due, C.day(1));
  assert.equal(s.reviews['coffee:1'].answer, 'error');
  C.review(s, 'coffee', 1, 'wrong', false, ['replace']);
  assert.equal(s.reviews['coffee:1'].due, C.day());
});
test('Sources allow ordinary web links only', () => {
  assert.equal(C.url('javascript:alert(1)'), '');
  assert.equal(C.url('file:///home'), '');
  assert.equal(C.url('https://example.com/lecture.mp3'), 'https://example.com/lecture.mp3');
});
