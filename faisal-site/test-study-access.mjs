import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import vm from 'node:vm';

const here = file => new URL(file, import.meta.url);
const source = ['study_account_worker.js', 'study_access_worker.js']
  .map(file => readFileSync(here(file), 'utf8')).join('\n');
const origin = 'https://study-fixture.example';
const root = '/ruang-belajar/';
const returnTo = '/modul/osce-ksi.html#topicContent';
const endpoint = '/api/study-account/access';

test('verified Google accounts need approval and blocking invalidates their active sessions', async () => {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of readdirSync(here('migrations/study-accounts')).sort()) {
    sqlite.exec(readFileSync(here('migrations/study-accounts/' + file), 'utf8'));
  }
  const db = {
    prepare(sql) {
      return {
        bind(...args) {
          const statement = sqlite.prepare(sql);
          return {
            first: () => statement.get(...args), all: () => ({ results: statement.all(...args) }),
            run: () => statement.run(...args),
          };
        },
        all: () => ({ results: sqlite.prepare(sql).all() }),
      };
    },
    async batch(operations) {
      sqlite.exec('BEGIN');
      try {
        const results = operations.map(operation => operation.run ? operation.run() : operation.all());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
  const env = {
    STUDY_ACCOUNTS_DB: db, STUDY_PRIVATE_ENABLED: '1', STUDY_ACCOUNTS_ENABLED: '1',
    STUDY_GOOGLE_CLIENT_ID: 'fixture', STUDY_GOOGLE_CLIENT_SECRET: 'fixture', STUDY_GOOGLE_ORIGIN: origin,
  };
  let googleAccount;
  const scope = vm.createContext({
    AbortSignal, Request, Response, URL, URLSearchParams, Headers, TextEncoder, btoa, crypto,
    fetch: async url => {
      if (url === 'https://oauth2.googleapis.com/token') return Response.json({ access_token: 'fixture' });
      assert.equal(url, 'https://openidconnect.googleapis.com/v1/userinfo');
      return Response.json(googleAccount);
    },
    collectionUser: async request => request.headers.get('Cookie') === 'fixture-owner=1'
      ? { owner: true, identity: 'fixture-owner' } : { owner: false },
  });
  const { serveStudyAccess, studyMemberAdmin, quizSignIn } = vm.runInContext(
    source + '\n({ serveStudyAccess, studyMemberAdmin, quizSignIn })', scope);
  const request = (path, cookie = '', data, from = origin, target = origin) => new Request(target + path, {
    method: data === undefined ? 'GET' : 'POST',
    headers: { Accept: 'text/html', Cookie: cookie, Origin: from, 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const gate = async (path, cookie, data, from, target) => {
    const req = request(path, cookie, data, from, target);
    return serveStudyAccess(req, env, new URL(req.url), () => new Response('fixture material', {
      headers: { 'Cache-Control': 'public, max-age=300' },
    }));
  };
  const admin = (cookie, data, from) => {
    const req = request('/admin-access', cookie, data, from);
    return studyMemberAdmin(req, env, new URL(req.url), {}, '/admin');
  };
  const owner = 'fixture-owner=1';
  async function login(sub, emailVerified = true) {
    googleAccount = { sub, email: sub + '@example.org', email_verified: emailVerified };
    const loginPath = '/api/study-account/login?return=' + encodeURIComponent(returnTo);
    const start = await quizSignIn(request(loginPath), env, new URL(origin + loginPath));
    const provider = new URL(start.headers.get('Location'));
    assert.equal(provider.searchParams.get('code_challenge_method'), 'S256');
    const path = '/api/study-account/callback?code=fixture&state=' + provider.searchParams.get('state');
    const flow = start.headers.getSetCookie()[0].split(';')[0];
    const result = await quizSignIn(request(path, flow), env, new URL(origin + path));
    return [result.headers.get('Location'), result.headers.getSetCookie().at(-1).split(';')[0]];
  }
  for (const path of [root, '/modul/osce-ksi.html', '/dokumen/modul.pdf', '/ksi-bedah-questions.abc.json',
    '/generated/study-agenda-abc.json', '/skdi-2024.json', '/study-schedule/2026-12.json',
    '/quiz-images/ksi/fixture.jpg', '/api/study-cbt', '/api/study-account/packages', '/%72uang-belajar/']) {
    const response = await gate(path);
    assert.equal(response.status, 403, path);
    assert.doesNotMatch(await response.text(), /fixture material/, path);
  }
  assert.equal((await gate('/about/')).status, 200);
  assert.equal((await gate(root, '', undefined, origin, 'https://example.pages.dev')).status, 503);
  assert.match((await login('unverified', false))[0], /login=failed/);
  const [submittedReturn, accountA] = await login('account-a');
  assert.equal(submittedReturn, returnTo);
  assert.equal((await gate(endpoint, accountA, {}, 'https://foreign.example')).status, 403);
  for (let n = 0; n < 2; n++) {
    assert.equal((await gate(endpoint, accountA, {})).status, 303);
  }
  assert.match(await (await gate(root, accountA)).text(), /Menunggu persetujuan/);
  assert.equal((await gate('/ksi-bedah-questions.abc.json', accountA)).status, 403);
  const { members } = await (await admin(owner)).json();
  assert.equal(members.length, 1);
  assert.equal(members[0].status, 'pending');
  const userId = members[0].user_id;
  assert.equal((await admin(accountA, { userId, action: 'approve' })).status, 403);
  assert.equal((await admin(owner, { userId, action: 'approve' })).status, 200);
  const allowed = await gate('/modul/osce-ksi.html', accountA);
  assert.equal(await allowed.text(), 'fixture material');
  assert.equal(allowed.headers.get('Cache-Control'), 'private, no-store');
  const [, accountB] = await login('account-b');
  await gate(endpoint, accountB, {});
  const pending = (await (await admin(owner)).json()).members.find(member => member.email === 'account-b@example.org');
  assert.equal((await admin(owner, { userId: pending.user_id, action: 'reject' })).status, 200);
  assert.equal((await gate(root, accountB)).status, 403);
  assert.equal((await admin(owner, { userId, action: 'block' })).status, 200);
  assert.equal((await gate(root, accountA)).status, 403);
  assert.match((await login('account-a'))[0], /login=blocked/);
  assert.equal((await gate(endpoint, accountA, {})).status, 401);
  assert.equal((await admin(owner, { userId, action: 'unblock' })).status, 200);
  const [, newA] = await login('account-a');
  assert.equal((await gate(root, newA)).status, 403);
  assert.equal((await gate(endpoint, newA, {})).status, 303);
  await admin(owner, { userId, action: 'approve' });
  assert.equal((await gate(root, accountA)).status, 403);
  assert.equal((await gate(root, newA)).status, 200);
  const decisions = (await (await admin(owner)).json()).decisions;
  assert.equal(decisions.length, 5);
  assert.ok(decisions.every(decision => decision.actor === 'fixture-owner' && decision.decided_at));
  sqlite.close();
});
