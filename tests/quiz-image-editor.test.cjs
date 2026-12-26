const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');
const { test } = require('node:test');

const code = fs.readFileSync(path.join(__dirname, '../modules/quiz.js'), 'utf8');
const image = 'https://example.test/fixture/graph.png';
const replacementImage = 'https://example.test/fixture/new-graph.webp';
const base = 'Read the graph.\nA. Zero\n*B. One';
const clean = value => JSON.parse(JSON.stringify(value));
const esc = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unescape = value => String(value || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

// Minimal tree for exercising the module's real event listeners in Node.
// No actual network, browser profile, Firebase, or user storage is accessed.
class Element {
  constructor(tag = 'div', attrs = {}, parent = null) {
    this.tagName = tag.toUpperCase();
    this.attrs = attrs;
    this.parentElement = parent;
    this.children = [];
    this.style = {};
    this.dataset = Object.fromEntries(Object.entries(attrs).filter(([key]) => key.startsWith('data-')).map(([key, value]) => [key.slice(5).replace(/-([a-z])/g, (_, char) => char.toUpperCase()), value]));
    this.listeners = {};
    this.id = attrs.id || '';
    this.type = attrs.type || '';
    this.checked = 'checked' in attrs;
    this.hidden = 'hidden' in attrs;
    this.disabled = 'disabled' in attrs;
    this.value = attrs.value || (this.type === 'checkbox' ? 'on' : '');
    this._text = '';
  }
  matches(selector) {
    const s = selector.trim().split(/\s+/).at(-1);
    const id = s.match(/#([\w-]+)/)?.[1];
    const cls = s.match(/\.([\w-]+)/)?.[1];
    const tag = s.match(/^[a-z][\w-]*/i)?.[0];
    if (id && this.id !== id) return false;
    if (cls && !String(this.attrs.class || '').split(/\s+/).includes(cls)) return false;
    if (tag && this.tagName !== tag.toUpperCase()) return false;
    for (const match of s.matchAll(/\[([\w-]+)(?:=["']?([^"'\]]+)["']?)?\]/g)) {
      if (!(match[1] in this.attrs) || (match[2] && this.attrs[match[1]] !== match[2])) return false;
    }
    return true;
  }
  querySelectorAll(selectors) {
    const choices = selectors.split(',');
    return this.children.flatMap(el => [ ...(choices.some(s => el.matches(s)) ? [el] : []), ...el.querySelectorAll(selectors) ]);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  closest(selector) { return this.matches(selector) ? this : this.parentElement?.closest(selector) || null; }
  contains(el) { return el === this || this.children.some(child => child.contains(el)); }
  appendChild(el) { el.parentElement = this; this.children.push(el); return el; }
  prepend(el) { el.parentElement = this; this.children.unshift(el); }
  get parentNode() { return this.parentElement; }
  removeChild(el) { this.children = this.children.filter(child => child !== el); el.parentElement = null; }
  remove() { this.parentElement?.removeChild(this); }
  setAttribute(key, value) { this.attrs[key] = String(value); }
  getAttribute(key) { return this.attrs[key] ?? null; }
  addEventListener(type, handler) { (this.listeners[type] ||= []).push(handler); }
  async fire(type, target = this) {
    const evt = { target, currentTarget: this, preventDefault() {}, stopPropagation() {}, key: '' };
    for (const handler of this.listeners[type] || []) await handler(evt);
    if (this['on' + type]) await this['on' + type](evt);
  }
  click() { return this.fire('click'); }
  focus() {}
  scrollIntoView() {}
  reset() {}
  get classList() { return { contains: c => String(this.attrs.class || '').split(/\s+/).includes(c), add() {}, remove() {}, toggle() {} }; }
  set textContent(text) { this._text = String(text); this.children = []; this._markup = null; }
  get textContent() { return this._text + this.children.map(el => el.textContent).join(''); }
  get innerHTML() { return this._markup ?? esc(this._text); }
  set innerHTML(markup) {
    this._text = '';
    this._markup = String(markup);
    this.children = [];
    const stack = [this];
    for (const token of this._markup.match(/<!--[\s\S]*?-->|<\/?[a-z][^>]*>|[^<]+/gi) || []) {
      if (token.startsWith('<!--')) continue;
      const close = token.match(/^<\/([\w-]+)/);
      if (close) {
        const index = stack.findLastIndex(el => el.tagName === close[1].toUpperCase());
        if (index > 0) stack.length = index;
        continue;
      }
      const parent = stack.at(-1);
      const open = token.match(/^<([\w-]+)([\s\S]*)>$/);
      if (!open) {
        parent._text += unescape(token);
        if (parent.tagName === 'TEXTAREA') parent.value += unescape(token);
        continue;
      }
      const attrs = Object.fromEntries(Array.from(open[2].matchAll(/([\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g), m => [m[1], unescape(m[2] ?? m[3] ?? m[4] ?? '')]));
      const child = parent.appendChild(new Element(open[1], attrs));
      if (child.tagName === 'OPTION' && parent.tagName === 'SELECT' && ('selected' in attrs || !parent.value)) parent.value = child.value;
      if (!/^(input|img|br|hr|area|base|col|embed|link|meta|param|source|track|wbr)$/i.test(open[1]) && !/\/>$/.test(token)) stack.push(child);
    }
  }
}

const fixture = [
  {id:'deck-1', title:'Diagram set', createdAt:1, imported:true, sections:[
    { title:'Graphs', questions:[
      {text:'Read the graph.', studyId:'q-stable-1', imageUrl:image, imageAlt:'Diagram', explanation:'One unit', options:[
        {letter:'A', text:'Zero', isCorrect:false, studyId:'choice-0'},
        {letter:'B', text:'One', isCorrect:true, studyId:'choice-1'}
      ]},
      {text:'Other question', studyId:'q-stable-2', options:[
        {letter:'A', text:'Yes', isCorrect:true, studyId:'choice-a'},
        {letter:'B', text:'No', isCorrect:false, studyId:'choice-b'}
      ]}
    ]}
  ]},
  {id:'deck-2', title:'Second deck', createdAt:2, sections:[]}
];

function makeApp() {
  const storage = new Map([
    ['hub_quiz_progress_deck-1', JSON.stringify({ version: 2, shuffledQuestions: fixture[0].sections, selectedMap: { '0-0': 'B' } })],
    ['hub_quiz_history', JSON.stringify([{ id:'a1', deckId:'deck-1', deckTitle:'Diagram set', score:10, wrong:[] }])],
    ['hub_quiz_marks_deck-1', JSON.stringify({'["q-stable-1","prompt"]': {text:'Read the graph.', parts:[]}})]
  ]);
  const saves = [], root = new Element(), body = new Element('body');
  const context = vm.createContext({
    URL, URLSearchParams, AbortController, Event,
    console: { log(){}, error(){}, warn(){} },
    window: { addEventListener() {}, location: { search:'', href:'https://example.test/#quiz', pathname:'/' } },
    document: { body, addEventListener(){}, createElement: tag => new Element(tag), getElementById: id => root.querySelector('#' + id), querySelector: sel => root.querySelector(sel) || body.querySelector(sel) },
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) },
    HubDB: { loadQuizData: async () => ({decks:clean(fixture),localOnly:true,owner:null}), saveQuizData: async (data, change, owner) => { saves.push(clean({data,change,owner})); } },
    setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame: callback => callback(), confirm: () => true
  });
  vm.runInContext(code + '\nthis.__quiz = quizModule;', context);
  const find = s => {
    const el = root.querySelector(s);
    assert.ok(el, 'Missing UI control: ' + s);
    return el;
  };
  const openEdit = () => {
    const btn = root.querySelectorAll('[data-action="edit"]').find(el => el.dataset.deckId === 'deck-1');
    assert.ok(btn, 'Missing Edit on selected deck');
    return find('.deck-grid').fire('click', btn);
  };
  async function change(selector, value) {
    const el = find(selector);
    el.value = value;
    await el.fire('input');
    await el.fire('change');
  }
  return { context, root, find, saves, storage, openEdit, change, render: () => context.__quiz.render(root) };
}

test('structured image comes from its question, with alt and existing Note intact', () => {
  const app = makeApp();
  const raw = "'First\nRead the graph.\nImage: " + image + '\nImageAlt: At time zero\nA. Zero\n*B. One\nNote: One unit\n\nPlain?\n*A. Yes\nB. No';
  const result = clean(app.context.parseQuizText(raw));
  assert.deepEqual(result.errors, []);
  const [a, b] = result.sections[0].questions;
  assert.equal(a.text, 'Read the graph.');
  assert.equal(a.imageUrl, image);
  assert.equal(a.imageAlt, 'At time zero');
  assert.equal(a.explanation, 'One unit');
  assert.equal(a.options[1].isCorrect, true);
  assert.equal(b.imageUrl, undefined);
});

test('invalid image fields surface a parse warning instead of silently losing required context', () => {
  const {context} = makeApp();
  for (const suffix of ['Image: http://example.test/fixture.png', 'Image: https://user@example.test/image.jpg', 'Image: ' + image + '\nImage: ' + replacementImage, 'ImageAlt: Missing image']) {
    const result = clean(context.parseQuizText(base + '\n' + suffix));
    assert.ok(result.errors.length, suffix);
  }
});

test('canceling edit never calls save and the original title and question stay on reopen', async () => {
  const app = makeApp();
  await app.render();
  await app.openEdit();
  await app.change('#sq-edit-title', 'Canceled draft');
  await app.change('#sq-edit-prompt', 'Canceled prompt');
  await app.find('#sq-edit-cancel').click();
  assert.equal(app.saves.length, 0);
  await app.openEdit();
  assert.equal(app.find('#sq-edit-title').value, fixture[0].title);
  assert.equal(app.find('#sq-edit-prompt').value, fixture[0].sections[0].questions[0].text);
});

test('save edits selected deck and question only while preserving IDs and older study snapshots', async () => {
  const app = makeApp();
  const storedBefore = Array.from(app.storage.entries());
  await app.render();
  await app.openEdit();
  await app.change('#sq-edit-title', 'Edited diagrams');
  await app.change('#sq-edit-prompt', 'Interpret the new graph.');
  await app.change('#sq-edit-note', 'Updated reasoning');
  await app.change('#sq-edit-image', replacementImage);
  await app.change('#sq-edit-alt', 'New graph');
  const choices = app.root.querySelectorAll('[data-edit-option]');
  const correct = app.root.querySelectorAll('[data-edit-correct]');
  assert.equal(choices.length, 2);
  assert.equal(correct.length, 2);
  choices[0].value = 'Five';
  await choices[0].fire('input');
  correct[1].checked = false;
  await correct[1].fire('change');
  correct[0].checked = true;
  await correct[0].fire('change');
  await app.find('#sq-edit-form').fire('submit');
  assert.equal(app.saves.length, 1);
  const {data,change,owner} = app.saves[0];
  assert.equal(owner, null);
  assert.equal(change.id, 'deck-1');
  assert.equal(data.decks.length, 2);
  const edited = change.deck;
  assert.equal(edited.id, fixture[0].id);
  assert.equal(edited.createdAt, fixture[0].createdAt);
  assert.equal(edited.imported, true);
  assert.equal(edited.title, 'Edited diagrams');
  assert.deepEqual(data.decks.find(d => d.id === 'deck-2'), fixture[1]);
  const [q, untouched] = edited.sections[0].questions;
  assert.equal(q.studyId, 'q-stable-1');
  assert.equal(q.text, 'Interpret the new graph.');
  assert.equal(q.imageUrl, replacementImage);
  assert.equal(q.imageAlt, 'New graph');
  assert.equal(q.explanation, 'Updated reasoning');
  assert.deepEqual(q.options.map(o => [o.studyId, o.letter, o.text, o.isCorrect]), [
    ['choice-0', 'A', 'Five', true],
    ['choice-1', 'B', 'One', false]
  ]);
  assert.deepEqual(untouched, fixture[0].sections[0].questions[1]);
  assert.deepEqual(Array.from(app.storage.entries()), storedBefore);
  assert.ok(app.root.querySelector('.deck-grid'), 'Successful save returns to Library');
});

test('invalid editor URL does not replace the existing deck', async () => {
  const app = makeApp();
  await app.render();
  await app.openEdit();
  await app.change('#sq-edit-image', 'http://example.test/not-secure.png');
  await app.find('#sq-edit-form').fire('submit');
  assert.equal(app.saves.length, 0);
  assert.ok(app.root.querySelector('#sq-edit-form'));
});

test('remove image safely deletes the URL and alt while preserving imported explanation', async () => {
  const app = makeApp();
  await app.render();
  await app.openEdit();
  await app.find('#sq-edit-remove-image').click();
  await app.find('#sq-edit-form').fire('submit');
  assert.equal(app.saves.length, 1);
  const q = app.saves[0].change.deck.sections[0].questions[0];
  assert.equal(q.imageUrl, undefined);
  assert.equal(q.imageAlt, undefined);
  assert.equal(q.explanation, 'One unit');
  assert.equal(q.studyId, 'q-stable-1');
});
