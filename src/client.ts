import { randomUUID } from 'node:crypto';
import { createHash } from 'node:crypto';
import { mkdir, open, readFile, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  ApiError,
  BadResponseError,
  DraftCorrelationError,
  DraftPreflightError,
  InvalidArgumentError,
  InvalidFormatError,
  SessionExpiredError,
} from './errors.js';
import { DocumentType } from './enums.js';
import { DraftModel, InvoiceModel, UserDataModel } from './models.js';

export type FetchLike = typeof fetch;
export class GibClient {
  private static readonly draftLocks = new Set<string>();
  private token = '';
  private username = '';
  private password = '';
  private cookies = new Map<string, string>();
  private ready = false;
  private test = false;
  private filters: Record<string, unknown> = {};
  private limit = 0;
  private offset = 0;
  private ascending = false;
  private count = 0;
  private last = '';
  private column: [string, string?] | null = null;
  constructor(options: { fetch?: FetchLike; documentType?: DocumentType; testMode?: boolean } | DocumentType = {}) {
    const config = typeof options === 'string' ? { documentType: options } : options;
    this.fetcher = config.fetch ?? fetch;
    this.test = config.testMode ?? false;
    this.documentType = config.documentType ?? DocumentType.Invoice;
  }
  private fetcher: FetchLike;
  private documentType: DocumentType;

  private get base(): string {
    return this.test
      ? 'https://earsivportaltest.efatura.gov.tr'
      : 'https://earsivportal.efatura.gov.tr';
  }

  getGateway(path: 'esign' | 'login' | 'dispatch' | 'download'): string {
    const paths = {
      esign: '/earsiv-services/esign',
      login: '/earsiv-services/assos-login',
      dispatch: '/earsiv-services/dispatch',
      download: '/earsiv-services/download',
    };
    return this.base + paths[path];
  }

  setTestMode(): this {
    this.test = true;
    return this;
  }
  testMode(): this {
    return this.setTestMode();
  }
  setCredentials(username: string | null = null, password: string | null = null): this {
    this.username = username ?? '';
    this.password = password ?? '';
    return this;
  }
  getCredentials(): { username: string | null; password: string | null } {
    return { username: this.username || null, password: this.password || null };
  }
  setToken(token: string | null = null): this {
    if (token !== this.token) {
      this.cookies.clear();
      this.ready = false;
    }
    this.token = token ?? '';
    return this;
  }
  getToken(): string {
    return this.token;
  }

  async getTestCredentials(): Promise<{ username: string; password: '1' }> {
    const result = await this.request(this.getGateway('esign'), { assoscmd: 'kullaniciOner', rtype: 'json' });
    if (!result.userid) throw new ApiError('Şu anda sistemdeki tüm test hesapları kullanılıyor.');
    return { username: result.userid, password: '1' };
  }

  async setTestCredentials(username?: string, password?: string): Promise<this> {
    this.test = true;
    if (username && password) return this.setCredentials(username, password);
    const credentials = await this.getTestCredentials();
    return this.setCredentials(credentials.username, credentials.password);
  }

  private async request(
    path: string,
    params: Record<string, unknown> = {},
    method: 'POST' | 'GET' = 'POST',
    expectJson = true,
    timeoutMs = 30_000,
  ): Promise<any> {
    const headers: Record<string, string> = {
      Origin: this.base,
      Referer: this.base + (this.ready ? '/index.jsp' : '/intragiris.html'),
    };
    if (method === 'POST') headers['Content-Type'] = 'application/x-www-form-urlencoded; charset=UTF-8';
    if (this.cookies.size) {
      headers.Cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ');
    }
    let response:Response;
    const url = new URL(path);
    if (method === 'GET') {
      for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
    }
    try {
      const body = method === 'POST'
        ? new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)]))
        : undefined;
      response = await this.fetcher(url.toString(), {
        method,
        headers,
        body,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Network error';
      throw new BadResponseError(message, params);
    }
    const cookieHeaders = response.headers.getSetCookie?.()
      ?? response.headers.get('set-cookie')?.split(/,(?=\s*[^;,\s]+=)/)
      ?? [];
    for (const cookie of cookieHeaders) {
      const firstPart = cookie.split(';')[0] ?? '';
      const separator = firstPart.indexOf('=');
      if (separator > 0) this.cookies.set(firstPart.slice(0, separator), firstPart.slice(separator + 1));
    }
    if (!expectJson) {
      if (!response.ok) {
        throw new BadResponseError(`GİB yanıtı başarısız oldu (${response.status}).`, params, null, response.status);
      }
      return null;
    }
    let responseBody: any;
    try {
      responseBody = await response.json();
    } catch {
      throw new BadResponseError('Invalid GİB response', params, null, response.status);
    }
    if (!response.ok || this.apiError(responseBody)) {
      const expired = [1, '1'].includes(responseBody?.error)
        && Array.isArray(responseBody?.messages)
        && responseBody.messages.some((message: Record<string, unknown>) =>
          [4, '4'].includes(message.type as number | string)
            && typeof message.text === 'string'
            && message.text.includes('Oturum zamanaşımına uğradı'));
      if (expired) throw new SessionExpiredError('GİB oturumu sona erdi.', params, responseBody, response.status);
      throw new ApiError('GİB isteği başarısız oldu.', params, responseBody, response.status);
    }
    return responseBody;
  }
  private apiError(body: any): boolean {
    if (!body || body.error !== undefined) return true;
    const data = body.data;
    if (data && typeof data === 'object' && (data.error || data.hata)) return true;
    return Array.isArray(data) && data.some(row => row?.error || row?.hata);
  }
  private async boot(): Promise<void> {
    if (!this.token || this.ready) return;
    await this.request(this.base + '/index.jsp', { token: this.token }, 'GET', false);
    this.ready = true;
  }
  async login(username?: string, password?: string): Promise<this> {
    if (username && password) this.setCredentials(username, password);
    this.cookies.clear();
    this.ready = false;
    this.token = '';
    try {
      const response = await this.request(this.getGateway('login'), {
        assoscmd: this.test ? 'login' : 'anologin',
        userid: this.username,
        sifre: this.password,
        sifre2: this.password,
        parola: this.password,
      });
      if (typeof response.token !== 'string' || !response.token) {
        throw new ApiError('GİB giriş yanıtında token bulunamadı.', undefined, response);
      }
      this.token = response.token;
      await this.boot();
      return this;
    } catch (error) {
      this.token = '';
      this.cookies.clear();
      this.ready = false;
      throw error;
    }
  }
  async logout(): Promise<boolean> {
    try {
      await this.request(this.getGateway('login'), { assoscmd: 'logout', token: this.token });
      return true;
    } finally {
      this.token = '';
      this.username = '';
      this.password = '';
      this.cookies.clear();
      this.ready = false;
    }
  }
  setParams(command: string | [string, string], payload: Record<string, unknown> = {}): Record<string, string> {
    const [cmd, pageName] = typeof command === 'string' ? [command, ''] : command;
    return {
      callid: randomUUID(),
      token: this.token,
      cmd,
      pageName,
      jp: JSON.stringify(payload),
    };
  }
  private validateUuid(value: string): string {
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuidPattern.test(value)) throw new InvalidArgumentError('Uuid doğrulanamadı.', value);
    return value;
  }
  private async command(
    command: string | [string, string],
    payload: Record<string, unknown> = {},
    read = true,
    timeoutMs = 30_000,
  ): Promise<any> {
    await this.boot();
    try {
      return await this.request(this.getGateway('dispatch'), this.setParams(command, payload), 'POST', true, timeoutMs);
    } catch (error) {
      // Only safe reads are retried after a refreshed session; writes must not replay.
      if (!read || !(error instanceof SessionExpiredError) || !this.username || !this.password) throw error;
      await this.login();
      await this.boot();
      return this.request(this.getGateway('dispatch'), this.setParams(command, payload), 'POST', true, timeoutMs);
    }
  }
  async getPhoneNumber(): Promise<string | null> {
    const response = await this.command(['EARSIV_PORTAL_TELEFONNO_SORGULA', 'RG_BASITTASLAKLAR']);
    return response.data?.telefon ?? null;
  }
  async getUserData(): Promise<Record<string, unknown>> {
    const response = await this.command(['EARSIV_PORTAL_KULLANICI_BILGILERI_GETIR', 'RG_KULLANICI']);
    return response.data ?? {};
  }
  async updateUserData(user: UserDataModel | Record<string, unknown>): Promise<boolean> {
    const data = user instanceof UserDataModel ? user.export() : user;
    const response = await this.command(['EARSIV_PORTAL_KULLANICI_BILGILERI_KAYDET', 'RG_KULLANICI'], data, false);
    return Boolean(response.data);
  }
  async getRecipientData(id: string): Promise<Record<string, unknown>> {
    const response = await this.command(['SICIL_VEYA_MERNISTEN_BILGILERI_GETIR', 'RG_BASITFATURA'], { vknTcknn: id });
    return response.data ?? {};
  }
  async startSmsVerification(): Promise<string | null> {
    const phoneNumber = await this.getPhoneNumber();
    if (!phoneNumber) return null;
    const response = await this.command(['EARSIV_PORTAL_SMSSIFRE_GONDER', 'RG_SMSONAY'], {
      CEPTEL: phoneNumber,
      KCEPTEL: false,
      TIP: '',
    }, false);
    return response.data?.oid ?? null;
  }
  async completeSmsVerification(code: string, operationId: string, documents: string[]): Promise<boolean> {
    for (const uuid of documents) {
      this.validateUuid(uuid);
    }
    const rows = documents.map(ettn => ({ belgeTuru: this.documentType, ettn: this.validateUuid(ettn) }));
    const response = await this.command(['0lhozfib5410mp', 'RG_SMSONAY'], {
      DATA: rows,
      SIFRE: code,
      OID: operationId,
      OPR: 1,
    }, false, 300_000);
    const succeeded = response.data?.sonuc === '1' || response.data?.sonuc === 1;
    this.count = succeeded ? documents.length : 0;
    return succeeded;
  }
  async createDraft(model: DraftModel | Record<string, unknown>): Promise<boolean> {
    const data = 'export' in model && typeof model.export === 'function' ? model.export() : model;
    const isNewDraft = !data.belgeNumarasi;
    if (isNewDraft) {
      this.last = '';
      if ('setUuid' in model && typeof model.setUuid === 'function') model.setUuid('');
      else if ('uuid' in model && typeof model.uuid === 'string') model.uuid = '';
      this.validateDraftForCorrelation(data);
    }
    if (!isNewDraft) return this.createAndResolveDraft(data, model);
    const accountKey = this.username || this.token;
    if (!accountKey) throw new DraftPreflightError('Taslak oluşturmak için giriş yapılmalı veya GİB token ayarlanmalıdır.');
    const releaseLock = await this.acquireDraftLock(accountKey);
    try {
      return await this.createAndResolveDraft(data, model);
    } finally {
      GibClient.draftLocks.delete(accountKey);
      await releaseLock();
    }
  }

  private async acquireDraftLock(accountKey: string): Promise<() => Promise<void>> {
    if (GibClient.draftLocks.has(accountKey)) throw new DraftPreflightError('Aynı hesapta başka bir taslak oluşturma işlemi sürüyor.');
    GibClient.draftLocks.add(accountKey);
    const hash = createHash('sha256').update(`${this.base}:${accountKey}`).digest('hex');
    const lockDirectory = join(tmpdir(), 'mlevent-fatura-locks');
    const lockPath = join(lockDirectory, `${hash}.lock`);
    await mkdir(lockDirectory, { recursive: true });
    try {
      let handle;
      try {
        handle = await open(lockPath, 'wx');
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
        const owner = Number(await readFile(lockPath, 'utf8').catch(() => '0'));
        let ownerIsAlive = false;
        if (owner > 0) {
          try {
            process.kill(owner, 0);
            ownerIsAlive = true;
          } catch {
            ownerIsAlive = false;
          }
        }
        if (ownerIsAlive) throw new DraftPreflightError('Aynı hesapta başka bir taslak oluşturma işlemi sürüyor.');
        await unlink(lockPath).catch(() => undefined);
        handle = await open(lockPath, 'wx');
      }
      await handle.writeFile(String(process.pid));
      return async () => {
        await handle.close();
        await unlink(lockPath).catch(() => undefined);
      };
    } catch (error) {
      GibClient.draftLocks.delete(accountKey);
      throw error;
    }
  }

  private validateDraftForCorrelation(data: Record<string, unknown>): asserts data is Record<string, any> {
    const lines = this.draftLines(data);
    const date = this.documentType === DocumentType.Invoice ? data.faturaTarihi : data.tarih;
    const time = data.saat;
    const total = this.documentType === DocumentType.SelfEmployedReceipt
      ? data.netAlinanToplam
      : data.odenecekTutar;
    if (typeof data.vknTckn !== 'string' || !data.vknTckn.trim()
      || typeof date !== 'string' || !date
      || typeof time !== 'string' || !time
      || this.normalizedNumber(total) === null
      || !Array.isArray(lines) || lines.length === 0) {
      throw new DraftPreflightError('Taslak eşleştirmesi için vergi no, tarih, saat, toplam ve en az bir satır zorunludur.');
    }
    this.parseDate(date);
  }

  private async createAndResolveDraft(data: Record<string, any>, model: DraftModel | Record<string, unknown>): Promise<boolean> {
    const isNewDraft = !data.belgeNumarasi;
    const existingId = String(data.faturaUuid ?? data.uuid ?? '');
    const requestData = { ...data };
    const knownIds = new Set<string>();
    if (isNewDraft) {
      this.last = '';
      delete requestData.uuid;
      delete requestData.faturaUuid;
      delete requestData.ettn;
      const date = data.faturaTarihi ?? data.tarih;
      try {
        const knownSummaries = await this.listDocumentSummaries(date, date);
        for (const summary of knownSummaries) {
          const id = this.summaryId(summary);
          if (id) knownIds.add(id.toLocaleLowerCase('en'));
        }
      } catch (error) {
        throw new DraftPreflightError('Taslak ön kontrolü tamamlanamadı; oluşturma isteği gönderilmedi.', data, error);
      }
    }
    const command = this.documentType === DocumentType.Invoice
      ? ['EARSIV_PORTAL_FATURA_OLUSTUR', 'RG_BASITFATURA'] as [string, string]
      : this.documentType === DocumentType.ProducerReceipt
        ? ['EARSIV_PORTAL_MUSTAHSIL_OLUSTUR', 'RG_MUSTAHSIL'] as [string, string]
        : ['EARSIV_PORTAL_SERBEST_MESLEK_MAKBUZU_OLUSTUR', 'RG_SERBEST'] as [string, string];
    let response: any;
    try {
      response = await this.command(command, requestData, false);
    } catch (error) {
      if (isNewDraft && error instanceof BadResponseError) {
        throw new DraftCorrelationError(
          'GİB taslak isteğinin sonucu alınamadı. Aynı belgeyi tekrar göndermeden önce portalı kontrol edin.',
          data,
          error,
        );
      }
      throw error;
    }
    const result = response.data;
    const returnedId = this.responseId(result);
    let success = typeof result === 'string'
      && result.toLocaleLowerCase('tr').includes('başarıyla');
    if (result && typeof result === 'object' && !Array.isArray(result)) {
      for (const key of ['success', 'sonuc']) {
        if (key in result && ![true, 1, '1'].includes(result[key])) {
          throw new DraftCorrelationError(
            'GİB taslak yanıtı başarı bildirmiyor. Yeniden göndermeden önce portalı kontrol edin.',
            data,
            response,
          );
        }
      }
      success = result.success === true || result.sonuc === 1 || result.sonuc === '1';
    }
    if (!success && !returnedId) {
      throw new DraftCorrelationError('GİB taslak yanıtı doğrulanamadı. Yeniden göndermeden önce portalı kontrol edin.', data, response);
    }
    if (!isNewDraft) {
      this.last = existingId;
      return true;
    }
    const newId = await this.resolveDraftId(data, knownIds, returnedId);
    this.last = newId;
    if ('uuid' in model && typeof model.uuid === 'string') model.uuid = this.last;
    return true;
  }

  private summaryId(row: Record<string, any>): string {
    return String(row.ettn ?? row.faturaUuid ?? row.uuid ?? '');
  }
  private responseId(value: unknown): string {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) return '';
      if (this.isUuid(trimmed)) return trimmed;
      return '';
    }
    if (value && typeof value === 'object') {
      const item = value as Record<string, unknown>;
      const rawIds = ['ettn', 'faturaUuid', 'uuid']
        .map(key => item[key])
        .filter(id => id !== undefined && id !== null && id !== '');
      if (rawIds.some(id => typeof id !== 'string' || !this.isUuid(id))) {
        throw new DraftCorrelationError('GİB taslak yanıtında geçersiz ETTN bilgisi var.');
      }
      const ids = rawIds as string[];
      const uniqueIds = new Set(ids.map(id => id.toLocaleLowerCase('en')));
      if (uniqueIds.size > 1) {
        throw new DraftCorrelationError('GİB taslak yanıtında çelişen ETTN bilgileri var.');
      }
      return ids[0] ?? '';
    }
    return '';
  }

  private isUuid(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  }
  private async resolveDraftId(
    data: Record<string, any>,
    knownIds: Set<string>,
    returnedId: string,
  ): Promise<string> {
    if (returnedId) {
      if (knownIds.has(returnedId.toLocaleLowerCase('en'))) {
        throw new DraftCorrelationError('GİB yanıtı mevcut başka bir belgenin ETTN bilgisini içeriyor.', data);
      }
      try {
        const detail = await this.getDocument(returnedId);
        if (this.detailsMatch(data, detail, returnedId) !== true) {
          throw new DraftCorrelationError('GİB yanıtındaki belge içeriği istekle eşleşmiyor.', data, detail);
        }
        return returnedId;
      } catch (error) {
        if (error instanceof DraftCorrelationError) throw error;
        if (error instanceof ApiError || error instanceof BadResponseError) {
          throw new DraftCorrelationError(
            'GİB yanıtındaki belgeyi doğrulayamadım. Yeniden göndermeden önce portalı kontrol edin.',
            data,
            error,
          );
        }
        throw error;
      }
    }
    const date = String(data.faturaTarihi ?? data.tarih);
    let previousMatch = '';
    for (let attempt = 0; attempt < 6; attempt++) {
      let rows: Record<string, any>[];
      try {
        rows = await this.listDocumentSummaries(date, date);
      } catch {
        previousMatch = '';
        continue;
      }
      const candidates = rows.filter(row => {
        const id = this.summaryId(row);
        return id && !knownIds.has(id.toLocaleLowerCase('en'))
          && (!row.belgeTuru || row.belgeTuru === this.documentType);
      });
      const matches: string[] = [];
      let unresolved = false;
      for (const row of candidates) {
        const id = this.summaryId(row);
        try {
          const detail = await this.getDocument(id);
          const result = this.detailsMatch(data, detail, id);
          if (result === true) matches.push(id);
          else if (result === null) unresolved = true;
        } catch (error) {
          if (error instanceof ApiError || error instanceof BadResponseError) unresolved = true;
          else throw error;
        }
      }
      if (matches.length > 1) {
        throw new DraftCorrelationError('Birden fazla yeni belge istekle eşleşti; ETTN belirsiz.', data, matches);
      }
      const candidate = !unresolved && matches.length === 1 ? matches[0]! : '';
      if (candidate && candidate === previousMatch) return candidate;
      previousMatch = candidate;
      if (attempt > 0) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
    throw new DraftCorrelationError(
      'GİB taslağı oluşturmuş olabilir ancak güvenli ETTN eşleşmesi bulunamadı. Tekrar göndermeden önce portalı kontrol edin.',
      data,
    );
  }
  private detailsMatch(
    payload: Record<string, any>,
    document: Record<string, any>,
    uuid: string,
  ): boolean | null {
    for (const key of ['ettn', 'faturaUuid', 'uuid']) {
      if (document[key] && (typeof document[key] !== 'string'
        || document[key].toLocaleLowerCase('en') !== uuid.toLocaleLowerCase('en'))) {
        return null;
      }
    }

    const dateKey = this.documentType === DocumentType.Invoice ? 'faturaTarihi' : 'tarih';
    const totalKey = this.documentType === DocumentType.SelfEmployedReceipt
      ? 'netAlinanToplam'
      : 'odenecekTutar';
    let missing = false;

    for (const key of ['vknTckn', dateKey, totalKey]) {
      const expected = payload[key];
      const actual = document[key];
      const normalizedExpected = key === totalKey
        ? this.normalizedNumber(expected)
        : typeof expected === 'string' ? expected.trim() : null;
      const normalizedActual = key === totalKey
        ? this.normalizedNumber(actual)
        : typeof actual === 'string' ? actual.trim() : null;
      if (normalizedExpected === null || normalizedActual === null
        || normalizedExpected === '' || normalizedActual === '') {
        missing = true;
      } else if (normalizedExpected !== normalizedActual) {
        return false;
      }
    }

    for (const key of ['saat', 'paraBirimi', 'faturaTipi', 'siparisNumarasi', 'not', 'aciklama']) {
      if (payload[key] === undefined || payload[key] === '') continue;
      const actual = document[key];
      if (!['string', 'number', 'boolean'].includes(typeof actual)) {
        missing = true;
      } else if (String(actual).trim() !== String(payload[key]).trim()) {
        return false;
      }
    }

    const tableKey = this.documentType === DocumentType.Invoice
      ? 'malHizmetTable'
      : this.documentType === DocumentType.ProducerReceipt ? 'mustahsilTable' : 'serbestTable';
    const payloadRows = payload[tableKey] ?? this.draftLines(payload);
    if (Array.isArray(payloadRows) && payloadRows.length > 0) {
      const actualRows = document[tableKey];
      if (!Array.isArray(actualRows)) return null;
      if (actualRows.length !== payloadRows.length) return false;
      const rowFields = ['malHizmet', 'miktar', 'birim', 'birimFiyat', 'kdvOrani', 'iskontoOrani', 'iskontoTutari'];
      for (let index = 0; index < payloadRows.length; index++) {
        const expectedRow = payloadRows[index];
        const actualRow = actualRows[index];
        if (!expectedRow || typeof expectedRow !== 'object' || !actualRow || typeof actualRow !== 'object') {
          return null;
        }
        for (const key of rowFields) {
          if (!(key in expectedRow)) continue;
          if (!(key in actualRow) || !['string', 'number', 'boolean'].includes(typeof actualRow[key])) {
            missing = true;
            continue;
          }
          const numeric = key !== 'malHizmet' && key !== 'birim';
          const expected = numeric
            ? this.normalizedNumber(expectedRow[key])
            : String(expectedRow[key]).trim();
          const actual = numeric
            ? this.normalizedNumber(actualRow[key])
            : String(actualRow[key]).trim();
          if (expected === null || actual === null) missing = true;
          else if (expected !== actual) return false;
        }
      }
    }

    return missing ? null : true;
  }

  private normalizedNumber(value: unknown): string | null {
    if (typeof value === 'number') {
      if (!Number.isFinite(value)) return null;
      value = value.toFixed(10);
    }
    if (typeof value !== 'string') return null;
    let normalized = value.trim();
    if (/^-?\d{1,3}(?:\.\d{3})+,\d+$/.test(normalized)) {
      normalized = normalized.replace(/\./g, '');
    }
    if (!/^-?\d+(?:[.,]\d+)?$/.test(normalized)) return null;
    normalized = normalized.replace(',', '.');
    const [whole = '0', fraction = ''] = normalized.split('.', 2);
    const normalizedWhole = whole.replace(/^0+/, '') || '0';
    const normalizedFraction = fraction.replace(/0+$/, '');
    return normalizedWhole + (normalizedFraction ? `.${normalizedFraction}` : '');
  }

  private draftLines(payload: Record<string, any>): any[] {
    const tableKey = this.documentType === DocumentType.Invoice
      ? 'malHizmetTable'
      : this.documentType === DocumentType.ProducerReceipt ? 'mustahsilTable' : 'serbestTable';
    const lines = payload[tableKey] ?? payload.malHizmetListe;
    return Array.isArray(lines) ? lines : [];
  }
  async deleteDraft(documents: string[], reason = 'Hatalı İşlem'): Promise<boolean> {
    const rows = documents.map(ettn => ({
      belgeTuru: this.documentType,
      ettn: this.validateUuid(ettn),
    }));
    const response = await this.command(['EARSIV_PORTAL_FATURA_SIL', 'RG_TASLAKLAR'], {
      silinecekler: rows,
      aciklama: reason,
    }, false);
    const affectedRows = String(response.data ?? '').match(/(\d+)/);
    this.count = affectedRows ? Number(affectedRows[1]) : 0;
    return Boolean(affectedRows);
  }
  async getDocument(uuid: string): Promise<Record<string, unknown>> {
    this.validateUuid(uuid);
    const invoice = this.documentType === DocumentType.Invoice;
    const producerReceipt = this.documentType === DocumentType.ProducerReceipt;
    const command = invoice
      ? 'EARSIV_PORTAL_FATURA_GETIR'
      : producerReceipt ? 'EARSIV_PORTAL_MUSTAHSIL_GETIR' : 'EARSIV_PORTAL_SERBEST_MESLEK_GETIR';
    const pages = invoice
      ? ['RG_BASITFATURA', 'RG_TASLAKLAR']
      : [producerReceipt ? 'RG_MUSTAHSIL' : 'RG_SERBEST'];
    let lastError: ApiError | undefined;

    for (const page of pages) {
      try {
        const response = await this.command([command, page!], { ettn: uuid });
        const document = response.data;
        if (!document || typeof document !== 'object' || Array.isArray(document)
          || Object.keys(document).length === 0) {
          throw new ApiError('GİB belge detayı beklenen biçimde dönmedi.', { ettn: uuid }, response);
        }
        return document as Record<string, unknown>;
      } catch (error) {
        if (error instanceof SessionExpiredError) throw error;
        if (!(error instanceof ApiError)) throw error;
        lastError ??= error;
      }
    }

    throw lastError ?? new ApiError('GİB belge detayı bulunamadı.', { ettn: uuid });
  }
  async getLastDocument(fromModifier = '-1 year', recipientId?: string): Promise<Record<string, unknown>> {
    const start = new Date();
    const modifier = /^(-?\d+)\s+(day|days|month|months|year|years)$/i.exec(fromModifier);
    if (modifier) {
      const amount = Number(modifier[1]);
      if (/day/i.test(modifier[2]!)) start.setDate(start.getDate() + amount);
      else if (/month/i.test(modifier[2]!)) start.setMonth(start.getMonth() + amount);
      else start.setFullYear(start.getFullYear() + amount);
    }
    this.onlyCurrent();
    if (recipientId) this.findRecipientId(recipientId);
    const rows = await this.setLimit(1).sortDesc().getAll(this.formatDate(start), this.formatDate(new Date()));
    return rows[0]?.ettn ? this.getDocument(rows[0].ettn) : {};
  }
  async getHtml(uuid: string, signed = true): Promise<unknown> {
    this.validateUuid(uuid);
    const response = await this.command(['EARSIV_PORTAL_FATURA_GOSTER', 'RG_TASLAKLAR'], {
      ettn: uuid,
      onayDurumu: signed ? 'Onaylandı' : 'Onaylanmadı',
    });
    return response.data;
  }
  getDownloadURL(uuid: string, signed = true): string {
    this.validateUuid(uuid);
    const url = new URL(this.getGateway('download'));
    const parameters = {
      token: this.token,
      ettn: uuid,
      onayDurumu: signed ? 'Onaylandı' : 'Onaylanmadı',
      belgeTip: this.documentType,
      cmd: 'EARSIV_PORTAL_BELGE_INDIR',
    };
    for (const [key, value] of Object.entries(parameters)) url.searchParams.set(key, value);
    return url.toString();
  }
  async saveToDisk(uuid: string, dirName = '.', fileName = uuid): Promise<string> {
    await this.boot();
    const headers = {
      Cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; '),
      Origin: this.base,
      Referer: this.base + '/index.jsp',
    };
    const response = await this.fetcher(this.getDownloadURL(uuid), { headers });
    if (!response.ok) {
      throw new BadResponseError(`Download failed (${response.status})`, undefined, null, response.status);
    }
    await mkdir(dirName, { recursive: true });
    const outputPath = join(dirName, fileName.endsWith('.zip') ? fileName : `${fileName}.zip`);
    const { writeFile } = await import('node:fs/promises');
    await writeFile(outputPath, new Uint8Array(await response.arrayBuffer()));
    return outputPath;
  }
  private parseDate(value: string): Date {
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
    if (!match) throw new InvalidFormatError('Tarih gg/aa/yyyy biçiminde olmalıdır.');
    const date = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
    if (date.getDate() !== Number(match[1]) || date.getMonth() !== Number(match[2]) - 1) {
      throw new InvalidFormatError('Geçersiz tarih.');
    }
    return date;
  }
  private formatDate(date: Date): string {
    return date.toLocaleDateString('en-GB');
  }
  private async dateRanges(
    start: string,
    end: string,
    list: (from: string, to: string) => Promise<any[]>,
    uniqueByUuid = false,
  ): Promise<any[]> {
    const first = this.parseDate(start);
    const last = this.parseDate(end);
    if (first > last) throw new InvalidFormatError('Başlangıç tarihi bitiş tarihinden sonra olamaz.');
    const result: any[] = [];
    const byUuid = new Map<string, any>();
    for (let cursor = first; cursor <= last;) {
      const endOfRange = new Date(cursor);
      endOfRange.setDate(endOfRange.getDate() + 7);
      if (endOfRange > last) endOfRange.setTime(last.getTime());
      const rows = await list(this.formatDate(cursor), this.formatDate(endOfRange));
      if (!Array.isArray(rows)) {
        throw new ApiError('GİB belge listesi beklenen biçimde dönmedi.');
      }
      const seenInRange = new Set<string>();
      for (const row of rows) {
        if (!row || typeof row !== 'object' || Array.isArray(row)) {
          throw new ApiError('GİB belge listesi geçersiz kayıt içeriyor.');
        }
        if (uniqueByUuid) {
          const id = this.summaryId(row);
          if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
            || seenInRange.has(id.toLowerCase())) {
            throw new ApiError('GİB belge listesinde geçersiz veya yinelenen ETTN var.');
          }
          seenInRange.add(id.toLowerCase());
          byUuid.set(id.toLowerCase(), row);
        } else {
          result.push(row);
        }
      }
      cursor = new Date(endOfRange);
      cursor.setDate(cursor.getDate() + 1);
    }
    return uniqueByUuid ? [...byUuid.values()] : result;
  }
  private filterDocuments(documents: any[]): any[] {
    let rows = documents.filter(document => Object.entries(this.filters).every(([key, value]) => {
      const actual = document?.[key];
      const actualText = String(actual).toLocaleLowerCase('tr');
      const wantedText = String(value).toLocaleLowerCase('tr');
      return actual !== undefined && (actual === value || actualText.includes(wantedText));
    }));
    this.count = rows.length;
    this.filters = {};
    if (this.ascending) rows = [...rows].reverse();
    if (this.limit) rows = rows.slice(this.offset, this.offset + this.limit);
    else if (this.offset) rows = rows.slice(this.offset);
    if (this.column) {
      const [column, key] = this.column;
      rows = key ? Object.fromEntries(rows.map(row => [row[key], row[column]])) : rows.map(row => row[column]);
      this.column = null;
    }
    this.limit = 0;
    this.offset = 0;
    return rows;
  }
  async getAll(startDate: string, endDate: string): Promise<any[]> {
    return this.filterDocuments(await this.listDocumentSummaries(startDate, endDate));
  }

  private async listDocumentSummaries(startDate: string, endDate: string): Promise<Record<string, any>[]> {
    const hangiTip = this.test ? 'Buyuk' : '5000/30000';
    return this.dateRanges(startDate, endDate, async (baslangic, bitis) => {
      const response = await this.command(['EARSIV_PORTAL_TASLAKLARI_GETIR', 'RG_TASLAKLAR'], { baslangic, bitis, hangiTip });
      if (!Array.isArray(response.data) || !response.data.every((row: unknown) => row && typeof row === 'object' && !Array.isArray(row))) {
        throw new ApiError('GİB belge listesi beklenen biçimde dönmedi.', { baslangic, bitis }, response);
      }
      return response.data;
    }, true);
  }
  async getAllIssuedToMe(startDate: string, endDate: string, hourlySearch = 'NONE'): Promise<any[]> {
    const documents = await this.dateRanges(startDate, endDate, async (baslangic, bitis) => {
      const response = await this.command(
        ['EARSIV_PORTAL_ADIMA_KESILEN_BELGELERI_GETIR', 'RG_ALICI_TASLAKLAR'],
        { baslangic, bitis, hourlySearchInterval: hourlySearch },
      );
      if (!Array.isArray(response.data) || !response.data.every((row: unknown) => row && typeof row === 'object' && !Array.isArray(row))) {
        throw new ApiError('GİB gelen belge listesi beklenen biçimde dönmedi.', { baslangic, bitis }, response);
      }
      return response.data;
    });
    return this.filterDocuments(documents);
  }
  async getRequests(startDate: string, endDate: string): Promise<any[]> {
    return this.dateRanges(startDate, endDate, async (baslangic, bitis) => {
      const response = await this.command(
        ['EARSIV_PORTAL_GELEN_IPTAL_ITIRAZ_TALEPLERINI_GETIR', 'RG_IPTALITIRAZTASLAKLAR'],
        { baslangic, bitis },
      );
      if (!Array.isArray(response.data) || !response.data.every((row: unknown) => row && typeof row === 'object' && !Array.isArray(row))) {
        throw new ApiError('GİB talep listesi beklenen biçimde dönmedi.', { baslangic, bitis }, response);
      }
      return response.data;
    });
  }
  async cancellationRequest(uuid: string, explanation: string): Promise<string> {
    this.validateUuid(uuid);
    const response = await this.command(
      ['EARSIV_PORTAL_IPTAL_TALEBI_OLUSTUR', 'RG_TASLAKLAR'],
      {
        ettn: uuid,
        onayDurumu: 'Onaylandı',
        belgeTuru: this.documentType,
        talepAciklama: explanation,
      },
      false,
    );
    return String(response.data ?? '');
  }
  async objectionRequest(
    uuid: string,
    objectionMethod: string,
    documentId: string,
    documentDate: string,
    explanation: string,
  ): Promise<string> {
    this.validateUuid(uuid);
    const response = await this.command(
      ['EARSIV_PORTAL_ITIRAZ_TALEBI_OLUSTUR', 'RG_TASLAKLAR'],
      {
        ettn: uuid,
        onayDurumu: 'Onaylandı',
        belgeTuru: this.documentType,
        itirazYontemi: objectionMethod,
        referansBelgeId: documentId,
        referansBelgeTarihi: documentDate,
        talepAciklama: explanation,
      },
      false,
    );
    return String(response.data ?? '');
  }
  selectColumn(column: string, key?: string): this {
    this.column = [column, key];
    return this;
  }
  mapColumn(data: any[]): any[] {
    if (!this.column) return data;
    const [column, key] = this.column;
    this.column = null;
    return key
      ? Object.fromEntries(data.map(row => [row[key], row[column]]))
      : data.map(row => row[column]);
  }
  setLimit(limit = 0, offset = 0): this {
    this.limit = limit;
    this.offset = offset;
    return this;
  }
  sortAsc(): this {
    this.ascending = false;
    return this;
  }
  sortDesc(): this {
    this.ascending = true;
    return this;
  }
  onlySigned(): this {
    this.filters.onayDurumu = 'Onaylandı';
    return this;
  }
  onlyUnsigned(): this {
    this.filters.onayDurumu = 'Onaylanmadı';
    return this;
  }
  onlyDeleted(): this {
    this.filters.onayDurumu = 'Silinmiş';
    return this;
  }
  onlyCurrent(): this {
    this.filters.belgeTuru = this.documentType;
    return this;
  }
  onlyInvoice(): this {
    this.filters.belgeTuru = DocumentType.Invoice;
    return this;
  }
  onlyProducerReceipt(): this {
    this.filters.belgeTuru = DocumentType.ProducerReceipt;
    return this;
  }
  onlySelfEmployedReceipt(): this {
    this.filters.belgeTuru = DocumentType.SelfEmployedReceipt;
    return this;
  }
  findRecipientName(value: string): this {
    this.filters.aliciUnvanAdSoyad = value;
    return this;
  }
  findRecipientId(value: string): this {
    this.filters.aliciVknTckn = value;
    return this;
  }
  findDocumentId(value: string): this {
    this.filters.belgeNumarasi = value;
    return this;
  }
  findEttn(value: string): this {
    this.filters.ettn = value;
    return this;
  }
  rowCount(): number {
    return this.count;
  }
  lastId(): string {
    return this.last;
  }
}
export { GibClient as Gib };
