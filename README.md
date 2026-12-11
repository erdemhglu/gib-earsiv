# gib-earsiv

Node.js sunucularından GİB e-Arşiv portalında oturum açmak, belge sorgulamak ve fatura/makbuz taslağı oluşturmak için TypeScript istemcisi. ESM olarak dağıtılır, Node.js `24.24.0` veya üzerini aynı ana sürümde gerektirir ve çalışma zamanında ek paket kullanmaz. Kaynak proje `typescript: 7.0.2` geliştirme bağımlılığını bildirir; paketi tüketen uygulamalar için TypeScript gerekmez.

Bu paket resmî bir GİB ürünü değildir. Portal protokolü değişebilir. Oturum açma, listeleme, taslak oluşturma, silme, SMS ile imzalama ve iptal/itiraz işlemleri gerçek hesapta resmî sonuçlar doğurabilir.

- [Kurulum ve hızlı başlangıç](#kurulum)
- [Sunucu ve framework kullanımı](#sunucu-ve-framework-kullanimi)
- [Yaygın iş akışları](#yaygin-is-akislari)
- [API başvurusu](#api-basvurusu)
- [Model ve vergi referansı](#model-ve-vergi-referansi)
- [Tam API ve model yöntemleri](#tam-api-ve-model-yontemleri)
- [Hata ve güvenli işlem davranışı](#hata-ve-guvenli-islem-davranisi)

<a id="kurulum"></a>
## Kurulum

Uygulamanızda tercih ettiğiniz paket yöneticisinin komutunu kullanın:

```sh
npm install gib-earsiv
# Yarn
yarn add gib-earsiv
# Bun
bun add gib-earsiv
```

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

### Profil ve alıcı sorgusu

Profil okuma, güncelleme ve VKN/TCKN ile alıcı sorgusu aynı `Gib` örneği üzerinden yapılabilir. Profil güncellemesi bir yazma işlemidir ve otomatik tekrarlanmaz.

```ts
import { Gib, UserDataModel } from 'gib-earsiv';

const gib = new Gib().setCredentials(process.env.GIB_USER ?? '', process.env.GIB_PASSWORD ?? '');
try {
  await gib.login();
  const profile = new UserDataModel(await gib.getUserData());
  const recipient = await gib.getRecipientData('1234567890');
  console.log(profile.toArray(), recipient);

  profile.fields.telefon = '+90...'; // Sadece portalın kabul ettiği alanı değiştirin.
  const saved = await gib.updateUserData(profile);
  if (!saved) throw new Error('Profil portal tarafından kaydedilmedi.');
} finally {
  await gib.logout();
}
```

### Serbest meslek makbuzu taslağı

Serbest meslek belgesi için istemciye `DocumentType.SelfEmployedReceipt` verin. Bu akışın satır alanları müstahsil makbuzundan farklıdır.

```ts
import {
  DocumentType, Gib, SelfEmployedReceiptItemModel, SelfEmployedReceiptModel,
} from 'gib-earsiv';

const gib = new Gib({ documentType: DocumentType.SelfEmployedReceipt });
gib.setCredentials(process.env.GIB_USER ?? '', process.env.GIB_PASSWORD ?? '');
try {
  await gib.login();
  const receipt = new SelfEmployedReceiptModel({ vknTckn: '1234567890', aliciAdi: 'Ada' });
  receipt.addItem(new SelfEmployedReceiptItemModel('Danışmanlık', 1000, 20, 20));
  await gib.createDraft(receipt);
  const ettn = gib.lastId();
  if (!ettn) throw new Error('Makbuz ETTN değeri güvenle çözülemedi.');
} finally {
  await gib.logout();
}
```

`ProducerReceiptModel`/`ProducerReceiptItemModel` için önceki makbuz örneğini kullanın; iki makbuz tipi `DocumentType` ile birbirinden ayrılır. Her iki makbuz da `createDraft`, `getDocument`, `getAll`, `getHtml`, `getDownloadURL` ve `saveToDisk` yöntemlerini kullanır. İstemci oluşturulurken seçilen türü imza, silme ve talep işlemlerinde de koruyun.

### Mevcut taslağı güncelleme

Mevcut taslağı alıp portal kimliği ve belge numarası alanlarını koruyarak değişiklik gönderin. `belgeNumarasi` dolu olduğu için `createDraft()` güncelleme yolunu seçer; yeni taslak korelasyon ön kontrolü yapılmaz.

```ts
const detail = await gib.getDocument(ettn);
detail.not = 'Güncellenmiş açıklama';
await gib.createDraft(detail);
```

İstek hataya uğrarsa aynı güncellemeyi körlemesine tekrarlamayın; önce portal detayını yeniden okuyup değişikliğin uygulanıp uygulanmadığını kontrol edin. Yeni bir belge yaratmak istiyorsanız mevcut UUID veya belge numarasını yeni payload'a taşımayın.

### Belge listesi, detay, HTML ve indirme

Tüm tarih aralığı çağrıları `GG/AA/YYYY` ister; başlangıç bitişten sonra olamaz. İstemci aralığı en fazla yedi günlük tarih farkı olan alt sorgulara böler. Bir alt sorgu başarısız olursa liste metotları kısmi kayıt döndürmez.

```ts
const page = await gib
  .onlyInvoice()
  .onlySigned()
  .findRecipientId('1234567890')
  .sortDesc()
  .setLimit(20, 0)
  .getAll('01/01/2026', '31/01/2026');
console.log(gib.rowCount(), page);

const incoming = await gib.getAllIssuedToMe('01/01/2026', '31/01/2026');
const requests = await gib.getRequests('01/01/2026', '31/01/2026');
```

`getAll()` giden belgeleri, `getAllIssuedToMe()` gelen belgeleri, `getRequests()` gelen iptal/itiraz taleplerini listeler. Özet satırından `ettn` alın ve `getDocument(ettn)` ile ayrıntıya geçin. `getHtml(ettn, true)` imzalı, `getHtml(ettn, false)` imzasız görünümü ister. `getDownloadURL()` indirme URL'si oluşturur; `saveToDisk()` ZIP dosyasını sunucuya yazar. URL token içerdiğinden dışarı açmayın. Bunlar da belge tipi seçilmiş aynı istemciyle çalışır.

### SMS onayını aynı sunucu oturumunda tamamlama

SMS kodu kullanıcıya ulaştıktan sonra iki ayrı uygulama isteği arasında GİB çerezlerini korumak için `Gib` örneğini sunucu tarafı oturumunuzla ilişkilendirin. Yeni örnekte aynı token olması aynı SMS işlemini sürdürmek için tek başına yeterli değildir.

```ts
const operationId = await gib.startSmsVerification();
if (!operationId) throw new Error('SMS işlemi başlatılamadı.');
// Kodu güvenli kanal üzerinden alın ve aynı gib örneğiyle devam edin.
const ok = await gib.completeSmsVerification(code, operationId, [ettn]);
```

GİB oturumu yenilenir veya süreç örneği kaybolursa yeniden SMS/işlem başlatıp durumu kullanıcıya göre çözün; bir onay yazma isteğini otomatik yeniden göndermeyin.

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

<a id="tam-api-ve-model-yontemleri"></a>
## Tam API ve model yöntemleri

Bu bölüm paket kökünden dışa aktarılan sınıfların tüm genel yöntemlerini gruplar. İmzalar TypeScript bildirimleriyle eşleşir; `this` döndüren yöntemler zincirleme kullanıma uygundur. Tarih alanları `GG/AA/YYYY`, saat alanları `HH:mm:ss` biçimindedir. Portal yanıtları GİB alan adlarıyla döner; liste ve profil türleri bilinmeyen portal alanlarını korumak için `Record<string, unknown>` kullanır.

### `Gib` / `GibClient`

`Gib` ve `GibClient` aynı sınıfın adlarıdır. Örnek başına ayrı token/çerez/kimlik bilgisi tutar. `documentType` seçimi belge oluşturma, silme, indirme ve liste filtrelerini etkiler; fatura varsayılandır.

| İmza | Dönüş ve davranış |
| --- | --- |
| `new Gib(options?: { fetch?: FetchLike; documentType?: DocumentType; testMode?: boolean } \| DocumentType)` | İstemci kurar. `fetch` varsayılan olarak Node.js global `fetch`; `documentType` varsayılan olarak `Invoice`; `testMode` varsayılan olarak `false`. Tek başına enum da verilebilir. |
| `getGateway(path: 'esign' \| 'login' \| 'dispatch' \| 'download'): string` | Seçili portalın ilgili uç nokta URL'sini verir. Portalın ham komutlarını doğrudan çağırmak yerine yüksek seviye yöntemleri kullanın. |
| `setTestMode(): this`, `testMode(): this` | Bundan sonraki isteklerde test portalını kullanır; ikincisi geriye dönük ad takma adıdır. Test hesabı/yetkisi gerekebilir. Oturum açmadan önce çağırın. |
| `setCredentials(username: string \| null = null, password: string \| null = null): this` | Kimlik bilgilerini bu örneğin belleğinde tutar; `null` veya boş değer temizler. |
| `getCredentials(): { username: string \| null; password: string \| null }` | Saklanan bilgileri döndürür; boş değer `null` olur. Parolayı loglamayın veya istemciye döndürmeyin. |
| `setToken(token: string \| null = null): this` | Hazır token ayarlar. Öncekinden farklı token verilirse bu örneğin çerezleri ve hazır oturum işareti silinir. |
| `getToken(): string` | Bellekteki token'ı döndürür; token yoksa boş dize verir. |
| `getTestCredentials(): Promise<{ username: string; password: '1' }>` | Test portalından kullanılabilir test hesabı ister. Hesap yoksa `ApiError` fırlatır. |
| `setTestCredentials(username?: string, password?: string): Promise<this>` | Test portalını seçer. İki değer de verilmişse onları, aksi halde yeni test hesabı isteğini kullanır. |
| `login(username?: string, password?: string): Promise<this>` | İki isteğe bağlı argüman birlikte truthy ise kimlik bilgilerini günceller, eski çerezleri temizler ve giriş yapar. Token/çerezleri bu örneğe yazar. Başarısız giriş yerel oturum verisini temizleyip hata fırlatır. |
| `logout(): Promise<boolean>` | Portal çıkış isteği gönderir. Yanıt başarılıysa `true`; istek hata verirse hata fırlatır. Her durumda yerel token, kimlik bilgileri ve çerezleri temizler. |
| `setParams(command: string \| [string, string], payload: Record<string, unknown> = {}): Record<string, string>` | Düşük seviyeli portal komut zarfını (`callid`, `token`, `cmd`, `pageName`, JSON `jp`) üretir. Genel uygulama kodunda gerekmez. |

#### Oturum, profil ve alıcı sorguları

| İmza | Dönüş ve davranış |
| --- | --- |
| `getPhoneNumber(): Promise<string \| null>` | Hesaptaki telefon numarasını sorgular; değer yoksa `null`. |
| `getUserData(): Promise<Record<string, unknown>>` | GİB hesap profilini getirir; eksik veri boş nesne olur. |
| `updateUserData(user: UserDataModel \| Record<string, unknown>): Promise<boolean>` | Profil alanlarını kaydeder. Model verilirse `export()` sonucu kullanılır. Bu yazma isteği otomatik tekrarlanmaz. |
| `getRecipientData(id: string): Promise<Record<string, unknown>>` | VKN/TCKN ile alıcı sicil/MERNİS bilgisini sorgular; veri yoksa boş nesne döner. |

#### Taslak, imza, belge ve talep yöntemleri

| İmza | Dönüş ve davranış |
| --- | --- |
| `createDraft(model: DraftModel \| Record<string, unknown>): Promise<boolean>` | Seçili belge tipinde yeni taslak oluşturur veya `belgeNumarasi` doluysa güncelleme gönderir. Başarı `true`; yeni taslağın ETTN'si yalnızca korelasyon güvenliyse `lastId()` ve model UUID alanında bulunur. Yeni taslak için ön kontrol vergi no, tarih, saat, toplam ve en az bir satır ister. `DraftPreflightError` yazma gönderilmedi demektir; `DraftCorrelationError` gönderilmiş olabilecek isteğin ETTN'si çözülemedi demektir. |
| `deleteDraft(documents: string[], reason = 'Hatalı İşlem'): Promise<boolean>` | UUID listesindeki taslakları silme isteği gönderir. Her UUID önceden doğrulanır; `rowCount()` yanıttan çıkarılan etkilenen satır sayısını verir. Yazma otomatik tekrarlanmaz. |
| `startSmsVerification(): Promise<string \| null>` | Hesaptaki doğrulanmış telefona SMS başlatır ve portal işlem kimliğini (`oid`) döndürür. Telefon/`oid` yoksa `null`. |
| `completeSmsVerification(code: string, operationId: string, documents: string[]): Promise<boolean>` | Aynı örnek/oturum ve `startSmsVerification()` sonucundaki `operationId` ile UUID'leri imzalama onayına gönderir. UUID geçersizse `InvalidArgumentError`; onay sonucu başarısızsa `false`. Bu yazma isteği tekrar edilmez. |
| `getDocument(uuid: string): Promise<Record<string, unknown>>` | Seçili belge tipinin detayını döndürür. Faturada önce temel fatura ekranı, okuma hatasında eski taslak ekranı kullanılır; makbuzlar kendi ekranlarından okunur. UUID hatalıysa `InvalidArgumentError`, portal yanıtı eksik/bozuksa `ApiError`. |
| `getLastDocument(fromModifier = '-1 year', recipientId?: string): Promise<Record<string, unknown>>` | Bugünden geriye verilen `day(s)`, `month(s)` veya `year(s)` farkı içinde en yeni belgeyi arar; varsayılan bir yıldır. İsteğe bağlı alıcı VKN/TCKN ile daraltır. Eşleşme yoksa boş nesne verir. |
| `getHtml(uuid: string, signed = true): Promise<unknown>` | Belgenin portal HTML verisini döndürür; `signed=false` imzasız görünümü ister. |
| `getDownloadURL(uuid: string, signed = true): string` | İmzalı/imzasız belge ZIP indirme URL'si üretir; dosyayı kendisi indirmez. URL token içerdiğinden gizli kabul edin ve loglamayın. |
| `saveToDisk(uuid: string, dirName = '.', fileName = uuid): Promise<string>` | ZIP yanıtını sunucunun yerel dosya sistemine indirir; dizini oluşturur ve `.zip` uzantılı tam yolu döndürür. UUID hatası, HTTP/ağ hatası veya dosya sistemi hatası fırlatır. |
| `getAll(startDate: string, endDate: string): Promise<any[]>` | Hesabın düzenlediği belge özetlerini getirir. Tarihler `GG/AA/YYYY` olmalı; tarih aralığı en fazla yedi günlük farkla parçalara ayrılır ve ETTN'ye göre tekilleştirilir. Herhangi bir aralık başarısız olursa kısmi sonuç dönmez. |
| `getAllIssuedToMe(startDate: string, endDate: string, hourlySearch = 'NONE'): Promise<any[]>` | Hesaba gelen belge özetlerini getirir; portalın `hourlySearchInterval` alanını geçirir ve birleştirilmiş sonuçlara istemci filtrelerini uygular. |
| `getRequests(startDate: string, endDate: string): Promise<any[]>` | Gelen iptal/itiraz taleplerini döndürür. Tarih aralığı aynı biçim ve parçalara bölme kurallarını kullanır; liste filtre zincirini uygulamaz. |
| `cancellationRequest(uuid: string, explanation: string): Promise<string>` | Onaylanmış belge için iptal talebi gönderip portal metnini döndürür. Bu bir talep oluşturur; belgenin durumunu doğrudan değiştirdiği varsayılmamalıdır. |
| `objectionRequest(uuid: string, objectionMethod: string, documentId: string, documentDate: string, explanation: string): Promise<string>` | Belgeye itiraz talebi yollar. `objectionMethod` için `ObjectionMethod` kullanın; referans numarası/tarihi ve açıklama gereklidir. Portal yanıt metnini verir. |

`getAll()`/`getAllIssuedToMe()` tarafından üretilen kayıt türü portalın belge özetidir; ayrıntı gerekiyorsa kayıttaki `ettn` ile `getDocument(ettn)` çağırın. İki listeleme yöntemi de tamamlandığında geçici filtre, limit/ofset ve sütun seçimini temizler. Yön seçimi istemcide kalır.

#### Liste filtreleri ve durum

Bu yöntemlerin hepsi `this` döndürür ve bir sonraki `getAll()` veya `getAllIssuedToMe()` çağrısına uygulanır. Durum filtreleri (`onlySigned`, `onlyUnsigned`, `onlyDeleted`) portalın `onayDurumu` alanını; belge türü filtreleri `belgeTuru` alanını; `find...` yöntemleri ilgili alanlarda Türkçe yerel ayarına duyarsız alt dize aramasını kullanır.

| İmza | Etkisi |
| --- | --- |
| `onlySigned(): this`, `onlyUnsigned(): this`, `onlyDeleted(): this` | `Onaylandı`, `Onaylanmadı`, `Silinmiş` durumlarını seçer. |
| `onlyCurrent(): this` | Kurucuda seçilen `documentType` değerini seçer. |
| `onlyInvoice(): this`, `onlyProducerReceipt(): this`, `onlySelfEmployedReceipt(): this` | Fatura, müstahsil veya serbest meslek makbuzu türünü seçer. |
| `findRecipientName(value: string): this` | Alıcı ad/unvanında arar. |
| `findRecipientId(value: string): this` | Alıcı VKN/TCKN alanında arar. |
| `findDocumentId(value: string): this` | Belge numarasında arar. |
| `findEttn(value: string): this` | ETTN alanında arar. |
| `sortAsc(): this`, `sortDesc(): this` | Portalın mevcut sırasını korur veya birleştirilmiş satırları tersine çevirir; alana göre yeni bir sıralama yapmaz. |
| `setLimit(limit = 0, offset = 0): this` | Filtrelenmiş satırlara ofset ve üst sınır uygular. `limit=0` üst sınır koymaz. |
| `selectColumn(column: string, key?: string): this` | Sonuçta tek alan döndürür; `key` varsa `{ [row[key]]: row[column] }` nesnesi üretir. |
| `mapColumn(data: any[]): any[]` | Bekleyen sütun görünümünü verilen satırlara uygular; sütun seçilmemişse diziyi aynen verir. |
| `rowCount(): number` | Son listeleme filtrelerinden sonra, limit/ofset öncesindeki satır sayısını verir. |
| `lastId(): string` | Son güvenli yeni taslak korelasyonunun ETTN'sini verir; eşleşme belirsiz veya başarısızsa boş dize. Taslaktan bağımsız genel “son belge” sorgusu değildir. |

#### Test taşıması

`FetchLike`, `typeof fetch` tür takma adıdır. Testlerde veya özel taşıma entegrasyonunda `new Gib({ fetch })` ile sahte yanıt sağlayın. Aşağıdaki iskelet canlı GİB ağına bağlanmaz:

```ts
import { Gib } from 'gib-earsiv';

const gib = new Gib({
  fetch: async (_input, _init) => new Response(JSON.stringify({ data: [] }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  }),
});
```

Taşıma işlevi `RequestInfo | URL` ve `RequestInit` uyumlu olmalı ve `Response` döndürmelidir. Yanıt gövdesi JSON bekleyen GİB çağrılarında `{ data: ... }` biçiminde olmalıdır. Bu kanca test içindir; gerçek portal şemasını taklit eden örnek yanıtları üretim sayılmaz.

### Fatura sınıfları

#### `InvoiceItemModel` / `InvoiceItem`

`InvoiceItem`, `InvoiceItemModel`'in kısa adıdır. Kurucu `new InvoiceItem({ malHizmet, miktar, birimFiyat, kdvOrani, ... })` kullanır. Dört alan zorunludur. Varsayılanlar: `birim=Unit.Adet`, `iskontoOrani=0`, `iskontoTipi='İskonto'`, `iskontoNedeni=''`, tevkifat/özel matrah kodları ve tutarları `0`, `gtip=''`. KDV oranları `0, 1, 8, 10, 18, 20`; iskonto tipi `İskonto` veya `Arttırım` olmalıdır, aksi halde `RangeError` oluşur. `fiyat`, iskonto, satır tutarı ve KDV belirtilmemişse hesaplanır.

| Yöntem | Davranış |
| --- | --- |
| `static new(input): InvoiceItemModel` | Yeni satır oluşturur; constructor alanları ve doğrulamaları geçerlidir. |
| `static import(input): InvoiceItemModel` | Portal alanlarını iç modele eşleyerek içe aktarır ve import durumunu işaretler. |
| `static importFromApi(input): InvoiceItemModel` | API alan adlarını (KDV/diğer vergi sütunları dahil) iç alanlara dönüştürür ve kaynağı API olarak işaretler. |
| `static modelMap(input): Record<string, unknown>` | Portal `iskontoArttm` alanını model `iskontoTipi` alanına eşler; diğer değerleri korur. |
| `prepare(parent: InvoiceModel): this` | Fatura tipine göre KDV tevkifat kodunu çözer, özel matrah nedenini/GTİP biçimini denetler; uygun değilse `InvalidArgumentError` veya `InvalidFormatError`. `addItem()` sırasında otomatik çağrılır. |
| `addTax(tax, rate, amount = 0, vat = 0): this` | Vergi satırı ekler/günceller; parametreler `TaxLine` alanlarıdır. |
| `addTaxFromArray(taxes): this` | Tek vergi satırı veya satır dizisini ekler. `amount`/`vat` varsayılanı `0`. |
| `getTaxes(): TaxLine[]` | Vergi satırlarının kopyasını verir. |
| `totalTaxAmount(filter?): number`, `totalTaxVat(filter?): number` | İsteğe bağlı `(tax, index) => boolean` filtresiyle vergi tutarı/KDV alt toplamını hesaplar. |
| `getTotals(): Record<string, number>` | `birimFiyat`, `fiyat`, `iskontoTutari`, `malHizmetTutari`, `kdvTutari`, `ozelMatrahTutari` toplam alanlarını verir. |
| `get subtotal(): number` | İskonto/artırım uygulanmış satır matrahını verir. |
| `toArray(): Record<string, unknown>`, `export(): Record<string, unknown>` | Sırasıyla model görünümünü veya GİB alanlarına çevrilmiş yazma yükünü verir. |
| `each(callback): this`, `map(callback): this` | Her alan için callback çalıştırır; `map` callback sonucunu satır alanına yazar. Vergi dizisi `map` tarafından değiştirilmez. |
| `isImported()`, `isImportedDirty()`, `isImportedClean()`, `isImportedFromModel()`, `isImportedSafe()` | Nesnenin içe aktarma ve değiştirilmişlik durumunu boolean olarak verir. Karşılık gelen statik `isImported`, `isImportedDirty`, `isImportedSafe` erişimcileri model sınıfının durum bayraklarını okur/yazar. |

#### `InvoiceModel` / `Invoice`

`Invoice`, `InvoiceModel`'in kısa adıdır. `new Invoice(vknTckn, fields = {})` kurucusunda `tarih` bugünün yerel `GG/AA/YYYY` biçimi, `saat` yerel saat, `paraBirimi=Currency.TRY`, `hangiTip=Type.eArsivFatura`, `dovizKuru=0`, `faturaTipi=InvoiceType.Satis`, `uuid`/`belgeNumarasi` boş, satırlar ve iade referansları boş başlar. TRY dışı para biriminde sıfır olmayan kur gereklidir; değilse `InvalidArgumentError` oluşur. Başlıkta modelin tanımadığı GİB alanları `fields` içinde korunur.

| Yöntem/özellik | Davranış |
| --- | --- |
| `static new(vknTckn, fields = {}): InvoiceModel` | Kurucunun adlandırılmış eşdeğeri. |
| `static import(data): InvoiceModel` | Model görünümünü içe aktarır ve import durumunu işaretler. |
| `static importFromApi(data): InvoiceModel` | Portal `faturaUuid`, `faturaTarihi`, `dovzTLkur`, `malHizmetTable` ve benzeri alanları eşleyip alt satırları API'den içe aktarır. |
| `static modelMap(input): Record<string, unknown>` | Yaygın portal fatura alanlarını model alanlarına ters eşler. |
| `addItem(...items: InvoiceItemModel[]): this` | Satırları faturaya ekler; her satırda `prepare(fatura)` çağırır. İçe aktarılmış faturayı dirty olarak işaretler. |
| `getItems(toExport = false)` | Satır modellerinin kopyasını; `true` ise dışa aktarılmış nesneleri verir. |
| `mapItems(mapper): this` | `(invoice, item, index)` mapper'ıyla satır dizisini dönüştürür. |
| `getTaxes(): TaxLine[]` | Satırlardaki tüm vergileri birleştirir. |
| `addReturnItem(...items): this`, `getReturnItems()` | İade faturasında referansları ekler; tür `Iade` değilse ekleme yapılmaz. Getirici dizi kopyası döndürür. |
| `setNote(note): this` | `fields.not` alanını ayarlar. |
| `getUuid(): string`, `setUuid(uuid): this` | ETTN okur/yazar. Boş değer temizler; boş olmayan UUID biçimi hatalıysa `InvalidArgumentError`. |
| `get matrah`, `hesaplananKdv`, `malHizmetToplamTutari`, `toplamIskonto`, `vergilerToplami`, `vergilerDahilToplamTutar`, `odenecekTutar` | Satır ve vergi verilerinden faturanın tutarlarını hesaplar. Tevkifat/stopaj vergi sınıfları ödenecek toplamdan düşülür. |
| `getPaymentTotal(): number`, `getTotals(): Record<string, number>` | Ödenecek tutarı veya toplu tutar alanlarını döndürür. |
| `toArray()`, `export()` | Model alanlarını veya GİB'in fatura oluşturma/güncelleme alan adlarını döndürür. `export()` satırları da çevirir. |
| `each(callback)`, `eachWith(data, callback)`, `map(callback)` | Model alanlarını dolaşır, harici iterable ile eşler veya callback dönüşlerini yazar. `map` içe aktarılmış modeli dirty yapar. |
| `isImported()`, `isImportedDirty()`, `isImportedClean()`, `isImportedFromModel()`, `isImportedSafe()` | İçeri alma ve değişiklik durumunu bildirir; sınıfta aynı adlı statik boolean erişimcileri de vardır. |

`InvoiceReturnItemModel` kurucusu `new InvoiceReturnItemModel(faturaNo, duzenlenmeTarihi)` GİB fatura numarasını ve tarihi denetler. `static new({ faturaNo, duzenlenmeTarihi } | [faturaNo, duzenlenmeTarihi])` iki giriş biçimini kabul eder; `toArray()` iki alanlı nesne verir.

### Makbuz sınıfları

`ProducerReceiptModel` (müstahsil) ve `SelfEmployedReceiptModel` (serbest meslek), `fields = {}` alan, tarih/saat/UUID ve satır listesi başlatan ortak makbuz modelinin yöntemlerini miras alır. Tarih ve saat belirtilmezse yerel zaman kullanılır. Ortak yöntemler:

| Yöntem | Davranış |
| --- | --- |
| `static new(fields = {})`, `static import(fields)`, `static importFromApi(fields)` | Yeni model oluşturur veya iç/API alanlarını içe alıp import durumunu işaretler. Alt sınıf için aynı alt sınıftan nesne döner. |
| `static modelMap(input)` | Varsayılan olarak alanları değiştirmeden kopyalar. |
| `get vknTckn(): string` | Başlık alanlarından vergi/kimlik numarasını verir; yoksa boş dize. |
| `getUuid(): string`, `setUuid(uuid): this` | ETTN okur/yazar; geçersiz UUID için `InvalidArgumentError`. |
| `addItem(...items): this`, `getItems(toExport = false)`, `mapItems(mapper): this` | Makbuz satırlarını ekler, kopyasını veya dışa aktarımını verir, ya da `(receipt, item, index)` callback'iyle eşler. |
| `getTaxes(): TaxLine[]` | Satırların desteklediği vergi satırlarını birleştirir. |
| `setNote(note): this` | Varsayılan `fields.not` alanını ayarlar; serbest meslek makbuzunda `fields.aciklama` kullanılır. |
| `toArray()`, `export()` | Model görünümü veya GİB'e gönderilen belge tipine özel alanları verir. |
| `each(callback)`, `eachWith(data, callback)`, `map(callback)` | Alanları dolaşır, iterable'ı callback'le eşler veya alan değerlerini dönüştürür. `map`, import durumunu dirty olarak işaretler. |
| `isImported()`, `isImportedDirty()`, `isImportedClean()`, `isImportedFromModel()`, `isImportedSafe()` | Import kaynağı/değişiklik durumunu bildirir; sınıfta aynı adlı statik bayrak erişimcileri bulunur. |

`ProducerReceiptModel` ayrıca `malHizmetToplamTutari`, `odenecekTutar`, `getPaymentTotal()` ve `getTotals()` sağlar. Dışa aktarımda `mustahsilTable`/teslim tarihi alanlarını üretir. `ProducerReceiptItemModel(malHizmet, miktar, birim, birimFiyat, gvStopajOrani)` satır tutarı ve stopajı hesaplar; `addTax`, `addTaxFromArray`, `getTaxes`, `totalTaxAmount`, `totalTaxVat`, `getTotals`, `prepare`, `toArray`, `export`, `static new/import/importFromApi/modelMap` yöntemlerini sunar. `prepare(parent)` üst tipe özgü ek doğrulama yapmaz.

`SelfEmployedReceiptModel` `brutUcret`, `gvStopajTutari`, `netUcretTutari`, `kdvTutari`, `kdvTevkifatTutari`, `tahsilEdilenKdv`, `odenecekTutar` hesaplayıcılarıyla `getPaymentTotal()` ve `getTotals()` sağlar. `SelfEmployedReceiptItemModel(neIcinAlindigi, brutUcret, kdvOrani, gvStopajOrani = 0, kdvTevkifatOrani = 0)` satır stopaj, net ücret, KDV, tevkifat ve net alınan tutarı hesaplar. KDV oranı `0, 1, 8, 10, 18, 20` dışında ise `InvalidArgumentError`; yöntemleri `static new/import/importFromApi/modelMap`, `prepare`, `getTotals`, `toArray`, `export` ve import durum yardımcılarıdır.

### `UserDataModel`

`new UserDataModel(fields = {})` profil alanlarını sarmalar. `static new(input = {})`, `static import(input)`, `static importFromApi(input)` ve `static modelMap(input)` alanları oluşturur/kopyalar. `toArray()` ve `export()` profil alanlarının sığ kopyasını verir; `each(callback)`, `eachWith(data, callback)`, `map(callback)` alanlar üzerinde çalışır. `map()` içe aktarılmış modeli dirty işaretler. `isImported()`, `isImportedDirty()`, `isImportedClean()`, `isImportedFromModel()`, `isImportedSafe()` örnek durumu; statik `isImported`, `isImportedDirty`, `isImportedSafe` erişimcileri sınıf bayraklarını verir. Profil güncelleme için model `Gib.updateUserData()`'ya verilebilir.

### Enum ve yardımcı türler

Paket kökünden `TaxLine`, `DraftModel`, `FetchLike`, `TaxCodeInfo` türleri de dışa aktarılır. `TaxLine` alanları `{ tax: string; rate: number; amount: number; vat: number }`; `TaxCodeInfo` alanları `{ rate: number; name: string }` şeklindedir. `DraftModel`, `uuid`, `vknTckn`, `tarih`, `saat`, dışa aktarılabilir `malHizmetListe` ve `export()` taşıyan belge modelinin en küçük sözleşmesidir.

| Dışa aktarım | Kullanım |
| --- | --- |
| `DocumentType` | `Invoice`, `ProducerReceipt`, `SelfEmployedReceipt`; istemci belge tipini seçer. |
| `InvoiceType` | `Satis`, `Iade`, `Tevkifat`, `Istisna`, `OzelMatrah`, `IhracKayitli`, `KonaklamaVergisi`; fatura vergisi/alan doğrulamalarını etkiler. |
| `Currency`, `Unit`, `Type`, `Tax`, `ObjectionMethod` | GİB para birimi, ölçü, e-Arşiv türü, vergi ve itiraz yöntemi kodları. Enum üye listeleri [Enum ve yardımcı fonksiyonlar](#model-ve-vergi-referansi) bölümündedir. |
| `invoiceTypeAlias(type)`, `typeAlias(type)`, `currencyAlias(currency)`, `unitAlias(unit)`, `taxAlias(tax)` | Enum kodunu insan tarafından okunur etikete çevirir. Bilinmeyen kod için etiket `undefined` olabilir. |
| `getTaxCodes(tax): Record<string, TaxCodeInfo>` | KDV tevkifatında kod → `{ rate, name }` tablosunun kopyasını verir; diğer vergi türlerinde boş nesne. |
| `getTaxRate(tax, code): number \| false` | Vergi/kod için tanımlı oranı verir; yoksa `false`. |
| `invoiceTypeReasons(type): Record<number, string>` | `OzelMatrah` için neden kodları ve etiketleri; diğer türlerde boş nesne. |
| `isStoppageTax(tax)`, `isWithholdingTax(tax)`, `hasVat(tax)` | Vergi kodunun stopaj, tevkifat veya KDV hesaplamasına katılma sınıfını boolean olarak bildirir. Parametre `Tax \| string`. |

### Hata sınıfları

| Hata | Ne zaman görülür |
| --- | --- |
| `FaturaError` | Ortak taban; `message`, isteğe bağlı `request`, `response`, HTTP `status` alanları bulunur. |
| `ApiError` | Portal işlem hatası veya beklenmeyen/eksik API verisi. |
| `SessionExpiredError` | Portal oturum zaman aşımı; `ApiError` alt sınıfıdır. Yalnızca kimlik bilgileri bulunan güvenli okumalar bir kez yeniden giriş yapabilir. |
| `BadResponseError` | Ağ, timeout, JSON veya HTTP yanıt hatası. Yazma sonucunun belirsiz kalabileceği durumlarda kontrol etmeden tekrarlamayın. |
| `InvalidArgumentError` | Desteklenmeyen argüman, para birimi kuru veya UUID gibi değer. |
| `InvalidFormatError` | Tarih, GTİP ya da belge alanının biçimi geçersiz. |
| `DraftPreflightError` | Yeni taslak ön koşulu/portal snapshot'ı başarısız oldu; taslak yazma isteği henüz gönderilmedi. |
| `DraftCorrelationError` | Yeni taslak isteği gönderilmiş olabilir ancak oluşan ETTN güvenle eşleştirilemedi. Portalı inceleyip sonucu çözmeden yeniden göndermeyin. |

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
