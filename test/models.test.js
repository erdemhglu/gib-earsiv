import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Currency,
  InvoiceItemModel,
  InvoiceModel,
  InvoiceReturnItemModel,
  InvoiceType,
  InvalidArgumentError,
  InvalidFormatError,
  ProducerReceiptModel,
  ProducerReceiptItemModel,
  SelfEmployedReceiptModel,
  SelfEmployedReceiptItemModel,
  Tax,
  Unit,
  UserDataModel,
} from '../dist/index.js';

test('model factories, imports and array conversion preserve model exports', () => {
  const invoice = InvoiceModel.importFromApi({
    vknTckn: '1234567890', faturaUuid: '11111111-1111-4111-8111-111111111111',
    faturaTipi: InvoiceType.Satis, paraBirimi: Currency.TRY,
    malHizmetTable: [{ malHizmet: 'Book', miktar: 2, birim: Unit.Adet, birimFiyat: 10, kdvOrani: 20 }],
  });
  assert.equal(invoice.getUuid(), '11111111-1111-4111-8111-111111111111');
  assert.equal(invoice.getItems()[0].malHizmet, 'Book');
  assert.equal(InvoiceItemModel.import({ malHizmet: 'Pen', miktar: 1, birimFiyat: 2, kdvOrani: 0 }).toArray().malHizmet, 'Pen');
  assert.deepEqual(UserDataModel.import({ ad: 'Ada' }).toArray(), { ad: 'Ada' });
});

test('invoice validates required foreign exchange rates and return references', () => {
  assert.throws(() => new InvoiceModel('123', { paraBirimi: Currency.USD }), InvalidArgumentError);
  const creditNote = new InvoiceModel('123', { faturaTipi: InvoiceType.Iade });
  creditNote.addReturnItem(new InvoiceReturnItemModel('GIB2026000000001', '01/10/2026'));
  assert.deepEqual(creditNote.export().iadeTable, [{ faturaNo: 'GIB2026000000001', duzenlenmeTarihi: '01/10/2026' }]);
  assert.throws(() => new InvoiceReturnItemModel('invalid', '01/10/2026'), InvalidFormatError);
  assert.throws(() => new InvoiceReturnItemModel('GIB2026000000001', 'bad-date'), InvalidFormatError);
});

test('invoice item tax helpers filter totals and import/export tax values', () => {
  const item = InvoiceItemModel.new({ malHizmet: 'Service', miktar: 1, birimFiyat: 100, kdvOrani: 20 });
  item.addTaxFromArray([
    { tax: Tax.Damga, rate: 10, amount: 10 },
    { tax: Tax.GVStopaj, rate: 5, amount: 5 },
  ]);
  assert.equal(item.totalTaxAmount(tax => tax.tax === Tax.Damga), 10);
  assert.equal(item.totalTaxAmount(), 15);
  assert.equal(InvoiceItemModel.importFromApi(item.export()).totalTaxAmount(), 15);
  assert.equal(item.toArray().malHizmet, 'Service');
});

test('receipt models import item arrays and set receipt specific notes', () => {
  const producer = ProducerReceiptModel.importFromApi({
    vknTckn: '123', aliciAdi: 'Ada', malHizmetListe: [{ malHizmet: 'Wheat', miktar: 2, birim: Unit.Kgm, birimFiyat: 5, gvStopajOrani: 10 }],
  });
  assert.equal(producer.getItems()[0].malHizmet, 'Wheat');
  assert.equal(producer.export().mustahsilTable[0].malHizmet, 'Wheat');

  const selfEmployed = SelfEmployedReceiptModel.importFromApi({
    vknTckn: '123', malHizmetListe: [{ neIcinAlindigi: 'Consulting', brutUcret: 100, kdv: 20, stopaj: 10 }],
  });
  selfEmployed.setNote('Consultation');
  assert.equal(selfEmployed.export().aciklama, 'Consultation');
  assert.equal(selfEmployed.getItems()[0].neIcinAlindigi, 'Consulting');
  assert.ok(new ProducerReceiptItemModel('Wheat', 2, Unit.Kgm, 5, 10));
  assert.ok(new SelfEmployedReceiptItemModel('Consulting', 100, 20, 10));
});

test('import state flags, wire key mapping and mutable map behavior match model trait APIs', () => {
  UserDataModel.isImported = false;
  UserDataModel.isImportedDirty = false;
  UserDataModel.isImportedSafe = false;
  const user = UserDataModel.importFromApi({ ad: 'Ada' });
  assert.equal(UserDataModel.isImported, true);
  assert.equal(UserDataModel.isImportedSafe, true);
  assert.equal(UserDataModel.isImportedDirty, false);
  assert.equal(user.isImported(), true);
  assert.equal(user.isImportedSafe(), true);
  assert.equal(user.isImportedClean(), true);

  user.map((value, key, model) => {
    assert.equal(model, user);
    return key === 'ad' ? String(value).toUpperCase() : value;
  });
  assert.equal(user.ad, 'ADA');
  assert.equal(user.export().ad, 'ADA');
  assert.equal(user.isImportedDirty(), true);
  assert.equal(UserDataModel.isImportedDirty, true);

  assert.deepEqual(InvoiceItemModel.modelMap({ iskontoArttm: 'Arttırım' }), { iskontoTipi: 'Arttırım' });
  assert.deepEqual(InvoiceModel.modelMap({ faturaUuid: 'uuid', malHizmetTable: [] }), {
    uuid: 'uuid', malHizmetListe: [],
  });

  UserDataModel.isImported = false;
  UserDataModel.isImportedDirty = false;
  UserDataModel.isImportedSafe = false;
});
