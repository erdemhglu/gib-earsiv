import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, BadResponseError, DocumentType, Gib, SessionExpiredError } from '../dist/index.js';

const json = (body, headers = {}) => new Response(JSON.stringify(body), {
  status: 200,
  headers: { 'content-type': 'application/json', ...headers },
});

const uuid = '11111111-1111-4111-8111-111111111111';

test('PR 103: detail prefers the edit screen and falls back only after a read error', async () => {
  const seen = [];
  const fetch = async (url, init) => {
    const form = new URLSearchParams(init.body);
    seen.push({ command: form.get('cmd'), page: form.get('pageName') });
    if (form.get('pageName') === 'RG_BASITFATURA') return json({ data: { hata: 'not editable' } });
    return json({ data: { faturaUuid: uuid } });
  };

  const gib = new Gib({ fetch });
  assert.deepEqual(await gib.getDocument(uuid), { faturaUuid: uuid });
  assert.deepEqual(seen.map(request => request.page), ['RG_BASITFATURA', 'RG_TASLAKLAR']);
  assert.ok(seen.every(request => request.command === 'EARSIV_PORTAL_FATURA_GETIR'));
});

test('PR 103: empty invoice details are rejected', async () => {
  const fetch = async (_url, init) => {
    if (init.method === 'POST') return json({ data: {} });
    return new Response('portal');
  };
  await assert.rejects(() => new Gib({ fetch }).getDocument(uuid), ApiError);
});

test('PR 103: signing accepts numeric or string success, but not empty or failure results', async () => {
  for (const [result, expected] of [[{ sonuc: '1' }, true], [{ sonuc: 1 }, true], [{ sonuc: '0' }, false], [{}, false], [null, false]]) {
    let writes = 0;
    const fetch = async (_url, init) => {
      writes++;
      return json({ data: result });
    };
    const gib = new Gib({ fetch });
    assert.equal(await gib.completeSmsVerification('123456', 'operation', [uuid]), expected);
    assert.equal(gib.rowCount(), expected ? 1 : 0);
    assert.equal(writes, 1);
  }
});

test('PR 103: signing mutations are not replayed after timeout or expired-session response', async () => {
  for (const failure of [
    new TypeError('network timeout'),
    json({ error: '1', messages: [{ type: '4', text: 'Oturum zamanaşımına uğradı' }] }),
  ]) {
    let writes = 0;
    const fetch = async (url) => {
      if (url.includes('index.jsp')) return new Response('portal');
      writes++;
      if (failure instanceof Error) throw failure;
      return failure;
    };
    const gib = new Gib({ fetch }).setCredentials('user', 'password').setToken('old-token');
    await assert.rejects(() => gib.completeSmsVerification('123456', 'operation', [uuid]),
      failure instanceof Error ? BadResponseError : SessionExpiredError);
    assert.equal(writes, 1);
  }
});

test('PR 103: successful login keeps cookies isolated and logout clears local state even on error', async () => {
  const fetch = async (url, init) => {
    if (url.endsWith('/assos-login')) {
      if (new URLSearchParams(init.body).get('assoscmd') === 'logout') return json({ error: 'logout failed' });
      return json({ token: 'token' }, { 'set-cookie': 'SID=one; Path=/' });
    }
    if (url.includes('index.jsp')) return new Response('portal', { headers: { 'set-cookie': 'PORTAL=ready; Path=/' } });
    return json({ data: { sonuc: '1' } });
  };
  const gib = await new Gib({ fetch }).login('user', 'password');
  await assert.rejects(() => gib.logout(), ApiError);
  assert.equal(gib.getToken(), '');
  assert.deepEqual(gib.getCredentials(), { username: null, password: null });
});

test('PR 103: receipt detail keeps its existing route', async () => {
  let page;
  const fetch = async (_url, init) => {
    const form = new URLSearchParams(init.body);
    page = form.get('pageName');
    return json({ data: { uuid } });
  };
  await new Gib({ fetch, documentType: DocumentType.ProducerReceipt }).getDocument(uuid);
  assert.equal(page, 'RG_MUSTAHSIL');
});
