import {
  Currency,
  getTaxRate,
  hasVat,
  InvoiceType,
  invoiceTypeReasons,
  isStoppageTax,
  isWithholdingTax,
  Tax,
  Type,
  Unit,
} from './enums.js';
import { InvalidArgumentError, InvalidFormatError } from './errors.js';

export type TaxLine = {
  tax: string;
  rate: number;
  amount: number;
  vat: number;
};

type ImportState = { imported: boolean; dirty: boolean; safe: boolean };
const importStates = new WeakMap<Function, ImportState>();

function importState(owner: Function): ImportState {
  let state = importStates.get(owner);
  if (!state) {
    state = { imported: false, dirty: false, safe: false };
    importStates.set(owner, state);
  }
  return state;
}

function mapImportKeys(data: Record<string, unknown>, mapping: Record<string, string>): Record<string, unknown> {
  const reverse = Object.fromEntries(Object.entries(mapping).map(([source, destination]) => [destination, source]));
  return Object.fromEntries(Object.entries(data).map(([key, value]) => [reverse[key] ?? key, value]));
}

function importFlags(target: object): ImportState {
  return importState(target.constructor);
}

function markImported(owner: Function, safe = false): void {
  const state = importState(owner);
  state.imported = true;
  state.safe = safe || state.safe;
}

export interface DraftModel {
  uuid: string;
  vknTckn: string;
  tarih: string;
  saat: string;
  malHizmetListe: Array<{ export(): Record<string, unknown> }>;
  export(): Record<string, unknown>;
}

type InvoiceItemInput = Partial<InvoiceItemModel> & Pick<
  InvoiceItemModel,
  'malHizmet' | 'miktar' | 'birimFiyat' | 'kdvOrani'
>;

export class InvoiceItemModel {
  malHizmet!: string;
  miktar!: number;
  birim!: Unit;
  birimFiyat!: number;
  kdvOrani!: number;
  iskontoOrani!: number;
  iskontoTipi!: string;
  iskontoNedeni!: string;
  fiyat!: number;
  iskontoTutari!: number;
  malHizmetTutari!: number;
  kdvTutari!: number;
  tevkifatKodu!: number;
  ozelMatrahNedeni!: number;
  ozelMatrahTutari!: number;
  gtip!: string;
  taxes: TaxLine[] = [];

  constructor(input: InvoiceItemInput) {
    Object.assign(this, {
      birim: Unit.Adet,
      iskontoOrani: 0,
      iskontoTipi: 'İskonto',
      iskontoNedeni: '',
      fiyat: undefined,
      iskontoTutari: undefined,
      malHizmetTutari: undefined,
      kdvTutari: undefined,
      tevkifatKodu: 0,
      ozelMatrahNedeni: 0,
      ozelMatrahTutari: 0,
      gtip: '',
      ...input,
    });
    if (![0, 1, 8, 10, 18, 20].includes(this.kdvOrani)) {
      throw new RangeError('Geçersiz KDV oranı.');
    }
    if (!['İskonto', 'Arttırım'].includes(this.iskontoTipi)) {
      throw new RangeError('Geçersiz iskonto tipi.');
    }
    if (!this.isImported()) {
      this.fiyat ||= this.miktar * this.birimFiyat;
      this.iskontoTutari ||= (this.fiyat * this.iskontoOrani) / 100;
      if (!this.malHizmetTutari) {
        this.malHizmetTutari = this.iskontoTipi === 'Arttırım'
          ? this.fiyat + this.iskontoTutari
          : this.fiyat - this.iskontoTutari;
      }
      this.kdvTutari ||= (this.malHizmetTutari * this.kdvOrani) / 100;
    }
  }

  static get isImported(): boolean { return importState(this).imported; }
  static set isImported(value: boolean) { importState(this).imported = value; }
  static get isImportedDirty(): boolean { return importState(this).dirty; }
  static set isImportedDirty(value: boolean) { importState(this).dirty = value; }
  static get isImportedSafe(): boolean { return importState(this).safe; }
  static set isImportedSafe(value: boolean) { importState(this).safe = value; }
  isImported(): boolean { return importFlags(this).imported; }
  isImportedDirty(): boolean { const state = importFlags(this); return state.imported && state.dirty; }
  isImportedClean(): boolean { const state = importFlags(this); return state.imported && !state.dirty; }
  isImportedFromModel(): boolean { const state = importFlags(this); return state.imported && !state.safe; }
  isImportedSafe(): boolean { return importFlags(this).safe; }

  static modelMap(input: Record<string, unknown>): Record<string, unknown> {
    return mapImportKeys(input, { iskontoTipi: 'iskontoArttm' });
  }

  getTaxes(): TaxLine[] {
    return [...this.taxes];
  }

  addTaxFromArray(
    taxes: Array<{ tax: Tax | string; rate: number; amount?: number; vat?: number }>
      | { tax: Tax | string; rate: number; amount?: number; vat?: number },
  ): this {
    const entries = Array.isArray(taxes) ? taxes : [taxes];
    for (const entry of entries) this.addTax(entry.tax, entry.rate, entry.amount ?? 0, entry.vat ?? 0);
    return this;
  }

  totalTaxAmount(filter?: (tax: TaxLine, index: number) => boolean): number {
    return this.taxes.reduce((total, tax, index) => total + (filter && !filter(tax, index) ? 0 : tax.amount), 0);
  }

  totalTaxVat(filter?: (tax: TaxLine, index: number) => boolean): number {
    return this.taxes.reduce((total, tax, index) => total + (filter && !filter(tax, index) ? 0 : tax.vat), 0);
  }

  toArray(): Record<string, unknown> {
    return { ...(this as any), taxes: [...this.taxes] };
  }

  each(callback: (value: unknown, key: string, model: this) => void): this {
    for (const [key, value] of Object.entries(this.toArray())) callback(value, key, this);
    return this;
  }

  map(callback: (value: unknown, key: string, model: this) => unknown): this {
    for (const [key, value] of Object.entries(this.toArray())) {
      if (key === 'taxes') continue;
      const mapped = callback(value, key, this);
      if (key in this) (this as any)[key] = mapped;
    }
    return this;
  }

  static new(input: InvoiceItemInput | Record<string, unknown>): InvoiceItemModel {
    return new InvoiceItemModel(input as InvoiceItemInput);
  }

  static import(input: Record<string, any>): InvoiceItemModel {
    markImported(this);
    return InvoiceItemModel.importFromApi(input);
  }

  static importFromApi(input: Record<string, any>): InvoiceItemModel {
    markImported(this, true);
    input = InvoiceItemModel.modelMap(input);
    const taxEntries: Array<{ tax: string; rate: number; amount: number; vat: number }> = [];
    for (const [key, value] of Object.entries(input)) {
      const match = /^V(.+?)(Orani|Tutari|KdvTutari)$/.exec(key);
      if (!match) continue;
      const [, code, field] = match;
      let entry = taxEntries.find(tax => tax.tax === code);
      if (!entry) {
        entry = { tax: code!, rate: 0, amount: 0, vat: 0 };
        taxEntries.push(entry);
      }
      if (field === 'Orani') entry.rate = Number(value);
      if (field === 'Tutari') entry.amount = Number(value);
      if (field === 'KdvTutari') entry.vat = Number(value);
    }
    const model = new InvoiceItemModel({
      malHizmet: String(input.malHizmet ?? ''),
      miktar: Number(input.miktar ?? 0),
      birim: input.birim ?? Unit.Adet,
      birimFiyat: Number(input.birimFiyat ?? 0),
      kdvOrani: Number(input.kdvOrani ?? 0),
      iskontoTipi: input.iskontoArttm ?? input.iskontoTipi ?? 'İskonto',
      ...input,
    });
    model.taxes = taxEntries;
    return model;
  }

  prepare(parent: InvoiceModel): this {
    if (parent.faturaTipi === InvoiceType.Tevkifat && this.tevkifatKodu) {
      const rate = getTaxRate(Tax.KDVTevkifat, this.tevkifatKodu);
      if (rate === false) throw new InvalidArgumentError('Geçerli bir Tevkifat Kodu belirtilmeli.', this);
      this.addTax(Tax.KDVTevkifat, rate);
    }
    if (parent.faturaTipi === InvoiceType.OzelMatrah && this.ozelMatrahNedeni) {
      if (!(this.ozelMatrahNedeni in invoiceTypeReasons(parent.faturaTipi))) {
        throw new InvalidArgumentError('Geçerli bir Özel Matrah nedeni belirtilmeli.', this);
      }
      this.kdvTutari = this.ozelMatrahTutari * this.kdvOrani / 100 + this.totalTaxVat();
    }
    if (parent.faturaTipi === InvoiceType.Istisna && this.gtip && !/^\d{12}$/.test(this.gtip)) {
      throw new InvalidFormatError('GTIP 12 hane olmak zorunda.', this);
    }
    return this;
  }

  getTotals(): Record<string, number> {
    return {
      birimFiyat: this.birimFiyat,
      fiyat: this.fiyat,
      iskontoTutari: this.iskontoTutari,
      malHizmetTutari: this.malHizmetTutari,
      kdvTutari: this.kdvTutari,
      ozelMatrahTutari: this.ozelMatrahTutari,
    };
  }

  addTax(tax: Tax | string, rate: number, amount = 0, vat = 0): this {
    if (this.isImported()) importFlags(this).dirty = true;
    const taxCode = String(tax);
    let taxableBase = taxCode === Tax.KDVTevkifat
      ? this.kdvTutari
      : this.malHizmetTutari;
    if (taxCode === Tax.OTV1ListeTevkifat) {
      taxableBase *= this.miktar;
    }
    const taxAmount = amount || (taxableBase * rate) / 100;
    const vatAmount = vat || (hasVat(taxCode) ? (taxAmount * this.kdvOrani) / 100 : 0);
    const existing = this.taxes.findIndex(line => line.tax === taxCode);
    const taxLine = { tax: taxCode, rate, amount: taxAmount, vat: vatAmount };
    if (existing < 0) this.taxes.push(taxLine);
    else this.taxes[existing] = taxLine;
    this.kdvTutari += vatAmount;
    return this;
  }

  get subtotal(): number {
    return this.malHizmetTutari;
  }

  export(): Record<string, unknown> {
    return {
      malHizmet: this.malHizmet,
      miktar: this.miktar,
      birim: this.birim,
      birimFiyat: this.birimFiyat,
      kdvOrani: this.kdvOrani,
      iskontoOrani: this.iskontoOrani,
      iskontoArttm: this.iskontoTipi,
      iskontoNedeni: this.iskontoNedeni,
      fiyat: this.fiyat,
      iskontoTutari: this.iskontoTutari,
      malHizmetTutari: this.malHizmetTutari,
      kdvTutari: this.kdvTutari,
      tevkifatKodu: this.tevkifatKodu,
      ozelMatrahNedeni: this.ozelMatrahNedeni,
      ozelMatrahTutari: this.ozelMatrahTutari,
      gtip: this.gtip,
      ...this.exportTaxFields(),
    };
  }

  private exportTaxFields(): Record<string, number> {
    const fields: Record<string, number> = {};
    for (const tax of this.taxes) {
      fields[`V${tax.tax}Orani`] = tax.rate;
      fields[`V${tax.tax}Tutari`] = tax.amount;
      if (tax.vat) fields[`V${tax.tax}KdvTutari`] = tax.vat;
    }
    return fields;
  }
}

export class InvoiceReturnItemModel {
  constructor(public faturaNo: string, public duzenlenmeTarihi: string) {
    if (!/^GIB[a-zA-Z0-9]{13}$/.test(faturaNo)) {
      throw new InvalidFormatError('Fatura numarası geçerli formatta değil.', faturaNo);
    }
    if (!/(0[1-9]|1[0-9]|2[0-9]|3(0|1))\/(0[1-9]|1[0-2])\/\d{4}/.test(duzenlenmeTarihi)) {
      throw new InvalidFormatError('Tarih geçerli formatta değil.', duzenlenmeTarihi);
    }
  }

  toArray(): Record<string, string> {
    return { faturaNo: this.faturaNo, duzenlenmeTarihi: this.duzenlenmeTarihi };
  }

  static new(input: Record<string, string> | [string, string]): InvoiceReturnItemModel {
    return Array.isArray(input)
      ? new InvoiceReturnItemModel(input[0], input[1])
      : new InvoiceReturnItemModel(input.faturaNo!, input.duzenlenmeTarihi!);
  }
}

export class InvoiceModel implements DraftModel {
  uuid = '';
  belgeNumarasi = '';
  tarih = new Date().toLocaleDateString('en-GB');
  saat = new Date().toTimeString().slice(0, 8);
  paraBirimi = Currency.TRY;
  hangiTip = Type.eArsivFatura;
  dovizKuru = 0;
  faturaTipi = InvoiceType.Satis;
  malHizmetListe: InvoiceItemModel[] = [];
  iadeListe: InvoiceReturnItemModel[] = [];

  static get isImported(): boolean { return importState(this).imported; }
  static set isImported(value: boolean) { importState(this).imported = value; }
  static get isImportedDirty(): boolean { return importState(this).dirty; }
  static set isImportedDirty(value: boolean) { importState(this).dirty = value; }
  static get isImportedSafe(): boolean { return importState(this).safe; }
  static set isImportedSafe(value: boolean) { importState(this).safe = value; }
  isImported(): boolean { return importFlags(this).imported; }
  isImportedDirty(): boolean { const state = importFlags(this); return state.imported && state.dirty; }
  isImportedClean(): boolean { const state = importFlags(this); return state.imported && !state.dirty; }
  isImportedFromModel(): boolean { const state = importFlags(this); return state.imported && !state.safe; }
  isImportedSafe(): boolean { return importFlags(this).safe; }

  static modelMap(input: Record<string, unknown>): Record<string, unknown> {
    return mapImportKeys(input, {
      uuid: 'faturaUuid', tarih: 'faturaTarihi', dovizKuru: 'dovzTLkur', adres: 'bulvarcaddesokak',
      iadeListe: 'iadeTable', malHizmetListe: 'malHizmetTable', hesaplananKdv: 'hesaplanankdv',
      malHizmetToplamTutari: 'malhizmetToplamTutari',
    });
  }

  constructor(public vknTckn: string, public fields: Record<string, unknown> = {}) {
    Object.assign(this, fields);
    this.paraBirimi = String(this.paraBirimi) as Currency;
    this.hangiTip = String(this.hangiTip ?? Type.eArsivFatura) as Type;
    if (Array.isArray(this.malHizmetListe) && this.malHizmetListe.length) {
      this.malHizmetListe = this.malHizmetListe.map(item => item instanceof InvoiceItemModel
        ? item : InvoiceItemModel.importFromApi(item as any));
    }
    if (this.paraBirimi !== Currency.TRY && !this.dovizKuru) {
      throw new InvalidArgumentError('Kur bilgisi belirtilmedi.', fields);
    }
    if (Array.isArray(this.iadeListe) && this.iadeListe.length) {
      this.iadeListe = this.iadeListe.map(item => item instanceof InvoiceReturnItemModel ? item : InvoiceReturnItemModel.new(item as any));
    }
  }

  static new(vknTckn: string, fields: Record<string, unknown> = {}): InvoiceModel {
    return new InvoiceModel(vknTckn, fields);
  }

  static import(data: Record<string, any>): InvoiceModel {
    markImported(this);
    const safe = importState(this).safe;
    const model = InvoiceModel.importFromApi(data);
    importState(this).safe = safe;
    return model;
  }

  toArray(): Record<string, unknown> {
    return { ...this.fields, vknTckn: this.vknTckn, uuid: this.uuid, belgeNumarasi: this.belgeNumarasi,
      tarih: this.tarih, saat: this.saat, paraBirimi: this.paraBirimi, dovizKuru: this.dovizKuru,
      faturaTipi: this.faturaTipi, iadeListe: this.iadeListe, malHizmetListe: this.malHizmetListe,
      not: this.fields.not ?? '' };
  }

  each(callback: (value: unknown, key: string, model: this) => void): this {
    for (const [key, value] of Object.entries(this.toArray())) callback(value, key, this);
    return this;
  }

  eachWith<T>(data: Iterable<T>, callback: (model: this, value: T, index: number) => void): this {
    let index = 0;
    for (const value of data) callback(this, value, index++);
    return this;
  }

  map(callback: (value: unknown, key: string, model: this) => unknown): this {
    if (this.isImported()) importFlags(this).dirty = true;
    for (const [key, value] of Object.entries(this.toArray())) {
      const mapped = callback(value, key, this);
      if (key in this) (this as any)[key] = mapped;
      else this.fields[key] = mapped;
    }
    return this;
  }

  getUuid(): string {
    return this.uuid;
  }

  setUuid(uuid: string): this {
    if (uuid && !isUuid(uuid)) throw new InvalidArgumentError('Uuid geçerli formatta değil.', uuid);
    this.uuid = uuid;
    return this;
  }

  static importFromApi(data: Record<string, any>): InvoiceModel {
    markImported(this, true);
    data = InvoiceModel.modelMap(data);
    const uuid = String(data.faturaUuid ?? data.ettn ?? data.uuid ?? '');
    const sourceItems = data.malHizmetListe ?? data.malHizmetTable ?? [];
    const { malHizmetListe: _items, malHizmetTable: _table, ...sourceFields } = data;
    const model = new InvoiceModel(String(data.vknTckn ?? ''), {
      ...sourceFields,
      uuid: String(data.uuid ?? uuid),
      tarih: data.faturaTarihi ?? data.tarih,
      dovizKuru: data.dovzTLkur ?? data.dovizKuru ?? 0,
      paraBirimi: String(data.paraBirimi ?? Currency.TRY),
      faturaTipi: String(data.faturaTipi ?? InvoiceType.Satis),
    });
    if (Array.isArray(sourceItems)) {
      model.malHizmetListe = sourceItems.map((item: Record<string, any>) => InvoiceItemModel.importFromApi(item));
    }
    return model;
  }

  addItem(...items: InvoiceItemModel[]): this {
    if (this.isImported()) importFlags(this).dirty = true;
    this.malHizmetListe.push(...items.map(item => item.prepare(this)));
    return this;
  }

  getItems(toExport = false): Array<InvoiceItemModel | Record<string, unknown>> {
    return toExport ? this.malHizmetListe.map(item => item.export()) : [...this.malHizmetListe];
  }

  getTaxes(): TaxLine[] {
    return this.malHizmetListe.flatMap(item => item.getTaxes());
  }

  mapItems(mapper: (invoice: InvoiceModel, item: InvoiceItemModel, index: number) => InvoiceItemModel): this {
    this.malHizmetListe = this.malHizmetListe.map((item, index) => mapper(this, item, index));
    return this;
  }

  getReturnItems(): InvoiceReturnItemModel[] {
    return [...this.iadeListe];
  }

  setNote(note: string): this {
    this.fields.not = note;
    return this;
  }

  addReturnItem(...items: InvoiceReturnItemModel[]): this {
    if (this.faturaTipi === InvoiceType.Iade) this.iadeListe.push(...items.map(item => item.toArray() as any));
    return this;
  }

  get matrah(): number {
    return this.malHizmetListe.reduce((total, item) => total + item.subtotal, 0);
  }

  get hesaplananKdv(): number {
    return this.malHizmetListe.reduce((total, item) => total + item.kdvTutari, 0);
  }

  get malHizmetToplamTutari(): number {
    return this.malHizmetListe.reduce((total, item) => total + item.fiyat, 0);
  }

  get toplamIskonto(): number {
    const discounts = this.malHizmetListe
      .filter(item => item.iskontoTipi === 'İskonto')
      .reduce((total, item) => total + item.iskontoTutari, 0);
    const increases = this.malHizmetListe
      .filter(item => item.iskontoTipi === 'Arttırım')
      .reduce((total, item) => total + item.iskontoTutari, 0);
    return Math.abs(discounts - increases);
  }

  get vergilerToplami(): number {
    const taxes = this.malHizmetListe.flatMap(item => item.taxes);
    const nonWithholding = taxes
      .filter(tax => !isStoppageTax(tax.tax))
      .reduce((total, tax) => total + tax.amount, 0);
    return this.hesaplananKdv + nonWithholding;
  }

  get vergilerDahilToplamTutar(): number {
    return this.matrah + this.vergilerToplami;
  }

  get odenecekTutar(): number {
    const withholding = this.malHizmetListe
      .flatMap(item => item.taxes)
      .filter(tax => isStoppageTax(tax.tax) || isWithholdingTax(tax.tax))
      .reduce((total, tax) => total + tax.amount, 0);
    return this.vergilerDahilToplamTutar - withholding;
  }

  getPaymentTotal(): number {
    return this.odenecekTutar;
  }

  getTotals(): Record<string, number> {
    return {
      matrah: this.matrah,
      malHizmetToplamTutari: this.malHizmetToplamTutari,
      toplamIskonto: this.toplamIskonto,
      hesaplananKdv: this.hesaplananKdv,
      vergilerToplami: this.vergilerToplami,
      vergilerDahilToplamTutar: this.vergilerDahilToplamTutar,
      toplamMasraflar: Number(this.fields.toplamMasraflar ?? 0),
      odenecekTutar: this.odenecekTutar,
    };
  }

  export(): Record<string, unknown> {
    return {
      ...this.fields,
      vknTckn: this.vknTckn,
      hangiTip: this.hangiTip,
      faturaUuid: this.uuid,
      belgeNumarasi: this.belgeNumarasi,
      faturaTarihi: this.tarih,
      saat: this.saat,
      dovzTLkur: this.dovizKuru,
      paraBirimi: this.paraBirimi,
      faturaTipi: this.faturaTipi,
      malHizmetTable: this.malHizmetListe.map(item => item.export()),
      iadeTable: this.iadeListe,
      matrah: this.matrah,
      malHizmetToplamTutari: this.malHizmetToplamTutari,
      toplamIskonto: this.toplamIskonto,
      hesaplananKdv: this.hesaplananKdv,
      vergilerToplami: this.vergilerToplami,
      vergilerDahilToplamTutar: this.vergilerDahilToplamTutar,
      toplamMasraflar: Number(this.fields.toplamMasraflar ?? 0),
      odenecekTutar: this.odenecekTutar,
    };
  }
}

export class InvoiceItem extends InvoiceItemModel {}
export class Invoice extends InvoiceModel {}

export class ProducerReceiptItemModel {
  readonly malHizmetTutari!: number;
  readonly gvStopajTutari!: number;
  private taxes: TaxLine[] = [];

  static get isImported(): boolean { return importState(this).imported; }
  static set isImported(value: boolean) { importState(this).imported = value; }
  static get isImportedDirty(): boolean { return importState(this).dirty; }
  static set isImportedDirty(value: boolean) { importState(this).dirty = value; }
  static get isImportedSafe(): boolean { return importState(this).safe; }
  static set isImportedSafe(value: boolean) { importState(this).safe = value; }
  isImported(): boolean { return importFlags(this).imported; }
  isImportedDirty(): boolean { const state = importFlags(this); return state.imported && state.dirty; }
  isImportedClean(): boolean { const state = importFlags(this); return state.imported && !state.dirty; }
  isImportedFromModel(): boolean { const state = importFlags(this); return state.imported && !state.safe; }
  isImportedSafe(): boolean { return importFlags(this).safe; }
  static modelMap(input: Record<string, unknown>): Record<string, unknown> { return { ...input }; }
  constructor(
    public malHizmet: string,
    public miktar: number,
    public birim: Unit,
    public birimFiyat: number,
    public gvStopajOrani: number,
  ) {
    if (!this.isImported()) {
      this.malHizmetTutari = this.miktar * this.birimFiyat;
      this.gvStopajTutari = this.malHizmetTutari * this.gvStopajOrani / 100;
      this.addTax(Tax.GVStopaj, this.gvStopajOrani, this.gvStopajTutari);
    }
  }

  static new(input: Record<string, any>): ProducerReceiptItemModel {
    return new ProducerReceiptItemModel(String(input.malHizmet ?? ''), Number(input.miktar ?? 0), input.birim ?? Unit.Adet,
      Number(input.birimFiyat ?? 0), Number(input.gvStopajOrani ?? 0));
  }

  static import(input: Record<string, any>): ProducerReceiptItemModel {
    markImported(this);
    return Object.assign(ProducerReceiptItemModel.new(input), input);
  }

  static importFromApi(input: Record<string, any>): ProducerReceiptItemModel {
    markImported(this, true);
    return ProducerReceiptItemModel.import(input);
  }

  toArray(): Record<string, unknown> {
    return { malHizmet: this.malHizmet, miktar: this.miktar, birim: this.birim,
      birimFiyat: this.birimFiyat, gvStopajOrani: this.gvStopajOrani,
      malHizmetTutari: this.malHizmetTutari, gvStopajTutari: this.gvStopajTutari, taxes: this.getTaxes() };
  }

  addTax(tax: Tax | string, rate: number, amount = 0): this {
    if (this.isImported()) importFlags(this).dirty = true;
    const taxCode = String(tax);
    const taxAmount = amount || ((taxCode === Tax.BorsaTescil
      ? this.malHizmetTutari - this.totalTaxAmount(line => line.tax !== Tax.BorsaTescil)
      : this.malHizmetTutari) * rate / 100);
    const index = this.taxes.findIndex(line => line.tax === taxCode);
    const line = { tax: taxCode, rate, amount: taxAmount, vat: 0 };
    if (index < 0) this.taxes.push(line); else this.taxes[index] = line;
    return this;
  }

  addTaxFromArray(
    taxes: Array<{ tax: Tax | string; rate: number; amount?: number }>
      | { tax: Tax | string; rate: number; amount?: number },
  ): this {
    for (const entry of Array.isArray(taxes) ? taxes : [taxes]) this.addTax(entry.tax, entry.rate, entry.amount ?? 0);
    return this;
  }

  getTaxes(): TaxLine[] { return this.taxes.map(tax => ({ ...tax })); }
  totalTaxAmount(filter?: (tax: TaxLine, index: number) => boolean): number {
    return this.taxes.reduce((total, tax, index) => total + (filter && !filter(tax, index) ? 0 : tax.amount), 0);
  }
  totalTaxVat(filter?: (tax: TaxLine, index: number) => boolean): number {
    return this.taxes.reduce((total, tax, index) => total + (filter && !filter(tax, index) ? 0 : tax.vat), 0);
  }
  prepare(_parent: ProducerReceiptModel): this { return this; }
  getTotals(): Record<string, number> { return { birimFiyat: this.birimFiyat, malHizmetTutari: this.malHizmetTutari }; }

  export(): Record<string, unknown> {
    return {
      malHizmet: this.malHizmet,
      miktar: this.miktar,
      birim: this.birim,
      birimFiyat: this.birimFiyat,
      gvStopajOrani: this.gvStopajOrani,
      malHizmetTutari: this.malHizmetTutari,
      gvStopajTutari: this.gvStopajTutari,
      ...Object.fromEntries(this.taxes.flatMap(tax => [
        [`v${tax.tax}Orani`, tax.rate], [`v${tax.tax}Tutari`, tax.amount],
      ])),
    };
  }
}

export class SelfEmployedReceiptItemModel {
  readonly gvStopajTutari!: number;
  readonly netUcret!: number;
  readonly kdvTutari!: number;
  readonly kdvTevkifatTutari!: number;
  readonly netAlinan!: number;
  static get isImported(): boolean { return importState(this).imported; }
  static set isImported(value: boolean) { importState(this).imported = value; }
  static get isImportedDirty(): boolean { return importState(this).dirty; }
  static set isImportedDirty(value: boolean) { importState(this).dirty = value; }
  static get isImportedSafe(): boolean { return importState(this).safe; }
  static set isImportedSafe(value: boolean) { importState(this).safe = value; }
  isImported(): boolean { return importFlags(this).imported; }
  isImportedDirty(): boolean { const state = importFlags(this); return state.imported && state.dirty; }
  isImportedClean(): boolean { const state = importFlags(this); return state.imported && !state.dirty; }
  isImportedFromModel(): boolean { const state = importFlags(this); return state.imported && !state.safe; }
  isImportedSafe(): boolean { return importFlags(this).safe; }
  static modelMap(input: Record<string, unknown>): Record<string, unknown> {
    return mapImportKeys(input, { gvStopajOrani: 'stopaj', kdvOrani: 'kdv' });
  }
  constructor(
    public neIcinAlindigi: string,
    public brutUcret: number,
    public kdvOrani: number,
    public gvStopajOrani = 0,
    public kdvTevkifatOrani = 0,
  ) {
    if (![0, 1, 8, 10, 18, 20].includes(this.kdvOrani)) {
      throw new InvalidArgumentError('Geçersiz KDV oranı.', this);
    }
    if (!this.isImported()) {
      this.gvStopajTutari = this.brutUcret * this.gvStopajOrani / 100;
      this.netUcret = this.brutUcret - this.gvStopajTutari;
      this.kdvTutari = this.brutUcret * this.kdvOrani / 100;
      this.kdvTevkifatTutari = this.kdvTutari * this.kdvTevkifatOrani / 100;
      this.netAlinan = this.netUcret + this.kdvTutari - this.kdvTevkifatTutari;
    }
  }

  static new(input: Record<string, any>): SelfEmployedReceiptItemModel {
    return new SelfEmployedReceiptItemModel(String(input.neIcinAlindigi ?? ''), Number(input.brutUcret ?? 0),
      Number(input.kdv ?? input.kdvOrani ?? 0), Number(input.stopaj ?? input.gvStopajOrani ?? 0),
      Number(input.kdvTevkifatOrani ?? 0));
  }
  static import(input: Record<string, any>): SelfEmployedReceiptItemModel {
    markImported(this);
    input = SelfEmployedReceiptItemModel.modelMap(input);
    return Object.assign(SelfEmployedReceiptItemModel.new(input), input);
  }
  static importFromApi(input: Record<string, any>): SelfEmployedReceiptItemModel {
    markImported(this, true);
    return SelfEmployedReceiptItemModel.import(input);
  }
  toArray(): Record<string, unknown> { return { ...this.export() }; }
  prepare(_parent: SelfEmployedReceiptModel): this { return this; }
  getTotals(): Record<string, number> {
    return { brutUcret: this.brutUcret, netUcret: this.netUcret, gvStopajTutari: this.gvStopajTutari,
      kdvTutari: this.kdvTutari, kdvTevkifatTutari: this.kdvTevkifatTutari, netAlinan: this.netAlinan };
  }

  export(): Record<string, unknown> {
    return {
      neIcinAlindigi: this.neIcinAlindigi,
      brutUcret: this.brutUcret,
      kdv: this.kdvOrani,
      stopaj: this.gvStopajOrani,
      kdvTevkifatOrani: this.kdvTevkifatOrani,
      gvStopajTutari: this.gvStopajTutari,
      netUcret: this.netUcret,
      kdvTutari: this.kdvTutari,
      kdvTevkifatTutari: this.kdvTevkifatTutari,
      netAlinan: this.netAlinan,
    };
  }
}

class ReceiptModel implements DraftModel {
  uuid = '';
  tarih: string;
  saat: string;
  items: Array<{ export(): Record<string, unknown> }> = [];
  malHizmetListe: Array<{ export(): Record<string, unknown> }> = this.items;

  static get isImported(): boolean { return importState(this).imported; }
  static set isImported(value: boolean) { importState(this).imported = value; }
  static get isImportedDirty(): boolean { return importState(this).dirty; }
  static set isImportedDirty(value: boolean) { importState(this).dirty = value; }
  static get isImportedSafe(): boolean { return importState(this).safe; }
  static set isImportedSafe(value: boolean) { importState(this).safe = value; }
  isImported(): boolean { return importFlags(this).imported; }
  isImportedDirty(): boolean { const state = importFlags(this); return state.imported && state.dirty; }
  isImportedClean(): boolean { const state = importFlags(this); return state.imported && !state.dirty; }
  isImportedFromModel(): boolean { const state = importFlags(this); return state.imported && !state.safe; }
  isImportedSafe(): boolean { return importFlags(this).safe; }
  static modelMap(input: Record<string, unknown>): Record<string, unknown> { return { ...input }; }

  constructor(public fields: Record<string, unknown> = {}) {
    this.uuid = String(fields.uuid ?? '');
    this.tarih = String(fields.tarih ?? new Date().toLocaleDateString('en-GB'));
    this.saat = String(fields.saat ?? new Date().toTimeString().slice(0, 8));
    const existing = fields.malHizmetListe;
    if (Array.isArray(existing)) this.items = existing as Array<{ export(): Record<string, unknown> }>;
    this.malHizmetListe = this.items;
  }

  static new<T extends ReceiptModel>(this: new (fields?: Record<string, unknown>) => T, fields: Record<string, unknown> = {}): T {
    return new this(fields);
  }

  static import<T extends ReceiptModel>(this: new (fields?: Record<string, unknown>) => T, fields: Record<string, unknown>): T {
    markImported(this);
    return new this(fields);
  }

  static importFromApi<T extends ReceiptModel>(this: new (fields?: Record<string, unknown>) => T, fields: Record<string, unknown>): T {
    markImported(this, true);
    return new this(fields);
  }

  toArray(): Record<string, unknown> {
    return { ...this.fields, uuid: this.uuid, tarih: this.tarih, saat: this.saat, malHizmetListe: this.items };
  }

  each(callback: (value: unknown, key: string, model: this) => void): this {
    for (const [key, value] of Object.entries(this.toArray())) callback(value, key, this);
    return this;
  }

  eachWith<T>(data: Iterable<T>, callback: (model: this, value: T, index: number) => void): this {
    let index = 0;
    for (const value of data) callback(this, value, index++);
    return this;
  }

  map(callback: (value: unknown, key: string, model: this) => unknown): this {
    if (this.isImported()) importFlags(this).dirty = true;
    for (const [key, value] of Object.entries(this.toArray())) {
      const mapped = callback(value, key, this);
      if (key in this) (this as any)[key] = mapped;
      else this.fields[key] = mapped;
    }
    return this;
  }

  get vknTckn(): string {
    return String(this.fields.vknTckn ?? '');
  }

  getUuid(): string {
    return this.uuid;
  }

  getItems(toExport = false): Array<any> {
    return toExport ? this.items.map(item => item.export()) : [...this.items];
  }

  mapItems(mapper: (model: this, item: any, index: number) => any): this {
    this.items = this.items.map((item, index) => mapper(this, item, index));
    this.malHizmetListe = this.items;
    return this;
  }

  getTaxes(): TaxLine[] {
    return this.items.flatMap(item => typeof (item as any).getTaxes === 'function' ? (item as any).getTaxes() : []);
  }

  setUuid(uuid: string): this {
    if (uuid && !isUuid(uuid)) throw new InvalidArgumentError('Uuid geçerli formatta değil.', uuid);
    this.uuid = uuid;
    return this;
  }

  setNote(note: string): this {
    this.fields.not = note;
    return this;
  }

  addItem<T extends { export(): Record<string, unknown> }>(...items: T[]): this {
    if (this.isImported()) importFlags(this).dirty = true;
    this.items.push(...items);
    return this;
  }

  export(): Record<string, unknown> {
    this.malHizmetListe = this.items;
    return {
      ...this.fields,
      uuid: this.uuid,
      tarih: this.tarih,
      saat: this.saat,
      malHizmetListe: this.items.map(item => item.export()),
    };
  }
}

export class ProducerReceiptModel extends ReceiptModel {
  constructor(fields: Record<string, unknown> = {}) {
    super(fields);
    this.items = this.items.map(item => {
      if (item instanceof ProducerReceiptItemModel) return item;
      const source = item as Record<string, any>;
      return ProducerReceiptItemModel.importFromApi(source);
    });
    this.malHizmetListe = this.items;
  }

  get malHizmetToplamTutari(): number {
    return this.items.reduce((total, item) => total + (item as ProducerReceiptItemModel).malHizmetTutari, 0);
  }

  get odenecekTutar(): number {
    const withholding = this.getTaxes().reduce((total, tax) => total + tax.amount, 0);
    return this.malHizmetToplamTutari - withholding;
  }

  getPaymentTotal(): number {
    return this.odenecekTutar;
  }

  getTotals(): Record<string, number> {
    return {
      malHizmetToplamTutari: this.malHizmetToplamTutari,
      vergilerDahilToplamTutar: this.malHizmetToplamTutari,
      odenecekTutar: this.odenecekTutar,
    };
  }

  override export(): Record<string, unknown> {
    const base = super.export();
    return {
      ...base,
      teslimTarih: this.fields.teslimTarihi ?? '',
      mustahsilTable: base.malHizmetListe,
      malhizmetToplamTutari: this.malHizmetToplamTutari,
      vergilerDahilToplamTutar: this.malHizmetToplamTutari,
      odenecekTutar: this.odenecekTutar,
    };
  }
}
export class SelfEmployedReceiptModel extends ReceiptModel {
  constructor(fields: Record<string, unknown> = {}) {
    super(fields);
    this.items = this.items.map(item => {
      if (item instanceof SelfEmployedReceiptItemModel) return item;
      const source = item as Record<string, any>;
      return SelfEmployedReceiptItemModel.importFromApi(source);
    });
    this.malHizmetListe = this.items;
  }

  get brutUcret(): number {
    return this.items.reduce((total, item) => total + (item as SelfEmployedReceiptItemModel).brutUcret, 0);
  }

  get gvStopajTutari(): number {
    return this.items.reduce((total, item) => total + (item as SelfEmployedReceiptItemModel).gvStopajTutari, 0);
  }

  get netUcretTutari(): number {
    return this.items.reduce((total, item) => total + (item as SelfEmployedReceiptItemModel).netUcret, 0);
  }

  get kdvTutari(): number {
    return this.items.reduce((total, item) => total + (item as SelfEmployedReceiptItemModel).kdvTutari, 0);
  }

  get kdvTevkifatTutari(): number {
    return this.items.reduce((total, item) => total + (item as SelfEmployedReceiptItemModel).kdvTevkifatTutari, 0);
  }

  get tahsilEdilenKdv(): number {
    return this.kdvTutari - this.kdvTevkifatTutari;
  }

  get odenecekTutar(): number {
    return this.items.reduce((total, item) => total + (item as SelfEmployedReceiptItemModel).netAlinan, 0);
  }

  getPaymentTotal(): number {
    return this.odenecekTutar;
  }

  override setNote(note: string): this {
    this.fields.aciklama = note;
    return this;
  }

  getTotals(): Record<string, number> {
    return {
      brutUcret: this.brutUcret,
      netUcretTutari: this.netUcretTutari,
      gvStopajTutari: this.gvStopajTutari,
      kdvTutari: this.kdvTutari,
      kdvTevkifatTutari: this.kdvTevkifatTutari,
      tahsilEdilenKdv: this.tahsilEdilenKdv,
      netAlinanToplam: this.odenecekTutar,
    };
  }

  override export(): Record<string, unknown> {
    const base = super.export();
    return {
      ...base,
      ettn: this.uuid,
      adi: this.fields.aliciAdi ?? '',
      soyadi: this.fields.aliciSoyadi ?? '',
      unvan: this.fields.aliciUnvan ?? '',
      bulvarCaddeSokak: this.fields.adres ?? '',
      serbestTable: base.malHizmetListe,
      kur: this.fields.dovizKuru ?? 0,
      brtUcret: this.brutUcret,
      gvStpjTtari: this.gvStopajTutari,
      netUcretTtr: this.netUcretTutari,
      kdvTtri: this.kdvTutari,
      kdvTvkftTtri: this.kdvTevkifatTutari,
      thsilEdilenKdv: this.tahsilEdilenKdv,
      netAlinanToplam: this.odenecekTutar,
    };
  }
}

export class UserDataModel {
  static get isImported(): boolean { return importState(this).imported; }
  static set isImported(value: boolean) { importState(this).imported = value; }
  static get isImportedDirty(): boolean { return importState(this).dirty; }
  static set isImportedDirty(value: boolean) { importState(this).dirty = value; }
  static get isImportedSafe(): boolean { return importState(this).safe; }
  static set isImportedSafe(value: boolean) { importState(this).safe = value; }
  constructor(public fields: Record<string, unknown> = {}) {
    Object.assign(this, fields);
  }

  static new(input: Record<string, unknown> = {}): UserDataModel { return new UserDataModel(input); }

  static importFromApi(input: Record<string, unknown>): UserDataModel {
    markImported(this, true);
    return UserDataModel.import(input);
  }

  static import(input: Record<string, unknown>): UserDataModel {
    markImported(this);
    return new UserDataModel(input);
  }

  static modelMap(input: Record<string, unknown>): Record<string, unknown> { return { ...input }; }

  isImported(): boolean { return importFlags(this).imported; }
  isImportedDirty(): boolean { const state = importFlags(this); return state.imported && state.dirty; }
  isImportedClean(): boolean { const state = importFlags(this); return state.imported && !state.dirty; }
  isImportedFromModel(): boolean { const state = importFlags(this); return state.imported && !state.safe; }
  isImportedSafe(): boolean { return importFlags(this).safe; }

  toArray(): Record<string, unknown> {
    return { ...this.fields };
  }

  export(): Record<string, unknown> {
    return { ...this.fields };
  }

  each(callback: (value: unknown, key: string, model: this) => void): this {
    for (const [key, value] of Object.entries(this.fields)) callback(value, key, this);
    return this;
  }

  eachWith<T>(data: Iterable<T>, callback: (model: this, value: T, index: number) => void): this {
    let index = 0;
    for (const value of data) callback(this, value, index++);
    return this;
  }

  map(callback: (value: unknown, key: string, model: this) => unknown): this {
    if (this.isImported()) importFlags(this).dirty = true;
    for (const [key, value] of Object.entries(this.fields)) {
      const mapped = callback(value, key, this);
      this.fields[key] = mapped;
      (this as any)[key] = mapped;
    }
    return this;
  }
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function validDate(value: string): boolean {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return false;
  const date = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
  return date.getFullYear() === Number(match[3])
    && date.getMonth() === Number(match[2]) - 1
    && date.getDate() === Number(match[1]);
}

