import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, Gib, Invoice, InvoiceItem, SessionExpiredError, Tax, Unit } from '../dist/index.js';

const response = (body, headers = {}) => new Response(
  typeof body === 'string' ? body : JSON.stringify(body),
  { status: 200, headers: { 'content-type': 'application/json', ...headers } },
);

test('login keeps cookies per client and boots portal with token query', async () => {
  const seen = [];
  const fetch = async (url, init) => {
    seen.push({ url, init });
    if (url.endsWith('/assos-login')) {
      const username = new URLSearchParams(init.body).get('userid');
      return response({ token: `tok-${username}` }, { 'set-cookie': `SID=${username}; Path=/` });
    }
    if (url.includes('index.jsp')) {
      return new Response('ok', { headers: { 'set-cookie': 'PORTAL=ready; Path=/' } });
    }
    return response({ data: { sonuc: '1' } });
  };
  const a = await new Gib({ fetch }).login('user', 'pass');
  await a.getPhoneNumber();
  assert.match(seen[1].url, /index\.jsp\?token=tok-user/);
  assert.match(seen[2].init.headers.Cookie, /SID=user/);
  const b = await new Gib({ fetch }).login('other', 'pass');
  await b.getPhoneNumber();
  assert.match(seen.at(-1).init.headers.Cookie, /SID=other/);
  assert.equal(seen.at(-1).init.headers.Cookie, 'SID=other; PORTAL=ready');
});

test('expired reads re-login once while mutations are never replayed', async () => {
  let logins = 0;
  let reads = 0;
  let writes = 0;
  const fetch = async (url, init) => {
    if (url.endsWith('/assos-login')) {
      logins++;
      return response({ token: `t${logins}` });
    }
    if (url.includes('index.jsp')) return new Response('ok');
    const form = new URLSearchParams(init.body);
    if (form.get('cmd') === 'EARSIV_PORTAL_TASLAKLARI_GETIR') {
      reads++;
      return reads === 1
        ? response({ error: '1', messages: [{ type: '4', text: 'Oturum zamanaşımına uğradı' }] })
        : response({ data: [] });
    }
    writes++;
    return response({ error: '1', messages: [{ type: '4', text: 'Oturum zamanaşımına uğradı' }] });
  };
  const gib = new Gib({ fetch }).setCredentials('u', 'p');
  gib.setToken('old');
  assert.deepEqual(await gib.getAll('01/01/2026', '01/01/2026'), []);
  assert.equal(reads, 2);
  assert.equal(logins, 1);
  await assert.rejects(
    () => gib.completeSmsVerification('123', 'oid', ['11111111-1111-4111-8111-111111111111']),
    SessionExpiredError,
  );
  assert.equal(writes, 1);
});

test('draft preflight rejects missing invoice rows before any request', async () => {
  let requests = 0;
  const gib = new Gib({ fetch: async () => { requests++; return response({ data: {} }); } });
  await assert.rejects(() => gib.createDraft({ vknTckn: '123', malHizmetListe: [] }));
  assert.equal(requests, 0);
});

test('document lists use seven-day ranges, then apply filters, limits and projection locally', async () => {
  const requests = [];
  const firstId = '11111111-1111-4111-8111-111111111111';
  const secondId = '22222222-2222-4222-8222-222222222222';
  const thirdId = '33333333-3333-4333-8333-333333333333';
  const rows = [
    { ettn: firstId, belgeTuru: 'FATURA', aliciUnvanAdSoyad: 'Ada Yılmaz' },
    { ettn: secondId, belgeTuru: 'FATURA', aliciUnvanAdSoyad: 'Bora Kaya' },
    { ettn: thirdId, belgeTuru: 'FATURA', aliciUnvanAdSoyad: 'Ada Demir' },
  ];
  const fetch = async (url, init) => {
    if (url.includes('/dispatch')) {
      const form = new URLSearchParams(init.body);
      const payload = JSON.parse(form.get('jp'));
      requests.push(payload);
      return response({ data: rows });
    }
    return response({ data: [] });
  };

  const result = await new Gib({ fetch })
    .findRecipientName('ada')
    .selectColumn('ettn')
    .setLimit(1)
    .getAll('01/01/2026', '20/01/2026');

  assert.equal(requests.length, 3);
  for (const payload of requests) {
    const from = new Date(payload.baslangic.split('/').reverse().join('-'));
    const to = new Date(payload.bitis.split('/').reverse().join('-'));
    assert.ok((to - from) / 86_400_000 <= 7);
    assert.equal(payload.hangiTip, '5000/30000');
  }
  assert.deepEqual(result, [firstId]);
});

test('a later document-range failure rejects the whole list', async () => {
  let calls = 0;
  const fetch = async () => {
    calls++;
    if (calls === 1) return response({ data: [] });
    return response({ data: { hata: 'Invalid date range' } });
  };

  await assert.rejects(() => new Gib({ fetch }).getAll('01/01/2026', '09/01/2026'), ApiError);
  assert.equal(calls, 2);
});

test('document lists reject duplicate ids within one range and merge duplicates across ranges', async () => {
  const uuid = '11111111-1111-4111-8111-111111111111';
  const duplicate = { ettn: uuid, belgeTuru: 'FATURA' };
  const duplicateFetch = async () => response({ data: [duplicate, duplicate] });
  await assert.rejects(() => new Gib({ fetch: duplicateFetch }).getAll('01/01/2026', '01/01/2026'), ApiError);

  let calls = 0;
  const fetch = async () => {
    calls++;
    return response({ data: [duplicate] });
  };
  const gib = new Gib({ fetch });
  const rows = await gib.getAll('01/01/2026', '09/01/2026');
  assert.equal(calls, 2);
  assert.deepEqual(rows, [duplicate]);
  assert.equal(gib.rowCount(), 1);
});

test('new draft gets a UUID only after the same detail matches two consecutive list reads', async () => {
  const uuid = '11111111-1111-4111-8111-111111111111';
  let listReads = 0;
  let detailReads = 0;
  const fetch = async (url, init) => {
    if (url.includes('/dispatch')) {
      const form = new URLSearchParams(init.body);
      const command = form.get('cmd');
      if (command === 'EARSIV_PORTAL_FATURA_OLUSTUR') {
        return response({ data: 'Fatura başarıyla oluşturuldu.' });
      }
      if (command === 'EARSIV_PORTAL_TASLAKLARI_GETIR') {
        listReads++;
        const data = listReads === 1 ? [] : [{ ettn: uuid, aliciVknTckn: '11111111111', belgeTarihi: '11/12/2026' }];
        return response({ data });
      }
      if (command === 'EARSIV_PORTAL_FATURA_GETIR') {
        detailReads++;
        return response({ data: {
          vknTckn: '11111111111',
          faturaTarihi: '11/12/2026',
          saat: '12:30:00',
          odenecekTutar: '120,00',
          paraBirimi: 'TRY',
          malHizmetTable: [{ malHizmet: 'Kalem', miktar: 1, birim: 'C62', birimFiyat: 100, kdvOrani: 20 }],
        } });
      }
    }
    return response({ data: [] });
  };
  const gib = new Gib({ fetch }).setCredentials('test-user', 'test-password');
  const invoice = {
    vknTckn: '11111111111',
    faturaTarihi: '11/12/2026',
    saat: '12:30:00',
    paraBirimi: 'TRY',
    odenecekTutar: 120,
    malHizmetListe: [{ malHizmet: 'Kalem', miktar: 1, birim: 'C62', birimFiyat: 100, kdvOrani: 20 }],
  };

  assert.equal(await gib.createDraft(invoice), true);
  assert.equal(gib.lastId(), uuid);
  assert.equal(listReads, 3);
  assert.equal(detailReads, 2);
});

test('invoice totals include discounts, additions, VAT and withholding', () => {
  const invoice = new Invoice('11111111111');
  const discountedItem = new InvoiceItem({
    malHizmet: 'Discounted',
    miktar: 3,
    birim: Unit.Adet,
    birimFiyat: 100,
    kdvOrani: 20,
    iskontoOrani: 25,
  });
  const increasedItem = new InvoiceItem({
    malHizmet: 'Increased',
    miktar: 1,
    birim: Unit.Adet,
    birimFiyat: 100,
    kdvOrani: 10,
    iskontoOrani: 10,
    iskontoTipi: 'Arttırım',
  });
  discountedItem.addTax(Tax.KDVTevkifat, 50);
  increasedItem.addTax(Tax.Damga, 1, 0.5);
  invoice.addItem(discountedItem, increasedItem);

  assert.equal(invoice.matrah, 335);
  assert.equal(invoice.hesaplananKdv, 56);
  assert.equal(invoice.toplamIskonto, 65);
  assert.equal(invoice.odenecekTutar, 369);
});

test('OTV 1 withholding uses the per-unit taxable base', () => {
  const item = new InvoiceItem({
    malHizmet: 'Fuel',
    miktar: 4,
    birim: Unit.Adet,
    birimFiyat: 25,
    kdvOrani: 20,
  });

  item.addTax(Tax.OTV1ListeTevkifat, 10);

  assert.equal(item.getTaxes()[0].amount, 40);
  assert.equal(item.getTaxes()[0].vat, 8);
  assert.equal(item.kdvTutari, 28);
});
