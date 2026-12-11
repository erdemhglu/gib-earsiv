export enum DocumentType {
  Invoice = 'FATURA',
  SelfEmployedReceipt = 'SERBEST MESLEK MAKBUZU',
  ProducerReceipt = 'MÜSTAHSİL MAKBUZU',
}

export enum InvoiceType {
  Satis = 'SATIS',
  Iade = 'IADE',
  Tevkifat = 'TEVKIFAT',
  Istisna = 'ISTISNA',
  OzelMatrah = 'OZELMATRAH',
  IhracKayitli = 'IHRACKAYITLI',
  KonaklamaVergisi = 'KONAKLAMAVERGISI',
}

export enum Currency {
  AFN = 'AFN', DZD = 'DZD', ARS = 'ARS', AWG = 'AWG', AUD = 'AUD', AZM = 'AZM',
  BSD = 'BSD', BHD = 'BHD', THB = 'THB', PAB = 'PAB', BBD = 'BBD', BYR = 'BYR',
  BZD = 'BZD', BMD = 'BMD', VEB = 'VEB', BOB = 'BOB', BGN = 'BGN', BRL = 'BRL',
  BND = 'BND', BIF = 'BIF', CAD = 'CAD', CVE = 'CVE', KYD = 'KYD', GHC = 'GHC',
  XAF = 'XAF', XPF = 'XPF', CLP = 'CLP', COP = 'COP', KMF = 'KMF', NIO = 'NIO',
  CRC = 'CRC', CUP = 'CUP', CYP = 'CYP', CZK = 'CZK', DKK = 'DKK', GMD = 'GMD',
  MKD = 'MKD', AED = 'AED', DJF = 'DJF', STD = 'STD', DOP = 'DOP', VND = 'VND',
  AMD = 'AMD', XCD = 'XCD', EGP = 'EGP', SVC = 'SVC', ETB = 'ETB', FKP = 'FKP',
  FJD = 'FJD', HUF = 'HUF', CDF = 'CDF', GIP = 'GIP', XAU = 'XAU', HTG = 'HTG',
  PYG = 'PYG', GNF = 'GNF', GYD = 'GYD', HKD = 'HKD', UAH = 'UAH', ISK = 'ISK',
  INR = 'INR', IQD = 'IQD', IRR = 'IRR', JMD = 'JMD', JOD = 'JOD', KES = 'KES',
  PGK = 'PGK', LAK = 'LAK', EEK = 'EEK', HRK = 'HRK', KWD = 'KWD', MWK = 'MWK',
  AOA = 'AOA', MMK = 'MMK', GEL = 'GEL', LVL = 'LVL', LBP = 'LBP', ALL = 'ALL',
  HNL = 'HNL', SLL = 'SLL', ROL = 'ROL', LRD = 'LRD', LYD = 'LYD', SZL = 'SZL',
  LTL = 'LTL', LSL = 'LSL', MGF = 'MGF', MYR = 'MYR', MTL = 'MTL', TMM = 'TMM',
  MUR = 'MUR', MZM = 'MZM', MXN = 'MXN', MDL = 'MDL', MAD = 'MAD', NGN = 'NGN',
  ERN = 'ERN', NAD = 'NAD', NPR = 'NPR', ANG = 'ANG', YUM = 'YUM', ILS = 'ILS',
  TWD = 'TWD', NZD = 'NZD', KPW = 'KPW', NOK = 'NOK', BTN = 'BTN', PEN = 'PEN',
  MRO = 'MRO', TOP = 'TOP', PKR = 'PKR', XPD = 'XPD', MOP = 'MOP', UYU = 'UYU',
  PHP = 'PHP', XPT = 'XPT', BWP = 'BWP', QAR = 'QAR', GTQ = 'GTQ', ZAR = 'ZAR',
  OMR = 'OMR', KHR = 'KHR', MVR = 'MVR', RON = 'RON', IDR = 'IDR', RUB = 'RUB',
  RWF = 'RWF', SAR = 'SAR', XDR = 'XDR', SCR = 'SCR', XAG = 'XAG', SGD = 'SGD',
  SKK = 'SKK', SBD = 'SBD', SOS = 'SOS', LKR = 'LKR', KGS = 'KGS', TJS = 'TJS',
  SHP = 'SHP', SDD = 'SDD', SRG = 'SRG', SEK = 'SEK', CHF = 'CHF', SYP = 'SYP',
  BDT = 'BDT', WST = 'WST', TZS = 'TZS', KZT = 'KZT', SIT = 'SIT', TTD = 'TTD',
  MNT = 'MNT', TND = 'TND', UGX = 'UGX', UZS = 'UZS', VUV = 'VUV', KRW = 'KRW',
  YER = 'YER', JPY = 'JPY', CNY = 'CNY', ZWD = 'ZWD', PLN = 'PLN',
  TRY = 'TRY',
  USD = 'USD',
  EUR = 'EUR',
  GBP = 'GBP',
}

export enum Unit {
  Gun = 'DAY',
  Ay = 'MON',
  Yil = 'ANN',
  Saat = 'HUR',
  Dk = 'D61',
  Sn = 'D62',
  Adet = 'C62',
  Pk = 'PA',
  Kutu = 'BX',
  Mgm = 'MGM',
  Grm = 'GRM',
  Kgm = 'KGM',
  Ltr = 'LTR',
  Ton = 'TNE',
  Nt = 'NT',
  Gt = 'GT',
  Mmt = 'MMT',
  Cmt = 'CMT',
  Mtr = 'MTR',
  Ktm = 'KTM',
  Mlt = 'MLT',
  Mm3 = 'MMQ',
  Cm2 = 'CMK',
  Cmq = 'CMQ',
  M2 = 'MTK',
  M3 = 'MTQ',
  Kjo = 'KJO',
  Clt = 'CLT',
  Ct = 'CT',
  Kwh = 'KWH',
  Mwh = 'MWH',
  Cct = 'CCT',
  Gkj = 'D30',
  Klt = 'D40',
  Lpa = 'LPA',
  Kgm2 = 'B32',
  Ncl = 'NCL',
  Pr = 'PR',
  Kmt = 'R9',
  Set = 'SET',
  T3 = 'T3',
  Scm = 'Q37',
  Ncm = 'Q39',
  Mmbtu = 'J39',
  Cm3 = 'G52',
  Dzn = 'DZN',
  Dm2 = 'DMK',
  Dmt = 'DMT',
  Har = 'HAR',
  Lm = 'LM',
}

export enum Type {
  eArsivFatura = '5000/30000',
  eArsivDiger = 'Buyuk',
}

/** Human-readable labels for GİB enum values. */
export function invoiceTypeAlias(type: InvoiceType): string {
  return ({
    [InvoiceType.Satis]: 'Satış', [InvoiceType.Iade]: 'İade',
    [InvoiceType.Tevkifat]: 'Tevkifat', [InvoiceType.Istisna]: 'İstisna',
    [InvoiceType.OzelMatrah]: 'Özel Matrah', [InvoiceType.IhracKayitli]: 'İhraç Kayıtlı',
    [InvoiceType.KonaklamaVergisi]: 'Konaklama Vergisi',
  })[type];
}

export function typeAlias(type: Type): string {
  return type === Type.eArsivFatura ? 'E-Arşiv Fatura' : 'E-Arşiv Diğer';
}

export function currencyAlias(currency: Currency): string {
  return ({
    AFN: 'Afghani', DZD: 'Algerian Dinar', ARS: 'Argentine Peso', AWG: 'Aruban Guilder',
    AUD: 'Australian Dollar', AZM: 'Azerbaijanian Manat', BSD: 'Bahamian Dollar',
    BHD: 'Bahraini Dinar', THB: 'Baht', PAB: 'Balboa', BBD: 'Barbados Dollar',
    BYR: 'Belarussian Ruble', BZD: 'Belize Dollar', BMD: 'Bermudian Dollar', VEB: 'Bolivar',
    BOB: 'Boliviano', BGN: 'Bulgarian Lev', BRL: 'Brazilian Real', BND: 'Brunei Dollar',
    BIF: 'Burundi Franc', CAD: 'Canadian Dollar', CVE: 'Cape Verde Escudo',
    KYD: 'Cayman Islands Dollar', GHC: 'Cedi', XAF: 'CFA Franc', XPF: 'CFP Franc',
    CLP: 'Chilean Peso', COP: 'Colombian Peso', KMF: 'Comoro Franc', NIO: 'Cordoba Oro',
    CRC: 'Costa Rican Colon', CUP: 'Cuban Peso', CYP: 'Cyprus Pound', CZK: 'Czech Koruna',
    DKK: 'Danish Krone', GMD: 'Dalasi', MKD: 'Denar', AED: 'Dirham', DJF: 'Djibouti Franc',
    STD: 'Dobra', DOP: 'Dominican Peso', VND: 'Dong', AMD: 'Dram',
    XCD: 'East Carribean Dollar', EGP: 'Egyptian Pound', SVC: 'El Salvador Colon',
    ETB: 'Ethopian Birr', EUR: 'Euro', FKP: 'Falkland Islands Pound', FJD: 'Fiji Dollar',
    HUF: 'Forint', CDF: 'Franc Congolais', GIP: 'Gibraltar Pound', XAU: 'Gold',
    HTG: 'Gourde', PYG: 'Guarani', GNF: 'Guinea Franc', GYD: 'Guyana Dollar', HKD: 'HKD',
    UAH: 'Hryvnia', ISK: 'Iceland Krona', INR: 'Indian Rupee', IQD: 'Iraqi Dinar',
    IRR: 'Iranian Rial', JMD: 'Jamaican Dollar', JOD: 'Jordanian Dinar', KES: 'Kenyan Shilling',
    PGK: 'Kina', LAK: 'Kip', EEK: 'Kroon', HRK: 'Kuna', KWD: 'Kuwaiti Dinar', MWK: 'Kwacha',
    AOA: 'Kwanza', MMK: 'Kyat', GEL: 'Lari', LVL: 'Latvian Lats', LBP: 'Lebanese Pound',
    ALL: 'Lek', HNL: 'Lempira', SLL: 'Leone', ROL: 'Leu', LRD: 'Liberian Dollar',
    LYD: 'Libyan Dinar', SZL: 'Lilangeni', LTL: 'Lithuanian Litas', LSL: 'Loti',
    MGF: 'Malagasy Franc', MYR: 'Malaysian Ringgit', MTL: 'Maltese Lira', TMM: 'Manat',
    MUR: 'Mauritius Rupee', MZM: 'Metical', MXN: 'Mexican Peso', MDL: 'Moldovan Leu',
    MAD: 'Morrocan Dirham', NGN: 'Naira', ERN: 'Nakfa', NAD: 'Namibia Dollar',
    NPR: 'Nepalese Rupee', ANG: 'Netherlands Antillian Guilder', YUM: 'New Dinar',
    ILS: 'New Israeli Sheqel', TWD: 'New Taiwan Dollar', NZD: 'New Zealand Dollar',
    KPW: 'North Korean Won', NOK: 'Norwegian Krone', BTN: 'Ngultrum', PEN: 'Nuevo Sol',
    MRO: 'Ouguiya', TOP: "Pa'anga", PKR: 'Pakistan Rupee', XPD: 'Palladium', MOP: 'Pataca',
    UYU: 'Peso Uruguayo', PHP: 'Philippine Peso', XPT: 'Platinum', GBP: 'Pound Sterling',
    BWP: 'Pula', QAR: 'Qatari Rial', GTQ: 'Quetzal', ZAR: 'Rand', OMR: 'Rial Omani',
    KHR: 'Riel', MVR: 'Rufiyaa', RON: 'Rumen Leyi', IDR: 'Rupiah', RUB: 'Russian Ruble',
    RWF: 'Rwanda Franc', SAR: 'Saudi Riyal', XDR: 'SDR', SCR: 'Seychelles Rupee',
    XAG: 'Silver', SGD: 'Singapore Dollar', SKK: 'Slovak Koruna', SBD: 'Solomon Islands Dollar',
    SOS: 'Somali Shilling', LKR: 'Sri Lanka Rupee', KGS: 'Som', TJS: 'Somoni',
    SHP: 'St. Helena Pound', SDD: 'Sudanese Dinar', SRG: 'Suriname Guilder',
    SEK: 'Swedish Krona', CHF: 'Swiss Franc', SYP: 'Syrian Pound', BDT: 'Taka', WST: 'Tala',
    TZS: 'Tanzanian Shilling', KZT: 'Tenge', SIT: 'Tolar', TTD: 'Trinidad and Tobago Dollar',
    MNT: 'Tugrik', TND: 'Tunisian Dinar', TRY: 'Turkish Lira', UGX: 'Uganda Shilling',
    USD: 'American Dollar', UZS: 'Uzbekistan Sum', VUV: 'Vatu', KRW: 'Won', YER: 'Yemeni Rial',
    JPY: 'Yen', CNY: 'Yuan Renminbi', ZWD: 'Zimbabwe Dollar', PLN: 'Zloty',
  })[currency];
}

export function unitAlias(unit: Unit): string {
  return ({
    [Unit.Gun]: 'Gün', [Unit.Ay]: 'Ay', [Unit.Yil]: 'Yıl', [Unit.Saat]: 'Saat',
    [Unit.Dk]: 'Dakika', [Unit.Sn]: 'Saniye', [Unit.Adet]: 'Adet', [Unit.Pk]: 'Paket',
    [Unit.Kutu]: 'Kutu', [Unit.Mgm]: 'Mg', [Unit.Grm]: 'Gram', [Unit.Kgm]: 'Kg',
    [Unit.Ltr]: 'Lt', [Unit.Ton]: 'Ton', [Unit.Nt]: 'Net Ton', [Unit.Gt]: 'Gross ton',
    [Unit.Mmt]: 'Mm', [Unit.Cmt]: 'Cm', [Unit.Mtr]: 'M', [Unit.Ktm]: 'Km',
    [Unit.Mlt]: 'Ml', [Unit.Mm3]: 'Mm3', [Unit.Cm2]: 'Cm2', [Unit.Cmq]: 'Cm3',
    [Unit.M2]: 'M2', [Unit.M3]: 'M3', [Unit.Kjo]: 'Kj', [Unit.Clt]: 'Cl',
    [Unit.Ct]: 'Karat', [Unit.Kwh]: 'Kwh', [Unit.Mwh]: 'Mwh',
    [Unit.Cct]: 'Ton Başına Taşıma Kapasitesi', [Unit.Gkj]: 'Brüt Kalori',
    [Unit.Klt]: '1000 Lt', [Unit.Lpa]: 'Saf Alkol Lt', [Unit.Kgm2]: 'Kg M2',
    [Unit.Ncl]: 'Hücre Adet', [Unit.Pr]: 'Çift', [Unit.Kmt]: '1000 M3',
    [Unit.Set]: 'Set', [Unit.T3]: '1000 Adet', [Unit.Scm]: 'Scm', [Unit.Ncm]: 'Ncm',
    [Unit.Mmbtu]: 'Mmbtu', [Unit.Cm3]: 'Cm³', [Unit.Dzn]: 'Düzine',
    [Unit.Dm2]: 'Dm2', [Unit.Dmt]: 'Dm', [Unit.Har]: 'Ha', [Unit.Lm]: 'Metretül (LM)',
  })[unit];
}

export enum ObjectionMethod {
  Kep = 'KEP',
  Noter = 'NOTER',
  Taahhutlu = 'TAAHHUTLU',
  Telgraf = 'TELGRAF',
}

export enum Tax {
  BankaMuameleleri = '0021',
  KKDFKesintisi = '0061',
  OTV1Liste = '0071',
  OTV2Liste = '9077',
  OTV3Liste = '0073',
  OTV4Liste = '0074',
  OTV3AListe = '0075',
  OTV3BListe = '0076',
  OTV3CListe = '0077',
  Damga = '1047',
  Damga5035 = '1048',
  OzelIletisim = '4080',
  OzelIletisim5035 = '4081',
  KDVTevkifat = '9015',
  BSMV4961 = '9021',
  BorsaTescil = '8001',
  EnerjiFonu = '8002',
  ElkHavagazTuketim = '4071',
  TRTPayi = '8004',
  ElkTuketim = '8005',
  TKKullanim = '8006',
  TKRuhsat = '8007',
  CevreTemizlik = '8008',
  GVStopaj = '0003',
  KVStopaj = '0011',
  MeraFonu = '9040',
  OTV1ListeTevkifat = '4171',
  BelOdHalRusum = '9944',
  Konaklama = '0059',
  SGKPrim = 'SGK_PRIM',
}

export type TaxCodeInfo = { rate: number; name: string };

const withholdingCodes: Record<string, TaxCodeInfo> = {
  601: { rate: 40, name: 'Yapım İşleri ile Bu İşlerle Birlikte İfa Edilen Mühendislik-Mimarlık ve Etüt-Proje Hizmetleri [KDVGUT-(I/C-2.1.3.2.1)]' },
  602: { rate: 90, name: 'Etüt, plan-proje, danışmanlık, denetim vb' },
  603: { rate: 70, name: 'Makine, Teçhizat, Demirbaş ve Taşıtlara Ait Tadil, Bakım ve Onarım Hizmetleri [KDVGUT- (I/C-2.1.3.2.3)]' },
  604: { rate: 50, name: 'Yemek servis hizmeti' },
  605: { rate: 50, name: 'Organizasyon hizmeti' },
  606: { rate: 90, name: 'İşgücü temin hizmetleri' },
  607: { rate: 90, name: 'Özel güvenlik hizmeti' },
  608: { rate: 90, name: 'Yapı denetim hizmetleri' },
  609: { rate: 70, name: 'Fason Olarak Yaptırılan Tekstil ve Konfeksiyon İşleri, Çanta ve Ayakkabı Dikim İşleri ve Bu İşlere Aracılık Hizmetleri [KDVGUT-(I/C-2.1.3.2.7)]' },
  610: { rate: 90, name: 'Turistik mağazalara verilen müşteri bulma/ götürme hizmetleri' },
  611: { rate: 90, name: 'Spor kulüplerinin yayın, reklam ve isim hakkı gelirlerine konu işlemleri' },
  612: { rate: 90, name: 'Temizlik Hizmeti [KDVGUT-(I/C-2.1.3.2.10)]' },
  613: { rate: 90, name: 'Çevre, Bahçe ve Bakım Hizmetleri [KDVGUT-(I/C-2.1.3.2.11)]' },
  614: { rate: 50, name: 'Servis taşımacıliğı' },
  615: { rate: 70, name: 'Her Türlü Baskı ve Basım Hizmetleri [KDVGUT-(I/C-2.1.3.2.12)]' },
  616: { rate: 50, name: 'Diğer Hizmetler [KDVGUT-(I/C-2.1.3.2.13)]' },
  617: { rate: 70, name: 'Hurda metalden elde edilen külçe teslimleri' },
  618: { rate: 70, name: 'Hurda Metalden Elde Edilenler Dışındaki Bakır, Çinko, Demir Çelik, Alüminyum ve Kurşun Külçe Teslimi [KDVGUT-(I/C-2.1.3.3.1)]' },
  619: { rate: 70, name: 'Bakir, çinko ve alüminyum ürünlerinin teslimi' },
  620: { rate: 70, name: 'istisnadan vazgeçenlerin hurda ve atık teslimi' },
  621: { rate: 90, name: 'Metal, plastik, lastik, kauçuk, kâğit ve cam hurda ve atıklardan elde edilen hammadde teslimi' },
  622: { rate: 90, name: 'Pamuk, tiftik, yün ve yapaği ile ham post ve deri teslimleri' },
  623: { rate: 50, name: 'Ağaç ve orman ürünleri teslimi' },
  624: { rate: 20, name: 'Yük Taşımacılığı Hizmeti [KDVGUT-(I/C-2.1.3.2.11)]' },
  625: { rate: 30, name: 'Ticari Reklam Hizmetleri [KDVGUT-(I/C-2.1.3.2.15)]' },
  626: { rate: 20, name: 'Diğer Teslimler [KDVGUT-(I/C-2.1.3.3.7.)]' },
  627: { rate: 50, name: 'Demir-Çelik Ürünlerinin Teslimi [KDVGUT-(I/C-2.1.3.3.8)]' },
  '627-Ex': { rate: 40, name: 'Demir-Çelik Ürünlerinin Teslimi [KDVGUT-(I/C-2.1.3.3.8)] (01/11/2022 tarihi öncesi)' },
  801: { rate: 100, name: '[Tam Tevkifat] Yapım İşleri ile Bu İşlerle Birlikte İfa Edilen Mühendislik-Mimarlık ve Etüt-Proje Hizmetleri[KDVGUT-(I/C-2.1.3.2.1)]' },
  802: { rate: 100, name: '[Tam Tevkifat] Etüt, Plan-Proje, Danışmanlık, Denetim ve Benzeri Hizmetler[KDVGUT-(I/C-2.1.3.2.2)]' },
  803: { rate: 100, name: '[Tam Tevkifat] Makine, Teçhizat, Demirbaş ve Taşıtlara Ait Tadil, Bakım ve Onarım Hizmetleri[KDVGUT- (I/C-2.1.3.2.3)]' },
  804: { rate: 100, name: '[Tam Tevkifat] Yemek Servis Hizmeti[KDVGUT-(I/C-2.1.3.2.4)]' },
  805: { rate: 100, name: '[Tam Tevkifat] Organizasyon Hizmeti[KDVGUT-(I/C-2.1.3.2.4)]' },
  806: { rate: 100, name: '[Tam Tevkifat] İşgücü Temin Hizmetleri[KDVGUT-(I/C-2.1.3.2.5)]' },
  807: { rate: 100, name: '[Tam Tevkifat] Özel Güvenlik Hizmeti[KDVGUT-(I/C-2.1.3.2.5)]' },
  808: { rate: 100, name: '[Tam Tevkifat] Yapı Denetim Hizmetleri[KDVGUT-(I/C-2.1.3.2.6)]' },
  809: { rate: 100, name: '[Tam Tevkifat] Fason Olarak Yaptırılan Tekstil ve Konfeksiyon İşleri, Çanta ve Ayakkabı Dikim İşleri ve Bu İşlere Aracılık Hizmetleri[KDVGUT-(I/C-2.1.3.2.7)]' },
  810: { rate: 100, name: '[Tam Tevkifat] Turistik Mağazalara Verilen Müşteri Bulma/ Götürme Hizmetleri[KDVGUT-(I/C-2.1.3.2.8)]' },
  811: { rate: 100, name: '[Tam Tevkifat] Spor Kulüplerinin Yayın, Reklâm ve İsim Hakkı Gelirlerine Konu İşlemleri[KDVGUT-(I/C-2.1.3.2.9)]' },
  812: { rate: 100, name: '[Tam Tevkifat] Temizlik Hizmeti[KDVGUT-(I/C-2.1.3.2.10)]' },
  813: { rate: 100, name: '[Tam Tevkifat] Çevreve Bahçe Bakım Hizmetleri[KDVGUT-(I/C-2.1.3.2.10)]' },
  814: { rate: 100, name: '[Tam Tevkifat] Servis Taşımacılığı Hizmeti[KDVGUT-(I/C-2.1.3.2.11)]' },
  815: { rate: 100, name: '[Tam Tevkifat] Her Türlü Baskı ve Basım Hizmetleri[KDVGUT-(I/C-2.1.3.2.12)]' },
  816: { rate: 100, name: '[Tam Tevkifat] Hurda Metalden Elde Edilen Külçe Teslimleri[KDVGUT-(I/C-2.1.3.3.1)]' },
  817: { rate: 100, name: '[Tam Tevkifat] Hurda Metalden Elde Edilenler Dışındaki Bakır, Çinko, Demir Çelik, Alüminyum ve Kurşun Külçe Teslimi [KDVGUT-(I/C-2.1.3.3.1)]' },
  818: { rate: 100, name: '[Tam Tevkifat] Bakır, Çinko, Alüminyum ve Kurşun Ürünlerinin Teslimi[KDVGUT-(I/C-2.1.3.3.2)]' },
  819: { rate: 100, name: '[Tam Tevkifat] İstisnadan Vazgeçenlerin Hurda ve Atık Teslimi[KDVGUT-(I/C-2.1.3.3.3)]' },
  820: { rate: 100, name: '[Tam Tevkifat] Metal, Plastik, Lastik, Kauçuk, Kâğıt ve Cam Hurda ve Atıklardan Elde Edilen Hammadde Teslimi[KDVGUT-(I/C-2.1.3.3.4)]' },
  821: { rate: 100, name: '[Tam Tevkifat] Pamuk, Tiftik, Yün ve Yapağı İle Ham Post ve Deri Teslimleri[KDVGUT-(I/C-2.1.3.3.5)]' },
  822: { rate: 100, name: '[Tam Tevkifat] Ağaç ve Orman Ürünleri Teslimi[KDVGUT-(I/C-2.1.3.3.6)]' },
  823: { rate: 100, name: '[Tam Tevkifat] Yük Taşımacılığı Hizmeti [KDVGUT-(I/C-2.1.3.2.11)]' },
  824: { rate: 100, name: '[Tam Tevkifat] Ticari Reklam Hizmetleri [KDVGUT-(I/C-2.1.3.2.15)]' },
  825: { rate: 100, name: '[Tam Tevkifat] Demir-Çelik Ürünlerinin Teslimi [KDVGUT-(I/C-2.1.3.3.8)]' },
};

export function getTaxCodes(tax: Tax): Record<string, TaxCodeInfo> {
  return tax === Tax.KDVTevkifat ? { ...withholdingCodes } : {};
}

export function getTaxRate(tax: Tax, code: string | number): number | false {
  return getTaxCodes(tax)[String(code)]?.rate ?? false;
}

export function isStoppageTax(tax: Tax | string): boolean {
  return [Tax.KDVTevkifat, Tax.GVStopaj, Tax.KVStopaj, Tax.MeraFonu, Tax.SGKPrim]
    .includes(tax as Tax);
}

export function isWithholdingTax(tax: Tax | string): boolean {
  return [Tax.KDVTevkifat, Tax.OTV1ListeTevkifat].includes(tax as Tax);
}

export function hasVat(tax: Tax | string): boolean {
  return [Tax.KKDFKesintisi, Tax.OTV1Liste, Tax.OTV2Liste, Tax.OTV3Liste, Tax.OTV4Liste,
    Tax.OTV3AListe, Tax.OTV3BListe, Tax.OTV3CListe, Tax.EnerjiFonu, Tax.ElkHavagazTuketim,
    Tax.TRTPayi, Tax.ElkTuketim, Tax.OTV1ListeTevkifat, Tax.BelOdHalRusum].includes(tax as Tax);
}

export function taxAlias(tax: Tax): string {
  return ({
    [Tax.BankaMuameleleri]: 'Banka Muameleleri Vergisi', [Tax.KKDFKesintisi]: 'KKDF Kesintisi',
    [Tax.OTV1Liste]: 'ÖTV 1. Liste', [Tax.OTV2Liste]: 'ÖTV 2. Liste',
    [Tax.OTV3Liste]: 'ÖTV 3. Liste', [Tax.OTV4Liste]: 'ÖTV 4. Liste',
    [Tax.OTV3AListe]: 'ÖTV 3A Liste', [Tax.OTV3BListe]: 'ÖTV 3B Liste',
    [Tax.OTV3CListe]: 'ÖTV 3C Liste', [Tax.Damga]: 'Damga Vergisi',
    [Tax.Damga5035]: '5035 Sayılı Kanuna Göre Damga Vergisi',
    [Tax.OzelIletisim]: 'Özel İletişim Vergisi',
    [Tax.OzelIletisim5035]: '5035 Sayılı Kanuna Göre Özel İletişim Vergisi',
    [Tax.KDVTevkifat]: 'KDV Tevkifat', [Tax.BSMV4961]: 'Banka ve Sigorta Muameleleri Vergisi',
    [Tax.BorsaTescil]: 'Borsa Tescil Ücreti', [Tax.EnerjiFonu]: 'Enerji Fonu',
    [Tax.ElkHavagazTuketim]: 'Elektrik Havagaz Tüketim Vergisi', [Tax.TRTPayi]: 'TRT Payı',
    [Tax.ElkTuketim]: 'Elektrik Tüketim Vergisi', [Tax.TKKullanim]: 'TK Kullanım',
    [Tax.TKRuhsat]: 'TK Ruhsat', [Tax.CevreTemizlik]: 'Çevre Temizlik Vergisi',
    [Tax.GVStopaj]: 'Gelir Vergisi Stopajı', [Tax.KVStopaj]: 'Kurumlar Vergisi Stopajı',
    [Tax.MeraFonu]: 'Mera Fonu', [Tax.OTV1ListeTevkifat]: 'ÖTV 1. Liste Tevkifat',
    [Tax.BelOdHalRusum]: 'Belediyelere Ödenen Hal Rüsumu',
    [Tax.Konaklama]: 'Konaklama Vergisi', [Tax.SGKPrim]: 'SGK Prim Kesintisi',
  })[tax];
}

export function invoiceTypeReasons(type: InvoiceType): Record<number, string> {
  if (type !== InvoiceType.OzelMatrah) return {};
  return {
    801: 'Milli Piyango, Spor Toto vb. Oyunlar',
    802: 'At yarışları ve diğer müşterek bahis ve talih oyunları',
    803: 'Profesyonel Sanatçıların Yer Aldığı Gösteriler, Konserler, Profesyonel Sporcuların Katıldığı Sportif Faaliyetler, Maçlar, Yarışlar ve Yarışmalar',
    804: 'Gümrük Depolarında ve Müzayede Mahallerinde Yapılan Satışla',
    805: 'Altından Mamül veya Altın İçeren Ziynet Eşyaları İle Sikke Altınların Teslimi',
    806: 'Tütün Mamülleri',
    807: 'Muzır Neşriyat Kapsamındaki  Gazete, Dergi vb. Periyodik Yayınlar',
    808: 'Gümüşten Mamul veya Gümüş İçeren Ziynet Eşyaları ile Sikke Gümüşlerin Teslimi',
    809: 'Belediyeler taraf. yap. şehiriçi yolcu taşımacılığında kullanılan biletlerin ve kartların bayiler tarafından satışı',
    810: 'Ön Ödemeli Elektronik Haberleşme Hizmetleri',
    811: 'TŞOF Tarafından Araç Plakaları ile Sürücü Kurslarında Kullanılan Bir Kısım Evrakın Teslimi',
    812: 'KDV Uygulanmadan Alınan İkinci El Motorlu Kara Taşıtı veya Taşınmaz Teslimi',
  };
}
