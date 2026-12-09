export type MarketplaceLocale = "en" | "ar" | "ur" | "es" | "zh" | "de";

export const MARKETPLACE_LANGUAGES: {
  code: MarketplaceLocale;
  label: string;
  nativeLabel: string;
  dir: "ltr" | "rtl";
}[] = [
  { code: "en", label: "English", nativeLabel: "English", dir: "ltr" },
  { code: "ar", label: "Arabic", nativeLabel: "العربية", dir: "rtl" },
  { code: "ur", label: "Urdu", nativeLabel: "اردو", dir: "rtl" },
  { code: "es", label: "Spanish", nativeLabel: "Español", dir: "ltr" },
  { code: "zh", label: "Chinese", nativeLabel: "中文", dir: "ltr" },
  { code: "de", label: "German", nativeLabel: "Deutsch", dir: "ltr" },
];

export type MarketplaceTranslations = {
  heroTitle: string;
  heroSubtitle: string;
  tabBoard: string;
  tabDirectory: string;
  tabInquiry: string;
  tabVendor: string;
  statOpenRfqs: string;
  statProviders: string;
  statCountries: string;
  statQuotes: string;
  statActiveShipments: string;
  compareCards: string;
  compareMatrix: string;
  acceptQuote: string;
  negotiatePrice: string;
  submitCounterOffer: string;
  reviseQuote: string;
  shipmentJourney: string;
  updateMilestone: string;
  displayCurrency: string;
};

const TRANSLATIONS: Record<MarketplaceLocale, MarketplaceTranslations> = {
  en: {
    heroTitle: "Global Courier, Cargo & Freight Marketplace",
    heroSubtitle:
      "Connect exporters, importers, e-commerce brands & B2C shippers with verified courier companies, freight forwarders, airlines, shipping lines & transport operators worldwide.",
    tabBoard: "Live RFQ Board & Quotes",
    tabDirectory: "Global Provider Directory",
    tabInquiry: "+ Shipping Inquiry",
    tabVendor: "+ Provider Profile",
    statOpenRfqs: "Open RFQs",
    statProviders: "Registered Providers",
    statCountries: "Countries Covered",
    statQuotes: "Quotes Submitted",
    statActiveShipments: "Awarded Shipments",
    compareCards: "Quote Cards",
    compareMatrix: "Compare Matrix",
    acceptQuote: "Accept Quote",
    negotiatePrice: "Negotiate",
    submitCounterOffer: "Send Counter-Offer",
    reviseQuote: "Revise Quote",
    shipmentJourney: "Shipment Journey & Milestones",
    updateMilestone: "Update Milestone",
    displayCurrency: "Compare in",
  },
  ar: {
    heroTitle: "السوق العالمي للشحن السريع والبضائع واللوجستيات",
    heroSubtitle:
      "اربط المصدرين والمستوردين والتجارة الإلكترونية بشركات البريد السريع ووكلاء الشحن والخطوط الجوية والبحرية حول العالم.",
    tabBoard: "لوحة الطلبات والعروض",
    tabDirectory: "دليل مزودي الخدمة",
    tabInquiry: "+ طلب شحن جديد",
    tabVendor: "+ ملف مزود خدمة",
    statOpenRfqs: "طلبات مفتوحة",
    statProviders: "شركات مسجلة",
    statCountries: "دولة مغطاة",
    statQuotes: "عروض أسعار",
    statActiveShipments: "شحنات معتمدة",
    compareCards: "بطاقات العروض",
    compareMatrix: "مقارنة العروض",
    acceptQuote: "قبول العرض",
    negotiatePrice: "تفاوض على السعر",
    submitCounterOffer: "إرسال عرض مضاد",
    reviseQuote: "تحديث العرض",
    shipmentJourney: "رحلة الشحنة والمراحل",
    updateMilestone: "تحديث المرحلة",
    displayCurrency: "العملة",
  },
  ur: {
    heroTitle: "عالمی کوریئر، کارگو اور فریٹ مارکیٹ پلیس",
    heroSubtitle:
      "ایکسپورٹرز، امپورٹرز، ای کامرس اور صارفین کو دنیا بھر کی تصدیق شدہ کوریئر، ایئر کارگو، شپنگ اور ٹرانسپورٹ کمپنیوں سے جوڑیں۔",
    tabBoard: "لائیو آر ایف کیو بورڈ",
    tabDirectory: "عالمی کمپنی ڈائریکٹری",
    tabInquiry: "+ شپنگ انکوائری",
    tabVendor: "+ کمپنی پروفائل",
    statOpenRfqs: "کھلی انکوائریاں",
    statProviders: "رجسٹرڈ کمپنیاں",
    statCountries: "ممالک",
    statQuotes: "موصولہ کوٹیشنز",
    statActiveShipments: "ایوارڈ شدہ شپمنٹس",
    compareCards: "کوٹ کارڈز",
    compareMatrix: "موازنہ جدول",
    acceptQuote: "کوٹ قبول کریں",
    negotiatePrice: "قیمت پر بات چیت",
    submitCounterOffer: "جوابی پیشکش بھیجیں",
    reviseQuote: "کوٹ اپڈیٹ کریں",
    shipmentJourney: "شپمنٹ کا مکمل سفر",
    updateMilestone: "مرحلہ اپڈیٹ کریں",
    displayCurrency: "کرنسی",
  },
  es: {
    heroTitle: "Marketplace Global de Mensajería, Carga y Fletes",
    heroSubtitle:
      "Conecte exportadores, importadores y comercio electrónico con empresas de mensajería, transitarios, aerolíneas, navieras y operadores logísticos en todo el mundo.",
    tabBoard: "Tablero RFQ y Cotizaciones",
    tabDirectory: "Directorio Global",
    tabInquiry: "+ Nueva Solicitud",
    tabVendor: "+ Perfil de Proveedor",
    statOpenRfqs: "RFQs Abiertas",
    statProviders: "Proveedores Registrados",
    statCountries: "Países Cubiertos",
    statQuotes: "Cotizaciones",
    statActiveShipments: "Envíos Adjudicados",
    compareCards: "Tarjetas",
    compareMatrix: "Comparar Matriz",
    acceptQuote: "Aceptar Cotización",
    negotiatePrice: "Negociar",
    submitCounterOffer: "Enviar Contraoferta",
    reviseQuote: "Revisar Oferta",
    shipmentJourney: "Seguimiento del Envío",
    updateMilestone: "Actualizar Etapa",
    displayCurrency: "Moneda",
  },
  zh: {
    heroTitle: "全球快递、空运与海运物流交易平台",
    heroSubtitle:
      "连接全球进出口商、跨境电商与经过验证的快递公司、货运代理、航空公司、船公司及陆运承运商。",
    tabBoard: "实时询价与报价",
    tabDirectory: "全球物流商名录",
    tabInquiry: "+ 发布物流询价",
    tabVendor: "+ 注册物流商",
    statOpenRfqs: "开放询价",
    statProviders: "注册物流商",
    statCountries: "覆盖国家",
    statQuotes: "已提交报价",
    statActiveShipments: "已成交运单",
    compareCards: "报价卡片",
    compareMatrix: "对比矩阵",
    acceptQuote: "接受报价",
    negotiatePrice: "议价",
    submitCounterOffer: "发送还价",
    reviseQuote: "修改报价",
    shipmentJourney: "全链路物流追踪",
    updateMilestone: "更新物流节点",
    displayCurrency: "计价币种",
  },
  de: {
    heroTitle: "Globaler Kurier-, Fracht- & Logistik-Marktplatz",
    heroSubtitle:
      "Verbinden Sie Exporteure, Importeure und E-Commerce weltweit mit geprüften Kurierdiensten, Speditionen, Airlines, Reedereien und Transportunternehmen.",
    tabBoard: "Live-RFQ & Angebote",
    tabDirectory: "Anbieter-Verzeichnis",
    tabInquiry: "+ Frachtanfrage",
    tabVendor: "+ Anbieterprofil",
    statOpenRfqs: "Offene Anfragen",
    statProviders: "Registrierte Anbieter",
    statCountries: "Länder",
    statQuotes: "Angebote",
    statActiveShipments: "Vergebene Sendungen",
    compareCards: "Angebotskarten",
    compareMatrix: "Vergleichsmatrix",
    acceptQuote: "Angebot annehmen",
    negotiatePrice: "Verhandeln",
    submitCounterOffer: "Gegenangebot senden",
    reviseQuote: "Angebot anpassen",
    shipmentJourney: "Sendungsverlauf & Meilensteine",
    updateMilestone: "Status aktualisieren",
    displayCurrency: "Währung",
  },
};

export function getMarketplaceTranslations(locale: MarketplaceLocale): MarketplaceTranslations {
  return TRANSLATIONS[locale] ?? TRANSLATIONS.en;
}

export function getMarketplaceDirection(locale: MarketplaceLocale): "ltr" | "rtl" {
  return MARKETPLACE_LANGUAGES.find((l) => l.code === locale)?.dir ?? "ltr";
}
