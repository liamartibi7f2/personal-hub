const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  vm = require('node:vm'),
  path = require('node:path');
function fixture() {
  const docs = new Map(),
    cache = new Map();
  function ref(name) {
    return {
      name,
      collection: (n) => ref(name + '/' + n),
      doc: (n) => ref(name + '/' + n),
      set: async (data) => docs.set(name, data),
    };
  }
  const db = {
    settings() {},
    collection: ref,
    runTransaction: (fn) =>
      fn({
        get: async (doc) => ({ exists: docs.has(doc.name), data: () => structuredClone(docs.get(doc.name)) }),
        set: (doc, data, o) => docs.set(doc.name, o?.merge ? { ...docs.get(doc.name), ...data } : data),
      }),
  };
  const auth = { onAuthStateChanged: (fn) => queueMicrotask(() => fn({ uid: 'test-user' })) };
  const context = {
    firebase: {
      initializeApp: () => ({}),
      firestore: Object.assign(() => db, { FieldValue: { serverTimestamp: () => 0 } }),
      auth: () => auth,
    },
    console,
    window: { addEventListener() {} },
    navigator: { onLine: true },
    localStorage: { getItem: (k) => cache.get(k), setItem: (k, v) => cache.set(k, v) },
    setTimeout: (fn, ms) => setTimeout(fn, ms).unref(),
    clearTimeout,
  };
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, '../database.js'), 'utf8') + '\nthis.hub=HubDB;',
    context,
  );
  return { hub: context.hub, docs, cache };
}
test('Sync uses owner settings and refuses stale revisions and switched accounts', async () => {
  const { hub, docs } = fixture();
  await hub.waitForReady();
  const uid = 'test-user';
  assert.equal(await hub.dictationSync(uid), null);
  await hub.dictationSync(uid, { rev: 0, text: 'first' });
  const conflict = await hub.dictationSync(uid, { rev: 0, text: 'stale' });
  assert.equal(conflict.conflict, true);
  assert.equal(conflict.remote.text, 'first');
  assert.equal(docs.get('users/test-user/settings/dictation-v1').rev, 1);
  await assert.rejects(hub.dictationSync('someone-else', { rev: 1, text: 'wrong' }));
});
test('Dictation preserves existing decks and notes on append, skips duplicates', async () => {
  const { hub, docs } = fixture();
  await hub.waitForReady();
  const user = 'users/test-user';
  docs.set(user, { other: 45, flashcardsData: { decks: [{ id: 'own', cards: [{ term: 'mine' }] }] } });
  docs.set(user + '/notes_store/data', { workspace: { folders: [{ name: 'My notes', notes: [] }] } });
  assert.equal(await hub.dictationAppend('test-user', 'card', { term: 'word' }), true);
  assert.equal(await hub.dictationAppend('test-user', 'card', { term: 'WORD' }), false);
  assert.equal(docs.get(user).flashcardsData.decks.length, 2);
  assert.equal(docs.get(user).other, 45);
  assert.equal(docs.get(user).flashcardsData.decks[0].cards[0].term, 'mine');
  await hub.dictationAppend('test-user', 'note', { title: 'Practice', content: 'Test' });
  assert.equal(docs.get(user + '/notes_store/data').workspace.folders.length, 2);
  await assert.rejects(hub.dictationAppend('someone-else', 'note', { title: 'Practice' }));
});
