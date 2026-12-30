import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import worker from './src/index.js';
import ids from './src/button-ids.json' with { type: 'json' };

const request = (body, path = '/api/increment') =>
  new Request('https://cryptowaveapp.com' + path, { method: 'POST', body });

test('invalid input never reaches D1', async () => {
  const bodies = ['{', 'null', '{}', '[]', ...[
    null, false, 123, {}, [ids[0]], '', 'unknown-btn', ids[0] + ' ', ids[0].toUpperCase(), '__proto__',
  ].map(button_id => JSON.stringify({ button_id }))];
  for (const body of bodies) {
    const response = await worker.fetch(request(body), {});
    assert.equal(response.status, 400, body);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), 'https://cryptowaveapp.com');
  }
});

test('allowed clicks update both counters and preserve historical rows', async () => {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  db.exec("INSERT INTO button_counts VALUES ('retired-btn', 42)");
  const env = { DB: {
    prepare(sql) {
      const stmt = db.prepare(sql);
      return {
        all: () => ({ results: stmt.all() }),
        bind: (...args) => ({ run: () => stmt.run(...args), all: () => ({ results: stmt.all(...args) }) }),
      };
    },
    batch: statements => statements.map(stmt => stmt.run()),
  } };
  for (const button_id of ids) {
    for (const path of ['/increment', '/api/increment']) {
      const response = await worker.fetch(request(JSON.stringify({ button_id }), path), env);
      assert.equal(response.status, 200, button_id);
    }
  }
  const get = async path => (await worker.fetch(new Request('https://cryptowaveapp.com/api/' + path), env)).json();
  const totals = new Map((await get('counts')).map(row => [row.button_id, row.count]));
  const daily = new Map((await get('daily')).results.map(row => [row.button_id, row.count]));
  assert.equal(totals.get('retired-btn'), 42);
  for (const id of ids) {
    assert.equal(totals.get(id), 2, id);
    assert.equal(daily.get(id), 2, id);
  }
  db.close();
});
