# gib-earsiv

Node.js sunucularından GİB e-Arşiv portalında oturum açmak, belge sorgulamak ve fatura/makbuz taslağı oluşturmak için TypeScript istemcisi. ESM olarak dağıtılır, Node.js `24.24.0` veya üzerini aynı ana sürümde gerektirir ve çalışma zamanında ek paket kullanmaz. Kaynak proje `typescript: 7.0.2` geliştirme bağımlılığını bildirir; paketi tüketen uygulamalar için TypeScript gerekmez.

Bu paket resmî bir GİB ürünü değildir. Portal protokolü değişebilir. Oturum açma, listeleme, taslak oluşturma, silme, SMS ile imzalama ve iptal/itiraz işlemleri gerçek hesapta resmî sonuçlar doğurabilir.

- [Kurulum ve hızlı başlangıç](#kurulum)
- [Sunucu ve framework kullanımı](#sunucu-ve-framework-kullanimi)
- [Yaygın iş akışları](#yaygin-is-akislari)
- [API başvurusu](#api-basvurusu)
- [Model ve vergi referansı](#model-ve-vergi-referansi)
- [Hata ve güvenli işlem davranışı](#hata-ve-guvenli-islem-davranisi)
- [Test, build ve yerel paket](#test-build-ve-yerel-paket)
- [GitHub Pages](#github-pages)

<a id="kurulum"></a>
## Kurulum

Paket npm kayıt defterinde yayımlandıktan sonra uygulamanıza ekleyin:

```sh
npm install gib-earsiv
```

Bu kaynak çalışma kopyasında yayınlanmış bir sürüme güvenmek yerine yerel tarball oluşturup kurabilirsiniz:

```sh
npm pack
npm install ./gib-earsiv-1.0.0.tgz
```

`npm pack` çıktısındaki tarball adını kullanın; sürüm değişirse dosya adı da değişir. Tarball yalnızca `dist/`, bu README, lisans ve paket manifestini içerir.

Paket yalnızca ESM dışa aktarır. TypeScript/JavaScript'i Node.js sunucu kodunda kullanın; CommonJS `require()` veya tarayıcı import'u desteklenmez.

<a id="hizli-baslangic"></a>
## Hızlı başlangıç

Belge sorgulamak için önceden alınmış token'ı kullanabilirsiniz:

```ts
import { Gib } from 'gib-earsiv';

const gib = new Gib();
gib.setToken(process.env.GIB_TOKEN ?? '');

try {
  const documents = await gib.getAll('01/01/2026', '31/01/2026');
  console.log(`Bulunan belge: ${gib.rowCount()}`);
  console.log(documents);
} finally {
  await gib.logout();
}
```

`setToken()` token'ı bellekte tutar. Kullanıcı adı/parola ile oturum açmak için:

```ts
import { Gib } from 'gib-earsiv';

const gib = new Gib().setCredentials(
  process.env.GIB_USER ?? '',
  process.env.GIB_PASSWORD ?? '',
);

try {
  await gib.login();
  const phone = await gib.getPhoneNumber();
  console.log(phone);
} finally {
  await gib.logout();
}
```

Kimlik bilgilerini kod, commit, tarayıcı bundle'ı veya istemciye dönen JSON içine koymayın. Bunları sunucu tarafı secret/environment değişkenlerinde tutun. Paket kimlik bilgilerini diske yazmaz; açık bir `Gib` örneğinde geçici olarak bellekte tutar.

<a id="sunucu-ve-framework-kullanimi"></a>
## Sunucu ve framework kullanımı

`Gib` sunucu tarafında çalışan, framework bağımsız bir sınıftır. Next.js, React Router, Express veya başka bir Node.js sunucusunda aynı API'yi kullanabilirsiniz. Her istek için yeni istemci oluşturmak okuma işlerinde uygundur; çerezler her örneğe özeldir.

### Düz TypeScript / Node.js

```ts
import { Gib } from 'gib-earsiv';

export async function listRecentDocuments() {
  const gib = new Gib();
  gib.setToken(process.env.GIB_TOKEN ?? '');

  try {
    return await gib.getAll('01/01/2026', '31/01/2026');
  } finally {
    await gib.logout();
  }
}
```

### Next.js Route Handler

```ts
// app/api/invoices/route.ts
import { Gib } from 'gib-earsiv';

export async function GET() {
  const gib = new Gib();
  gib.setToken(process.env.GIB_TOKEN ?? '');

  try {
    const invoices = await gib.onlyInvoice().getAll('01/01/2026', '31/01/2026');
    return Response.json(invoices);
  } finally {
    await gib.logout();
  }
}
```

### React Router loader

```ts
// app/routes/invoices.tsx
import { data } from 'react-router';
import { Gib } from 'gib-earsiv';

export async function loader() {
  const gib = new Gib();
  gib.setToken(process.env.GIB_TOKEN ?? '');

  try {
    const invoices = await gib.onlyInvoice().getAll('01/01/2026', '31/01/2026');
    return data(invoices);
  } finally {
    await gib.logout();
  }
}
```

Bu örnekler yalnızca server loader/route kodudur. `Gib`'i React component'lerinden veya tarayıcıda çalışan koddan çağırmayın. `fetch` standart Node.js globalidir; Next.js ya da React Router çalışma zamanı bağımlılığı pakete eklenmez.

SMS akışında `Gib` örneğini iki HTTP isteği arasında basitçe yeniden yaratmak yeterli olmayabilir: oturum çerezleri o örneğe bağlıdır. SMS gönderimi ve onayı aynı aktif istemci örneği ve aynı sunucu oturumu içinde tamamlanmalıdır. Sunucusuz/fonksiyon tabanlı ortamlarda istemci nesnesinin bellekte kalacağı varsayımına güvenmeyin.

<a id="yaygin-is-akislari"></a>
## Yaygın iş akışları

### Test portalına bağlanma

```ts
import { Gib } from 'gib-earsiv';

const gib = new Gib({ testMode: true });
await gib.setTestCredentials(); // Uygun test hesabı ayırır.
await gib.login();
console.log(gib.getToken());
await gib.logout();
```

Önceden alınmış test bilgilerini `setTestCredentials(username, password)` ile de verebilirsiniz. `getTestCredentials()` kullanıcı adı ve sabit `'1'` parolası döndürür; uygun hesap bulunamazsa `ApiError` atar.

### Fatura taslağı oluşturma ve SMS ile imzalama

```ts
import { Gib, Invoice, InvoiceItem, Unit } from 'gib-earsiv';

const gib = new Gib().setCredentials(
  process.env.GIB_USER ?? '',
  process.env.GIB_PASSWORD ?? '',
);

try {
  await gib.login();

  const invoice = new Invoice('11111111111', {
    aliciAdi: 'Ada',
    aliciSoyadi: 'Yılmaz',
  });
  invoice.addItem(new InvoiceItem({
    malHizmet: 'Danışmanlık',
    miktar: 1,
    birim: Unit.Saat,
    birimFiyat: 1000,
    kdvOrani: 20,
  }));

  await gib.createDraft(invoice);
  const ettn = gib.lastId();
  if (!ettn) throw new Error('Taslak ETTN değeri alınamadı.');

  // SMS'nin ulaştığı numara ve operationId aynı oturum için kullanılır.
  const operationId = await gib.startSmsVerification();
  if (!operationId) throw new Error('Portalda doğrulanmış telefon bulunamadı.');

  const code = process.env.GIB_SMS_CODE ?? '';
  const signed = await gib.completeSmsVerification(code, operationId, [ettn]);
  if (!signed) throw new Error('GİB imza işlemini başarılı olarak doğrulamadı.');
} finally {
  await gib.logout();
}
```

`createDraft()` yeni belge için vergi no, tarih, saat, ödenecek tutar ve en az bir satır ister. `Invoice` ve satır modelleri tutarları hesaplayıp portal alanlarına dönüştürür. İstek zaman aşımına uğrarsa belgenin portalda oluşmuş olabileceğini varsayın; aynı taslağı hemen yeniden göndermeyin. Hata davranışı için [Güvenli işlem davranışı](#hata-ve-guvenli-islem-davranisi) bölümüne bakın.

### Makbuz taslağı

İstemci `DocumentType` ile hangi belge tipinin kullanılacağını seçer:

```ts
import {
  DocumentType,
  Gib,
  ProducerReceiptItemModel,
  ProducerReceiptModel,
  Unit,
} from 'gib-earsiv';

const gib = new Gib({ documentType: DocumentType.ProducerReceipt });
gib.setCredentials(process.env.GIB_USER ?? '', process.env.GIB_PASSWORD ?? '');
try {
  await gib.login();
  const receipt = new ProducerReceiptModel({
    vknTckn: '11111111111',
    aliciAdi: 'Ada',
    aliciSoyadi: 'Yılmaz',
  });
  receipt.addItem(new ProducerReceiptItemModel('Buğday', 2, Unit.Kgm, 5, 10));

  await gib.createDraft(receipt);
  console.log(gib.lastId());
} finally {
  await gib.logout();
}
```

Serbest meslek makbuzu için `DocumentType.SelfEmployedReceipt`, `SelfEmployedReceiptModel` ve `SelfEmployedReceiptItemModel` kullanın. Makbuz kalemlerinin tutar alanları kendi modeline göre hesaplanır.

### Var olan taslağı güncelleme

`belgeNumarasi` dolu bir model gönderildiğinde istek yeni belge oluşturmak yerine mevcut taslak güncelleme yolunu kullanır. ETTN/UUID değerini modelde veya payload'da koruyun. Bu yazma isteği de otomatik tekrarlanmaz.

### Silme, iptal ve itiraz

```ts
import { Gib, ObjectionMethod } from 'gib-earsiv';

const gib = new Gib().setToken(process.env.GIB_TOKEN ?? '');
const ettn = '11111111-1111-4111-8111-111111111111';

// Her çağrı gerçek portalda yazma işlemi başlatabilir.
await gib.deleteDraft([ettn], 'Yanlış taslak');
await gib.cancellationRequest(ettn, 'İptal açıklaması');
await gib.objectionRequest(
  ettn,
  ObjectionMethod.Kep,
  'REFERANS-BELGE-NO',
  '01/01/2026',
  'İtiraz açıklaması',
);
```

Bu metotları yalnızca gerekli belge ve gerekçeyi doğruladıktan sonra çağırın. `deleteDraft()` taslak siler; iptal ve itiraz metotları portalda ilgili talebi oluşturur, belgenin durumunu doğrudan değiştirdiklerini varsaymayın.

### Belgeyi görüntüleme veya indirme

```ts
const detail = await gib.getDocument(ettn);
const html = await gib.getHtml(ettn, true); // true: imzalı, false: imzasız çıktı
const downloadUrl = gib.getDownloadURL(ettn, true);
const savedPath = await gib.saveToDisk(ettn, './downloads', ettn);
```

`saveToDisk()` sunucunun yerel dosya sistemine `.zip` dosyası yazar ve oluşan dosyanın yolunu döndürür. Bu metot için sunucu sürecinin hedef dizine yazma izni olmalıdır. `getDownloadURL()` URL üretir; dosya indirme isteğini `saveToDisk()` yapar.

<a id="api-basvurusu"></a>
## API başvurusu

### İstemci oluşturucu

```ts
new Gib(options?)
new Gib(documentType)
```

`options` alanları:

| Alan | Açıklama |
| --- | --- |
| `documentType` | `DocumentType.Invoice` (varsayılan), `DocumentType.ProducerReceipt` veya `DocumentType.SelfEmployedReceipt`. |
| `testMode` | `true` ise test portalının adresini kullanır. |
| `fetch` | Test veya özel taşıma için `fetch` uyumlu fonksiyon. Varsayılan Node.js global `fetch` kullanılır. |

### Oturum ve kullanıcı bilgileri

| Metot | Davranış |
| --- | --- |
| `setCredentials(username, password)` / `getCredentials()` | Bellekteki kullanıcı adı/parolayı ayarlar veya döndürür. |
| `setToken(token)` / `getToken()` | Portal token'ını ayarlar veya döndürür. Token değişince bu örneğin oturum çerezleri temizlenir. |
| `login(username?, password?)` / `logout()` | Oturumu açar veya kapatır. Girişten sonra portal oturumunu hazırlar; çıkış `finally` içinde yerel token ve kimlik bilgilerini de temizler. |
| `setTestMode()` / `testMode()` | Test portalına geçer. |
| `getTestCredentials()` / `setTestCredentials(username?, password?)` | Test hesabı bilgisi alır veya ayarlar. `setTestCredentials()` promise döndürür. |
| `getGateway(path)` | `esign`, `login`, `dispatch` veya `download` portal adresini döndürür. |
| `getPhoneNumber()` | Hesaptaki telefon bilgisini getirir. |
| `getUserData()` / `updateUserData(user)` | Kullanıcı profilini okur veya günceller. |
| `getRecipientData(id)` | VKN/TCKN üzerinden alıcı bilgisi sorgular. |

### Belge, SMS, istek ve dosya metotları

| Metot | Açıklama |
| --- | --- |
| `createDraft(modelOrPayload)` | Model veya portal alanları içeren nesne ile belge oluşturur/günceller. Yeni belge ETTN'si yalnızca doğrulanırsa `lastId()` ile alınır. |
| `deleteDraft(ettns, reason?)` | Taslakları siler; UUID biçimini çağrıdan önce doğrular. |
| `startSmsVerification()` | SMS doğrulama akışını başlatır; `oid` veya telefon yoksa `null` dönebilir. |
| `completeSmsVerification(code, oid, ettns)` | Belge listesini aynı oturumda SMS koduyla imzalamaya gönderir; doğrulanmış başarı durumunu boolean olarak döndürür. |
| `getDocument(ettn)` | Belge detayını getirir. Fatura için önce `RG_BASITFATURA`, okuma hatasında eski `RG_TASLAKLAR` sayfasını dener. |
| `getLastDocument(fromModifier?, recipientId?)` | Tarih filtresi ve isteğe bağlı alıcı VKN/TCKN ile en son belge detayını arar. Varsayılan başlangıç `-1 year` değeridir. |
| `getAll(startDate, endDate)` | Düzenlenen belgeleri listeler. Fatura özetleri ETTN ile tekilleştirilir. |
| `getAllIssuedToMe(startDate, endDate, hourlySearch?)` | Adınıza düzenlenen belgeleri listeler; varsayılan `hourlySearch` değeri `NONE` olur. |
| `getRequests(startDate, endDate)` | Gelen iptal/itiraz taleplerini listeler. |
| `getHtml(ettn, signed?)` | Belgenin portal HTML çıktısını döndürür. |
| `getDownloadURL(ettn, signed?)` | Portal indirme URL'si üretir. |
| `saveToDisk(ettn, directory?, filename?)` | Belge ZIP çıktısını sunucu dosya sistemine indirir. Varsayılan klasör `.` ve dosya adı ETTN'dir. |
| `cancellationRequest(ettn, explanation)` | İptal talebi oluşturur. |
| `objectionRequest(ettn, method, documentId, documentDate, explanation)` | Referans belgeye karşı itiraz talebi oluşturur. |
| `rowCount()` / `lastId()` | Son belge listelemesindeki filtrelenmiş satır sayısını veya güvenle bulunan son ETTN'yi döndürür. |

Listeleme tarihleri `GG/AA/YYYY` biçiminde olmalıdır. Uzun aralıklar en fazla yedi günlük tarih farkı olan portal sorgularına bölünür. Aralıklardan biri başarısız olursa kısmi sonuç dönmez. Belge filtreleri ve limit/projeksiyon birleştirilmiş `getAll()`/`getAllIssuedToMe()` sonucuna uygulanır.

### Listeleme filtreleri ve şekillendirme

Zincirleme seçenekler bir sonraki `getAll()` veya `getAllIssuedToMe()` sonucuna uygulanır. Sonuç işlendiğinde filtre, limit ve sütun seçimi temizlenir; `sortAsc()`/`sortDesc()` yön tercihi istemci örneğinde kalır.

| Metot | Davranış |
| --- | --- |
| `onlySigned()` / `onlyUnsigned()` / `onlyDeleted()` | Onay durumu filtresi ekler. |
| `onlyCurrent()` | İstemcinin kurulduğu belge tipine göre filtreler. |
| `onlyInvoice()` / `onlyProducerReceipt()` / `onlySelfEmployedReceipt()` | Belge tipine göre filtreler. |
| `findRecipientName(value)` | Alıcı ad/unvanında metin arar. |
| `findRecipientId(value)` | Alıcı VKN/TCKN alanında arar. |
| `findDocumentId(value)` | Belge numarasında arar. |
| `findEttn(value)` | ETTN'de arar. |
| `sortAsc()` / `sortDesc()` | Portal sırasını korur veya tersine çevirir. |
| `setLimit(limit, offset?)` | Filtrelerden sonra sayfalama uygular. `rowCount()` sayfalama öncesi eşleşen sayıyı verir. |
| `selectColumn(column, key?)` | Tek sütun dizisi döndürür; `key` verilirse `{ [row[key]]: row[column] }` eşlemesine dönüştürür. |
| `mapColumn(rows)` | Daha önce seçilen sütun görünümünü verilen satırlara uygular. |

Filtreler metin alanlarında Türkçe yerel ayarına duyarsız alt dize araması yapar; durum ve belge tipi filtreleri eşleşen portal değerlerini arar. `getRequests()` sorgusu listeleme filtre zincirini kullanmaz.

<a id="model-ve-vergi-referansi"></a>
## Model ve vergi referansı

Tüm modeller, enumlar, hata sınıfları ve istemci `src/index.ts` üzerinden paket kökünden dışa aktarılır.

### Fatura

| Dışa aktarım | Kullanım |
| --- | --- |
| `InvoiceModel` / `Invoice` | Fatura başlığı, satırlar, iadeler ve toplamlar. Kurucu: `new Invoice(vknTckn, fields?)`. |
| `InvoiceItemModel` / `InvoiceItem` | Satır modeli. Kurucu alanları: `malHizmet`, `miktar`, `birimFiyat`, `kdvOrani`; `birim` varsayılanı `Unit.Adet`. |
| `InvoiceReturnItemModel` | İade faturası referansı: `faturaNo`, `duzenlenmeTarihi`. |
| `DraftModel` | `createDraft()` ile kullanılabilen model arayüzü. |

Başlıkta `paraBirimi`, `dovizKuru`, `faturaTipi`, alıcı bilgileri, sipariş/irsaliye/fis alanları, `not`, `hangiTip`, `uuid`, `belgeNumarasi`, `tarih`, `saat`, `iadeListe` ve diğer GİB alanları verilebilir. Bilinmeyen başlık alanları `fields` üzerinden dışa aktarılır. `InvoiceModel` yabancı para için sıfır olmayan `dovizKuru` ister. İade satırları yalnızca `faturaTipi: InvoiceType.Iade` iken eklenir.

`InvoiceItem` indirim/artırım, KDV ve tanımlı ek vergi alanlarını hesaplar. `addTax(tax, rate, amount?, vat?)` ek vergi ekler; `addTaxFromArray(...)`, `getTaxes()`, `totalTaxAmount(filter?)`, `totalTaxVat(filter?)` ve `getTotals()` yardımcıları vardır. `Invoice` toplamları `matrah`, `malHizmetToplamTutari`, `toplamIskonto`, `hesaplananKdv`, `vergilerToplami`, `vergilerDahilToplamTutar`, `odenecekTutar` alanlarıyla veya `getTotals()` üzerinden okunur.

Model yardımcıları: `new()`, `import()`, `importFromApi()`, `modelMap()`, `getUuid()`, `setUuid()`, `getItems(toExport?)`, `getReturnItems()`, `getTaxes()`, `mapItems()`, `setNote()`, `toArray()`, `each()`, `eachWith()` ve `map()`. Metotların hangilerinin satır modelinde kullanılabildiği sınıfa göre değişir; TypeScript bildirimleri kullanılabilir metotları gösterir. `isImported*` bayrakları API/model import akışını belirtir; `map()` veya import edilmiş modele yeni içerik ekleme `isImportedDirty` durumunu değiştirebilir.

### Makbuzlar

| Model | Kurucu / satır |
| --- | --- |
| `ProducerReceiptModel` | Kurucuya başlık alanlarını içeren nesne verilir. `addItem()` ile `ProducerReceiptItemModel` eklenir. |
| `ProducerReceiptItemModel` | `new ProducerReceiptItemModel(malHizmet, miktar, birim, birimFiyat, gvStopajOrani)` |
| `SelfEmployedReceiptModel` | Kurucuya başlık alanlarını içeren nesne verilir. `setNote()` notu `aciklama` alanına yazar. |
| `SelfEmployedReceiptItemModel` | `new SelfEmployedReceiptItemModel(neIcinAlindigi, brutUcret, kdvOrani, gvStopajOrani?, kdvTevkifatOrani?)` |
| `UserDataModel` | Profil verisini sarmalar; `new`, `import`, `importFromApi`, `toArray` ve `export` sağlar. |

Makbuz modellerinde `addItem()`, `getItems(toExport?)`, `mapItems()`, `getTaxes()`, `getTotals()`, `getPaymentTotal()`, `getUuid()`, `setUuid()`, `setNote()`, `toArray()`, `export()`, `new()`, `import()`, `importFromApi()` ve import durumu yardımcıları bulunur. `InvoiceReturnItemModel` ve satır modelleri de kendi `toArray()`/`new()`/import yardımcılarını sunar; tam TypeScript yüzeyi editör bildirimlerinden görülebilir.

### Enum ve yardımcı fonksiyonlar

| Dışa aktarım | Değerler / işlev |
| --- | --- |
| `DocumentType` | `Invoice`, `ProducerReceipt`, `SelfEmployedReceipt`. |
| `InvoiceType` | `Satis`, `Iade`, `Tevkifat`, `Istisna`, `OzelMatrah`, `IhracKayitli`, `KonaklamaVergisi`. |
| `Type` | `eArsivFatura` (`5000/30000`), `eArsivDiger` (`Buyuk`). |
| `Currency` | Aşağıdaki kodlar; `Currency.TRY` varsayılanıdır. |
| `Unit` | `Gun`, `Ay`, `Yil`, `Saat`, `Dk`, `Sn`, `Adet`, `Pk`, `Kutu`, `Mgm`, `Grm`, `Kgm`, `Ltr`, `Ton`, `Nt`, `Gt`, `Mmt`, `Cmt`, `Mtr`, `Ktm`, `Mlt`, `Mm3`, `Cm2`, `Cmq`, `M2`, `M3`, `Kjo`, `Clt`, `Ct`, `Kwh`, `Mwh`, `Cct`, `Gkj`, `Klt`, `Lpa`, `Kgm2`, `Ncl`, `Pr`, `Kmt`, `Set`, `T3`, `Scm`, `Ncm`, `Mmbtu`, `Cm3`, `Dzn`, `Dm2`, `Dmt`, `Har`, `Lm`. |
| `Tax` | Aşağıdaki vergi kodları; alan adları kodları ifade eder. |
| `ObjectionMethod` | `Kep`, `Noter`, `Taahhutlu`, `Telgraf`. |
| `invoiceTypeAlias`, `typeAlias`, `currencyAlias`, `unitAlias`, `taxAlias` | Enum/değer için okunabilir etiket döndürür. |
| `getTaxCodes(tax)`, `getTaxRate(tax, code)` | KDV tevkifat kod tablosunu ve oranını döndürür; bulunmayan oran `false` olur. |
| `invoiceTypeReasons(type)` | Özel matrah nedenleri için kod/etiket tablosu. |
| `isStoppageTax(tax)`, `isWithholdingTax(tax)`, `hasVat(tax)` | Vergi sınıflandırma yardımcıları. |

`Currency` değerleri: `AFN DZD ARS AWG AUD AZM BSD BHD THB PAB BBD BYR BZD BMD VEB BOB BGN BRL BND BIF CAD CVE KYD GHC XAF XPF CLP COP KMF NIO CRC CUP CYP CZK DKK GMD MKD AED DJF STD DOP VND AMD XCD EGP SVC ETB FKP FJD HUF CDF GIP XAU HTG PYG GNF GYD HKD UAH ISK INR IQD IRR JMD JOD KES PGK LAK EEK HRK KWD MWK AOA MMK GEL LVL LBP ALL HNL SLL ROL LRD LYD SZL LTL LSL MGF MYR MTL TMM MUR MZM MXN MDL MAD NGN ERN NAD NPR ANG YUM ILS TWD NZD KPW NOK BTN PEN MRO TOP PKR XPD MOP UYU PHP XPT BWP QAR GTQ ZAR OMR KHR MVR RON IDR RUB RWF SAR XDR SCR XAG SGD SKK SBD SOS LKR KGS TJS SHP SDD SRG SEK CHF SYP BDT WST TZS KZT SIT TTD MNT TND UGX UZS VUV KRW YER JPY CNY ZWD PLN TRY USD EUR GBP`.

`Tax` kodları: `BankaMuameleleri=0021`, `KKDFKesintisi=0061`, `OTV1Liste=0071`, `OTV2Liste=9077`, `OTV3Liste=0073`, `OTV4Liste=0074`, `OTV3AListe=0075`, `OTV3BListe=0076`, `OTV3CListe=0077`, `Damga=1047`, `Damga5035=1048`, `OzelIletisim=4080`, `OzelIletisim5035=4081`, `KDVTevkifat=9015`, `BSMV4961=9021`, `BorsaTescil=8001`, `EnerjiFonu=8002`, `ElkHavagazTuketim=4071`, `TRTPayi=8004`, `ElkTuketim=8005`, `TKKullanim=8006`, `TKRuhsat=8007`, `CevreTemizlik=8008`, `GVStopaj=0003`, `KVStopaj=0011`, `MeraFonu=9040`, `OTV1ListeTevkifat=4171`, `BelOdHalRusum=9944`, `Konaklama=0059`, `SGKPrim=SGK_PRIM`.

<a id="hata-ve-guvenli-islem-davranisi"></a>
## Hata ve güvenli işlem davranışı

Hata sınıfları `FaturaError`, `ApiError`, `BadResponseError`, `SessionExpiredError`, `InvalidArgumentError`, `InvalidFormatError`, `DraftPreflightError` ve `DraftCorrelationError` olarak dışa aktarılır. `FaturaError` alt sınıflarında isteğe bağlı `request`, `response` ve `status` alanları bulunur.

| Hata/davranış | Ne anlama gelir |
| --- | --- |
| `DraftPreflightError` | Yeni taslak isteği gönderilmeden önce gerekli alan veya mevcut belgeler kontrol edilemedi. Bu hata sırasında oluşturma çağrısı yapılmaz. |
| `DraftCorrelationError` | Oluşturma isteği gönderilmiş olabilir ancak ETTN güvenle doğrulanamamıştır. Portalı kontrol edip sonucu uzlaştırmadan aynı belgeyi tekrar göndermeyin. |
| `SessionExpiredError` | GİB oturumu bitti. Kimlik bilgileri ayarlıysa güvenli okuma çağrısı bir kez tekrar giriş yapabilir. Token tek başına kullanılıyorsa otomatik giriş yapılamaz. |
| `BadResponseError` | Ağ, zaman aşımı, JSON olmayan veya başarısız HTTP yanıtı. Yazma isteğinin sonucu belirsiz olabilir. |
| `ApiError` | Portal isteği veya yanıt biçimi başarısız. `request`, `response`, `status` alanlarını inceleyin. |
| `InvalidArgumentError` / `InvalidFormatError` | UUID, tarih veya model girdisi geçersiz. |

Her `Gib` örneği kendi çerezlerini tutar. Oturum süresi dolarsa sadece okuma işlemi, kullanıcı adı/parola mevcutsa bir kez yeniden giriş yapar. Profil güncelleme, SMS başlatma/onaylama, taslak oluşturma/silme ve iptal/itiraz yazma istekleri otomatik tekrar edilmez. Taslak oluşturma işlemleri aynı makinede ve aynı geçici dizini paylaşan süreçlerde hesap bazında kilitlenir; farklı sunucular veya kullanıcıların portal oturumları bu kilide katılmaz.

<a id="test-build-ve-yerel-paket"></a>
## Test, build ve yerel paket

Paket Node.js `24.24.0` veya üzerini aynı ana sürümde gerektirir. `package.json`, geliştirme derlemesi için TypeScript `7.0.2` bildirir.

Depoyu klonladıktan sonra:

```sh
npm install
npm run typecheck
npm test
npm run build
npm pack --dry-run
npm pack
```

`npm test` build alır ve `node --test` ile mock taşıma kullanan testleri çalıştırır. Testler portalın canlı davranışını kanıtlamaz; bu test takımı canlı GİB hesabına bağlanmaz. `npm pack --dry-run` yayınlanacak dosya listesini gösterir. `npm pack` yerel tarball üretir; tek başına npm kayıt defterine yayın yapmaz.

İstemci testlerinde özel `fetch` sağlayın:

```ts
const gib = new Gib({
  fetch: async (input, init) => {
    // Test yanıtı döndürün; gerçek GİB ağına bağlanmayın.
    return new Response(JSON.stringify({ data: [] }), {
      headers: { 'content-type': 'application/json' },
    });
  },
});
```

<a id="github-pages"></a>
## GitHub Pages

Bu README, dokümantasyon sitesinin içerik kaynağıdır; site üretimi `docs/` içeriği ve Pages workflow'u üzerinden yapılır. Site henüz bu README'den üretilemiyorsa workflow/site yapılandırması tamamlanmadan bir URL'nin çalıştığını varsaymayın. README içi bağlantılar göreli anchor olarak tutulmuştur.

Depo yöneticisi Pages'i etkinleştirmek için GitHub deposunda **Settings → Pages → Build and deployment → Source → GitHub Actions** seçeneğini kullanmalıdır. Sonrasında varsayılan dala yapılan güncellemenin workflow'u tetiklediğini **Actions** sekmesinde doğrulayın. Workflow çalışmıyorsa varsayılan dal, workflow tetikleyicisi ve Pages izinlerini kontrol edin. Yayın URL'si depo sahibi ve depo adına göre GitHub tarafından belirlenir.
