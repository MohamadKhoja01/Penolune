// ---- Internationalization (i18n) ----
// Penolune ships in English by default and can switch to Arabic or Turkish at runtime.
// The choice is persisted; Arabic flips the document to RTL, the others stay LTR.
// `t(key, vars)` looks up a UI string; missing keys fall back to English, then the key.

const STORAGE_KEY = 'penolune.lang';
export const LANGS = [['en', 'English'], ['ar', 'العربية'], ['tr', 'Türkçe']];

let lang = localStorage.getItem(STORAGE_KEY) || 'en';
const listeners = new Set();

export function getLang() { return lang; }
export function isRTL() { return lang === 'ar'; }
export function onLang(cb) { listeners.add(cb); return () => listeners.delete(cb); }

export function applyDocLang() {
  const html = document.documentElement;
  html.lang = lang;
  html.dir = lang === 'ar' ? 'rtl' : 'ltr';

  const tagline = document.getElementById('brand-tagline');
  if (tagline) tagline.textContent = t('tagline');

  const titleMap = {
    en: 'Penolune — Whiteboard Animation Studio',
    ar: 'Penolune — استوديو رسوم الوايت بورد',
    tr: 'Penolune — Beyaz Tahta Animasyon Stüdyosu'
  };
  document.title = titleMap[lang] || titleMap.en;
}

export function setLang(l) {
  if (!LANGS.some(([v]) => v === l) || l === lang) { if (l === lang) return; return; }
  lang = l;
  try { localStorage.setItem(STORAGE_KEY, l); } catch {}
  applyDocLang();
  listeners.forEach((f) => f(l));
}

export function t(key, vars) {
  const e = D[key];
  let s = e ? (e[lang] ?? e.en) : key;
  if (vars) for (const k in vars) s = s.split(`{${k}}`).join(vars[k]);
  return s;
}

// ---- Category labels (the data layer keys categories by their Arabic string) ----
const CAT = {
  'الكل': { en: 'All', tr: 'Tümü' },
  'أساسي': { en: 'Basic', tr: 'Temel' },
  'شخصيات': { en: 'Characters', tr: 'Karakterler' },
  'طبيعة': { en: 'Nature', tr: 'Doğa' },
  'حيوانات': { en: 'Animals', tr: 'Hayvanlar' },
  'طعام': { en: 'Food', tr: 'Yemek' },
  'مواصلات': { en: 'Transport', tr: 'Ulaşım' },
  'تقنية': { en: 'Tech', tr: 'Teknoloji' },
  'أعمال': { en: 'Business', tr: 'İş' },
  'تعليم': { en: 'Education', tr: 'Eğitim' },
  'طقس': { en: 'Weather', tr: 'Hava' },
  'تواصل': { en: 'Social', tr: 'İletişim' },
  'أسهم': { en: 'Arrows', tr: 'Oklar' },
  // online browse chips
  'نساء': { en: 'Women', tr: 'Kadınlar' }, 'أطفال': { en: 'Kids', tr: 'Çocuklar' },
  'عائلة': { en: 'Family', tr: 'Aile' }, 'يمشي': { en: 'Walking', tr: 'Yürüme' },
  'يجري': { en: 'Running', tr: 'Koşma' }, 'يرقص': { en: 'Dancing', tr: 'Dans' },
  'واقف': { en: 'Standing', tr: 'Ayakta' }, 'مهن': { en: 'Jobs', tr: 'Meslekler' },
  'وجوه': { en: 'Faces', tr: 'Yüzler' }, 'إيماءات': { en: 'Gestures', tr: 'Jestler' },
  'قلوب': { en: 'Hearts', tr: 'Kalpler' }, 'قطط': { en: 'Cats', tr: 'Kediler' },
  'كلاب': { en: 'Dogs', tr: 'Köpekler' }, 'أسماك': { en: 'Fish', tr: 'Balıklar' },
  'طيور': { en: 'Birds', tr: 'Kuşlar' }, 'فواكه': { en: 'Fruits', tr: 'Meyveler' },
  'أشجار': { en: 'Trees', tr: 'Ağaçlar' }, 'زهور': { en: 'Flowers', tr: 'Çiçekler' },
  'شمس': { en: 'Sun', tr: 'Güneş' }, 'قمر': { en: 'Moon', tr: 'Ay' },
  'سيارات': { en: 'Cars', tr: 'Arabalar' }, 'طائرات': { en: 'Planes', tr: 'Uçaklar' },
  'رياضة': { en: 'Sports', tr: 'Spor' }, 'موسيقى': { en: 'Music', tr: 'Müzik' },
  'كاميرا': { en: 'Camera', tr: 'Kamera' }, 'هواتف': { en: 'Phones', tr: 'Telefonlar' },
  'ساعات': { en: 'Clocks', tr: 'Saatler' }, 'كتب': { en: 'Books', tr: 'Kitaplar' },
  'نجوم': { en: 'Stars', tr: 'Yıldızlar' }, 'تيجان': { en: 'Crowns', tr: 'Taçlar' },
  'أعلام': { en: 'Flags', tr: 'Bayraklar' }, 'واجهة': { en: 'UI', tr: 'Arayüz' },
  'أشخاص': { en: 'People', tr: 'İnsanlar' }, 'مخططات': { en: 'Charts', tr: 'Grafikler' },
  'حماية': { en: 'Security', tr: 'Güvenlik' }, 'تسوّق': { en: 'Shopping', tr: 'Alışveriş' },
  'بريد': { en: 'Mail', tr: 'Posta' }, 'إعدادات': { en: 'Settings', tr: 'Ayarlar' },
  'طبّي': { en: 'Medical', tr: 'Tıbbi' }, 'عمل': { en: 'Work', tr: 'İş' },
  'مال': { en: 'Money', tr: 'Para' }, 'ألعاب': { en: 'Games', tr: 'Oyunlar' },
  'أدوات': { en: 'Tools', tr: 'Araçlar' }, 'شبكة': { en: 'Network', tr: 'Ağ' },
  'وقت': { en: 'Time', tr: 'Zaman' }, 'بحث': { en: 'Search', tr: 'Arama' },
  'تقويم': { en: 'Calendar', tr: 'Takvim' }, 'طبيعة': { en: 'Nature', tr: 'Doğa' },
  // extra browse categories
  'مباني': { en: 'Buildings', tr: 'Binalar' }, 'كرات': { en: 'Balls', tr: 'Toplar' },
  'حفلة': { en: 'Party', tr: 'Parti' }, 'مكتب': { en: 'Office', tr: 'Ofis' },
  'أيدي': { en: 'Hands', tr: 'Eller' }, 'جواهر': { en: 'Gems', tr: 'Mücevherler' },
  'نباتات': { en: 'Plants', tr: 'Bitkiler' }, 'بحر': { en: 'Sea', tr: 'Deniz' },
  'مشروبات': { en: 'Drinks', tr: 'İçecekler' }, 'حشرات': { en: 'Insects', tr: 'Böcekler' },
  'فضاء': { en: 'Space', tr: 'Uzay' }, 'ملابس': { en: 'Clothing', tr: 'Giyim' },
  'أعمال': { en: 'Business', tr: 'İş' }, 'صحة': { en: 'Health', tr: 'Sağlık' },
  'إعلام': { en: 'Media', tr: 'Medya' }, 'مالية': { en: 'Finance', tr: 'Finans' },
  'علوم': { en: 'Science', tr: 'Bilim' }, 'ملفات': { en: 'Files', tr: 'Dosyalar' },
  'تحرير': { en: 'Edit', tr: 'Düzenle' }, 'مستخدم': { en: 'User', tr: 'Kullanıcı' },
  'أجهزة': { en: 'Devices', tr: 'Cihazlar' }, 'قفل': { en: 'Lock', tr: 'Kilit' },
  'خرائط': { en: 'Maps', tr: 'Haritalar' }, 'سهم يمين': { en: 'Arrow', tr: 'Ok' },
  'تحميل': { en: 'Download', tr: 'İndir' }, 'مشاركة': { en: 'Share', tr: 'Paylaş' },
};
export function tcat(arabicKey) {
  const c = CAT[arabicKey];
  if (!c) return arabicKey;
  return lang === 'ar' ? arabicKey : (c[lang] || c.en);
}

// ---- Asset display names ----
// Built-in/online asset ids are English (e.g. "star", "fluent-emoji-flat:man-cook"),
// so for English/Turkish we derive a tidy label from the id; Arabic keeps the curated name.
const ID_NAME = {
  xmark: 'Cross', icecream: 'Ice cream', barchart: 'Bar chart', piechart: 'Pie chart',
  suncloud: 'Partly cloudy', moon: 'Crescent', cap: 'Graduation', bulb: 'Idea',
  gear: 'Settings', 'arrow-r': 'Arrow', 'arrow-up': 'Arrow up', curve: 'Rising curve',
  wifi: 'Wi-Fi', laptop: 'Laptop', smiley: 'Smiley', like: 'Like', pin: 'Location',
};
export function assetLabel(asset) {
  if (lang === 'ar') return asset.name || prettyId(asset.id || '');
  return prettyId(asset.id || asset.name || '');
}
function prettyId(id) {
  const slug = id.includes(':') ? id.split(':')[1] : id;
  if (ID_NAME[slug]) return ID_NAME[slug];
  return slug.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

const SHAPE_MAP = {
  'مربع': { en: 'Square', tr: 'Kare', ar: 'مربع' },
  'خماسي': { en: 'Pentagon', tr: 'Pentagon', ar: 'خماسي' },
  'نجمة': { en: 'Star', tr: 'Yıldız', ar: 'نجمة' },
  'دائرة': { en: 'Circle', tr: 'Daire', ar: 'دائرة' },
  'مثلث': { en: 'Triangle', tr: 'Üçgen', ar: 'مثلث' },
  'خط': { en: 'Line', tr: 'Çizgi', ar: 'خط' },
  'سهم': { en: 'Arrow', tr: 'Ok', ar: 'سهم' },
  'مستطيل': { en: 'Rectangle', tr: 'Dikdörtgen', ar: 'مستطيل' },
  'سداسي': { en: 'Hexagon', tr: 'Altıgen', ar: 'سداسي' },
  'معين': { en: 'Diamond', tr: 'Elmas', ar: 'معين' },
  'قلب': { en: 'Heart', tr: 'Kalp', ar: 'قلب' },
  'علامة صح': { en: 'Checkmark', tr: 'Onay', ar: 'علامة صح' },
  'علامة خطأ': { en: 'Cross', tr: 'Çarpı', ar: 'علامة خطأ' },
  'شمس': { en: 'Sun', tr: 'Güneş', ar: 'شمس' },
  'سحابة': { en: 'Cloud', tr: 'Bulut', ar: 'سحابة' },
  'شجرة': { en: 'Tree', tr: 'Ağaç', ar: 'شجرة' },
  'وردة': { en: 'Flower', tr: 'Çiçek', ar: 'وردة' },
  'ورقة شجر': { en: 'Leaf', tr: 'Yaprak', ar: 'ورقة شجر' }
};

export function tname(name, assetId) {
  if (!name) return '';
  
  // If we have an assetId, we can derive the clean name directly from it
  if (assetId) {
    if (lang === 'ar') {
      return name;
    }
    const slug = assetId.includes(':') ? assetId.split(':')[1] : assetId;
    if (SHAPE_MAP[name]) {
      return lang === 'tr' ? SHAPE_MAP[name].tr : SHAPE_MAP[name].en;
    }
    if (ID_NAME[slug]) return ID_NAME[slug];
    return slug.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }

  // Fallback: check if the name is an Arabic shape name in our map
  if (SHAPE_MAP[name]) {
    return lang === 'ar' ? SHAPE_MAP[name].ar : (lang === 'tr' ? SHAPE_MAP[name].tr : SHAPE_MAP[name].en);
  }

  // Also handle English/Turkish back-translation if user switched language
  for (const key in SHAPE_MAP) {
    const item = SHAPE_MAP[key];
    if (item.en === name || item.tr === name) {
      return lang === 'ar' ? item.ar : (lang === 'tr' ? item.tr : item.en);
    }
  }

  return name;
}

// ---- The string table ----
const D = {
  // meta — text direction of the current language, usable directly as a CSS `direction` value
  // (several panels read t('dir') === 'rtl' to pick RTL-specific copy)
  dir: { en: 'ltr', ar: 'rtl', tr: 'ltr' },
  // brand / header
  tagline: { en: 'Whiteboard animation studio', ar: 'استوديو رسوم الوايت بورد', tr: 'Beyaz tahta animasyon stüdyosu' },
  language: { en: 'Language', ar: 'اللغة', tr: 'Dil' },

  // topbar
  save: { en: 'Save', ar: 'حفظ', tr: 'Kaydet' },
  undo: { en: 'Undo (⌘Z)', ar: 'تراجع (⌘Z)', tr: 'Geri al (⌘Z)' },
  redo: { en: 'Redo (⌘⇧Z)', ar: 'إعادة (⌘⇧Z)', tr: 'Yinele (⌘⇧Z)' },
  file: { en: 'File', ar: 'ملف', tr: 'Dosya' },
  newProject: { en: 'New project', ar: 'مشروع جديد', tr: 'Yeni proje' },
  importProject: { en: 'Import project', ar: 'استيراد مشروع', tr: 'Proje içe aktar' },
  exportJSON: { en: 'Export JSON file', ar: 'تصدير ملف JSON', tr: 'JSON dosyası dışa aktar' },
  exportSrt: { en: 'Export subtitles (SRT)', ar: 'تصدير الترجمة (SRT)', tr: 'Altyazı dışa aktar (SRT)' },
  srtExported: { en: 'Subtitle file exported', ar: 'تم تصدير ملف الترجمة', tr: 'Altyazı dosyası dışa aktarıldı' },
  noNarrationForSrt: { en: 'No narration to export as subtitles.', ar: 'لا يوجد تعليق صوتي لتصديره كترجمة.', tr: 'Altyazı olarak dışa aktarılacak anlatım yok.' },
  savePng: { en: 'Save current frame (PNG)', ar: 'حفظ الإطار الحالي (PNG)', tr: 'Geçerli kareyi kaydet (PNG)' },
  exportVideo: { en: 'Export video', ar: 'تصدير فيديو', tr: 'Video dışa aktar' },
  newProjectConfirm: { en: 'Start a new project? The current one will be replaced (save it first).', ar: 'بدء مشروع جديد؟ سيتم استبدال المشروع الحالي (احفظه أولاً).', tr: 'Yeni proje başlatılsın mı? Mevcut proje değiştirilecek (önce kaydedin).' },
  newProjectToast: { en: 'New project', ar: 'مشروع جديد', tr: 'Yeni proje' },
  myProjects: { en: 'My projects', ar: 'مشاريعي', tr: 'Projelerim' },
  noProjects: { en: 'No saved projects yet.', ar: 'لا توجد مشاريع محفوظة بعد.', tr: 'Henüz kayıtlı proje yok.' },
  open: { en: 'Open', ar: 'فتح', tr: 'Aç' },
  rename: { en: 'Rename', ar: 'إعادة تسمية', tr: 'Yeniden adlandır' },
  renamed: { en: 'Renamed', ar: 'تمت إعادة التسمية', tr: 'Yeniden adlandırıldı' },
  duplicated: { en: 'Project duplicated', ar: 'تم تكرار المشروع', tr: 'Proje çoğaltıldı' },
  deleted: { en: 'Project deleted', ar: 'تم حذف المشروع', tr: 'Proje silindi' },
  deleteProjectConfirm: { en: 'Delete "{name}"? This cannot be undone.', ar: 'حذف "{name}"؟ لا يمكن التراجع عن هذا.', tr: '"{name}" silinsin mi? Bu geri alınamaz.' },
  deleteAllProjects: { en: 'Delete all projects', ar: 'حذف كل المشاريع', tr: 'Tüm projeleri sil' },
  deleteAllProjectsConfirm: { en: 'Permanently delete all {n} saved projects and their backups? This cannot be undone.', ar: 'حذف كل المشاريع المحفوظة ({n}) ونسخها الاحتياطية نهائياً؟ لا يمكن التراجع عن هذا.', tr: 'Kayıtlı {n} projenin tümü ve yedekleri kalıcı olarak silinsin mi? Bu geri alınamaz.' },
  allProjectsDeleted: { en: 'All projects deleted', ar: 'تم حذف كل المشاريع', tr: 'Tüm projeler silindi' },
  projectMissing: { en: 'Project not found', ar: 'المشروع غير موجود', tr: 'Proje bulunamadı' },
  projectOpened: { en: 'Opened {name}', ar: 'تم فتح {name}', tr: '{name} açıldı' },
  backups: { en: 'Backups', ar: 'النسخ الاحتياطية', tr: 'Yedekler' },
  noBackups: { en: 'No backups yet — they’re saved every few minutes as you work.', ar: 'لا نسخ احتياطية بعد — تُحفظ تلقائياً كل بضع دقائق أثناء العمل.', tr: 'Henüz yedek yok — çalışırken birkaç dakikada bir kaydedilir.' },
  restore: { en: 'Restore', ar: 'استرجاع', tr: 'Geri yükle' },
  restored: { en: 'Backup restored', ar: 'تم استرجاع النسخة', tr: 'Yedek geri yüklendi' },
  scenesWord: { en: 'scenes', ar: 'مشهد', tr: 'sahne' },
  jsonExported: { en: 'Project file exported', ar: 'تم تصدير ملف المشروع', tr: 'Proje dosyası dışa aktarıldı' },
  projectImported: { en: 'Project imported ✓', ar: 'تم استيراد المشروع ✓', tr: 'Proje içe aktarıldı ✓' },
  invalidFile: { en: 'Invalid file', ar: 'ملف غير صالح', tr: 'Geçersiz dosya' },
  frameSaved: { en: 'Current frame saved', ar: 'تم حفظ الإطار الحالي', tr: 'Geçerli kare kaydedildi' },
  videoUnsupported: { en: 'Your browser does not support video export', ar: 'متصفحك لا يدعم تصدير الفيديو', tr: 'Tarayıcınız video dışa aktarmayı desteklemiyor' },
  recordingRealtime: { en: 'Recording in real time… keep the tab open.', ar: 'جارٍ التسجيل في الزمن الحقيقي… اترك التبويب مفتوحاً.', tr: 'Gerçek zamanlı kaydediliyor… sekmeyi açık tutun.' },
  encodingFast: { en: 'Encoding at full speed…', ar: 'جارٍ الترميز بأقصى سرعة…', tr: 'Tam hızda kodlanıyor…' },
  exportMp4: { en: 'Export MP4 (video)', ar: 'تصدير MP4 (فيديو)', tr: 'MP4 dışa aktar (video)' },
  exportSummary: { en: 'Exporting {n} scene(s) ({dur}) as WebM.', ar: 'سيتم تصدير {n} مشهد ({dur}) بصيغة WebM.', tr: '{n} sahne ({dur}) WebM olarak dışa aktarılıyor.' },
  exportVideoTitle: { en: 'Export video', ar: 'تصدير الفيديو', tr: 'Video dışa aktar' },
  exportDone: { en: 'Done! Downloading…', ar: 'اكتمل! جارٍ التنزيل…', tr: 'Tamamlandı! İndiriliyor…' },
  cancelling: { en: 'Cancelling…', ar: 'جارٍ الإلغاء…', tr: 'İptal ediliyor…' },
  exportCancelled: { en: 'Export cancelled.', ar: 'تم إلغاء التصدير.', tr: 'Dışa aktarma iptal edildi.' },
  videoExported: { en: 'Video exported', ar: 'تم تصدير الفيديو', tr: 'Video dışa aktarıldı' },
  exportFailed: { en: 'Export failed: {msg}', ar: 'فشل التصدير: {msg}', tr: 'Dışa aktarma başarısız: {msg}' },

  // app toasts
  welcome: { en: 'Welcome to Penolune', ar: 'مرحباً بك في Penolune', tr: "Penolune'ye hoş geldiniz" },
  saved: { en: 'Saved ✓', ar: 'تم الحفظ ✓', tr: 'Kaydedildi ✓' },
  copied: { en: 'Copied', ar: 'تم النسخ', tr: 'Kopyalandı' },
  pasted: { en: 'Pasted', ar: 'تم اللصق', tr: 'Yapıştırıldı' },
  legacySilentAudio: { en: 'Old voiceover — regenerate from the AI Director for professional audio.', ar: 'التعليق الصوتي قديم — أعد التوليد من المخرج الذكي للحصول على الصوت الاحترافي.', tr: 'Eski seslendirme — profesyonel ses için AI Yönetmeni’nden yeniden oluşturun.' },
  favorites: { en: 'Favorites', ar: 'المفضلة', tr: 'Favoriler' },
  recent: { en: 'Recent', ar: 'الأخيرة', tr: 'Son kullanılan' },
  favorite: { en: 'Favorite', ar: 'إضافة للمفضلة', tr: 'Favorilere ekle' },
  noFavYet: { en: 'Nothing here yet — star icons or add some to fill this.', ar: 'لا شيء هنا بعد — ضع نجمة على الرسمات أو أضف بعضها.', tr: 'Henüz bir şey yok — simgeleri yıldızlayın veya ekleyin.' },
  saveFailed: { en: 'Could not save (too large)', ar: 'تعذر الحفظ (الحجم كبير)', tr: 'Kaydedilemedi (çok büyük)' },
  added: { en: 'Added: {name}', ar: 'أُضيف: {name}', tr: 'Eklendi: {name}' },

  // library
  add: { en: 'Add', ar: 'إضافة', tr: 'Ekle' },
  textBtn: { en: 'Text', ar: 'نص', tr: 'Metin' },
  uploadImageSvg: { en: 'Upload image/SVG', ar: 'رفع صورة/SVG', tr: 'Görsel/SVG yükle' },
  srcBuiltin: { en: 'Built-in', ar: 'مدمجة', tr: 'Yerleşik' },
  srcColored: { en: 'Colored', ar: 'ملوّنة', tr: 'Renkli' },
  srcLine: { en: 'Line', ar: 'خطية', tr: 'Çizgi' },
  searchPlaceholder: { en: 'Search…', ar: 'بحث…', tr: 'Ara…' },
  noResults: { en: 'No results', ar: 'لا نتائج', tr: 'Sonuç yok' },
  charactersHint: { en: 'Realistic people in many jobs and poses — click to add (fetched in color).', ar: 'شخصيات واقعية بمهن ووضعيات متعددة — اضغط لإضافتها (تُجلب ملوّنة).', tr: 'Birçok meslek ve pozda gerçekçi kişiler — eklemek için tıklayın (renkli getirilir).' },
  loading: { en: 'Loading…', ar: 'جارٍ التحميل…', tr: 'Yükleniyor…' },
  searching: { en: 'Searching…', ar: 'جارٍ البحث…', tr: 'Aranıyor…' },
  loadFailed: { en: 'Load failed: {msg}', ar: 'تعذّر التحميل: {msg}', tr: 'Yükleme başarısız: {msg}' },
  searchResults: { en: 'Search results', ar: 'نتائج البحث', tr: 'Arama sonuçları' },
  coloredHint: { en: 'Always colored (before and after placing) — click to add.', ar: 'ملوّنة دائماً (قبل وبعد الوضع) — اضغط لإضافتها.', tr: 'Her zaman renkli (yerleştirmeden önce ve sonra) — eklemek için tıklayın.' },
  lineHint: { en: 'Always uncolored (before and after placing) — ideal for whiteboard.', ar: 'بلا ألوان دائماً (قبل وبعد الوضع) — مثالية للوايت بورد.', tr: 'Her zaman renksiz — beyaz tahta için ideal.' },
  resultsCount: { en: '{n} results — click to add', ar: '{n} نتيجة — اضغط للإضافة', tr: '{n} sonuç — eklemek için tıklayın' },
  noResultsTry: { en: 'No results, try another word', ar: 'لا نتائج، جرّب كلمة أخرى', tr: 'Sonuç yok, başka bir kelime deneyin' },
  searchFailed: { en: 'Search failed (check your connection)', ar: 'تعذّر البحث (تحقّق من الإنترنت)', tr: 'Arama başarısız (bağlantınızı kontrol edin)' },
  colorSearchPh: { en: 'Search: cat, doctor, car, heart…', ar: 'ابحث: قطة، طبيب، سيارة، قلب…', tr: 'Ara: kedi, doktor, araba, kalp…' },
  lineSearchPh: { en: 'Search: home, arrow, chart…', ar: 'ابحث: منزل، سهم، مخطط…', tr: 'Ara: ev, ok, grafik…' },
  addTextTitle: { en: 'Add text', ar: 'إضافة نص', tr: 'Metin ekle' },
  textLabel: { en: 'Text', ar: 'النص', tr: 'Metin' },
  writeHere: { en: 'Write your text here…', ar: 'اكتب النص هنا…', tr: 'Metninizi buraya yazın…' },
  addAction: { en: 'Add', ar: 'إضافة', tr: 'Ekle' },
  invalidSvg: { en: 'Invalid SVG: {msg}', ar: 'SVG غير صالح: {msg}', tr: 'Geçersiz SVG: {msg}' },
  imageLoadFailed: { en: 'Could not load the image', ar: 'تعذر تحميل الصورة', tr: 'Görsel yüklenemedi' },

  // timeline
  timeline: { en: 'Timeline', ar: 'الخط الزمني', tr: 'Zaman çizelgesi' },
  sceneLength: { en: 'Scene length: {dur}', ar: 'مدة المشهد: {dur}', tr: 'Sahne süresi: {dur}' },
  deleteScene: { en: 'Delete scene', ar: 'حذف المشهد', tr: 'Sahneyi sil' },
  deleteSceneConfirm: { en: 'Delete «{name}»?', ar: 'حذف «{name}»؟', tr: '«{name}» silinsin mi?' },
  scene: { en: 'Scene', ar: 'مشهد', tr: 'Sahne' },
  addScene: { en: '＋ Scene', ar: '＋ مشهد', tr: '＋ Sahne' },
  cantDeleteScene: { en: 'Cannot delete the only scene', ar: 'لا يمكن حذف المشهد الوحيد', tr: 'Tek sahne silinemez' },
  deleteAllScenes: { en: 'Delete all scenes', ar: 'حذف جميع المشاهد', tr: 'Tüm sahneleri sil' },
  deleteAllScenesConfirm: { en: 'Delete all scenes? This cannot be undone.', ar: 'هل تريد حذف جميع المشاهد؟ لا يمكن التراجع عن هذا الإجراء.', tr: 'Tüm sahneler silinsin mi? Bu işlem geri alınamaz.' },
  allScenesDeleted: { en: 'All scenes deleted', ar: 'تم حذف جميع المشاهد', tr: 'Tüm sahneler silindi' },
  noElements: { en: 'No elements — add from the library to start drawing', ar: 'لا توجد عناصر — أضف من المكتبة على اليمين لتبدأ الرسم', tr: 'Öğe yok — çizmeye başlamak için kütüphaneden ekleyin' },
  dragReorder: { en: 'Drag to reorder', ar: 'اسحب لإعادة الترتيب', tr: 'Yeniden sıralamak için sürükleyin' },
  trackInfo: { en: 'Starts {t} • draw {d}s • hold {p}s', ar: 'يبدأ {t} • رسم {d}ث • توقف {p}ث', tr: 'Başlar {t} • çizim {d}s • bekle {p}s' },
  moveUp: { en: 'Move up', ar: 'لأعلى', tr: 'Yukarı taşı' },
  moveDown: { en: 'Move down', ar: 'لأسفل', tr: 'Aşağı taşı' },
  delete: { en: 'Delete', ar: 'حذف', tr: 'Sil' },

  // transport
  playPause: { en: 'Play/Pause (Space)', ar: 'تشغيل/إيقاف (مسافة)', tr: 'Oynat/Duraklat (Boşluk)' },
  toStart: { en: 'To start', ar: 'للبداية', tr: 'Başa dön' },
  handToggle: { en: 'Hand', ar: 'اليد', tr: 'El' },
  playAllToggle: { en: 'Play all', ar: 'تشغيل الكل', tr: 'Hepsini oynat' },

  // properties — element
  name: { en: 'Name', ar: 'الاسم', tr: 'Ad' },
  textContent: { en: 'Text', ar: 'النص', tr: 'Metin' },
  duplicate: { en: 'Duplicate', ar: 'تكرار', tr: 'Çoğalt' },
  elementOf: { en: 'Element: {type}', ar: 'العنصر: {type}', tr: 'Öğe: {type}' },
  transform: { en: 'Transform', ar: 'التحويل', tr: 'Dönüşüm' },
  size: { en: 'Size', ar: 'الحجم', tr: 'Boyut' },
  rotation: { en: 'Rotation', ar: 'الدوران', tr: 'Döndürme' },
  flip: { en: 'Flip', ar: 'قلب', tr: 'Çevir' },
  horizontal: { en: 'Horizontal', ar: 'أفقي', tr: 'Yatay' },
  vertical: { en: 'Vertical', ar: 'عمودي', tr: 'Dikey' },
  opacity: { en: 'Opacity', ar: 'الشفافية', tr: 'Saydamlık' },
  appearance: { en: 'Appearance', ar: 'المظهر', tr: 'Görünüm' },
  colorsLabel: { en: 'Colors', ar: 'الألوان', tr: 'Renkler' },
  original: { en: 'Original', ar: 'الأصلية', tr: 'Orijinal' },
  mono: { en: 'No colors', ar: 'بلا ألوان', tr: 'Renksiz' },
  strokeWidth: { en: 'Stroke width', ar: 'سُمك الخط', tr: 'Çizgi kalınlığı' },
  monoHint: { en: 'Grayscale version with no colors (detail preserved).', ar: 'نسخة رمادية بلا ألوان (مع الحفاظ على التفاصيل).', tr: 'Renksiz gri tonlamalı sürüm (ayrıntılar korunur).' },
  originalHint: { en: "The artwork's original colors are used.", ar: 'تُستخدم ألوان الرسمة الأصلية.', tr: 'Çizimin orijinal renkleri kullanılır.' },
  colorLabel: { en: 'Color', ar: 'اللون', tr: 'Renk' },
  fontSize: { en: 'Font size', ar: 'حجم الخط', tr: 'Yazı boyutu' },
  font: { en: 'Font', ar: 'الخط', tr: 'Yazı tipi' },
  weight: { en: 'Weight', ar: 'الوزن', tr: 'Kalınlık' },
  weightNormal: { en: 'Normal', ar: 'عادي', tr: 'Normal' },
  weightBold: { en: 'Bold', ar: 'عريض', tr: 'Kalın' },
  weightHeavy: { en: 'Heavy', ar: 'ثقيل', tr: 'Ağır' },
  penWidth: { en: 'Pen width', ar: 'سُمك القلم', tr: 'Kalem kalınlığı' },
  styleLabel: { en: 'Style', ar: 'النمط', tr: 'Stil' },
  italic: { en: 'Italic', ar: 'مائل', tr: 'İtalik' },
  underline: { en: 'Underline', ar: 'تسطير', tr: 'Altı çizili' },
  letterSpacing: { en: 'Letter spacing', ar: 'تباعد الحروف', tr: 'Harf aralığı' },
  lineSpacing: { en: 'Line spacing', ar: 'تباعد الأسطر', tr: 'Satır aralığı' },

  // properties — animation
  animTiming: { en: 'Animation & timing', ar: 'الحركة والتوقيت', tr: 'Animasyon ve zamanlama' },
  animType: { en: 'Animation type', ar: 'نوع الحركة', tr: 'Animasyon türü' },
  animDraw: { en: 'Hand draw', ar: 'رسم يدوي', tr: 'Elle çizim' },
  animDrawStrokeOnly: { en: 'Outline trace only', ar: 'رسم الحدود فقط', tr: 'Sadece kenarlık çiz' },
  animDrawFillOnly: { en: 'Fill/color only', ar: 'تلوين فقط', tr: 'Sadece doldur/boya' },
  animWrite: { en: 'Hand write', ar: 'كتابة يدوية', tr: 'Elle yazma' },
  animReveal: { en: 'Hand reveal', ar: 'كشف يدوي', tr: 'Elle açma' },
  animFade: { en: 'Fade', ar: 'تلاشي', tr: 'Solma' },
  animPop: { en: 'Pop', ar: 'ظهور', tr: 'Beliriş' },
  uploadDrawMethodTitle: { en: 'Choose drawing method', ar: 'اختر طريقة الرسم', tr: 'Çizim yöntemini seçin' },
  uploadDrawMethodLabel: { en: 'How should this element be drawn/revealed?', ar: 'كيف يجب رسم أو كشف هذا العنصر؟', tr: 'Bu öğe nasıl çizilmeli veya açılmalı?' },
  uploadDrawMethodHint: { en: 'Tip: You can always change this animation style later from the properties panel.', ar: 'ملاحظة: يمكنك دائماً تغيير نمط الحركة لاحقاً من لوحة الخصائص الجانبية.', tr: 'İpucu: Bu animasyon stilini daha sonra özellikler panelinden istediğiniz zaman değiştirebilirsiniz.' },
  slower: { en: 'Slower', ar: 'أبطأ', tr: 'Daha yavaş' },
  faster: { en: 'Faster', ar: 'أسرع', tr: 'Daha hızlı' },
  drawSpeed: { en: 'Draw speed', ar: 'سرعة الرسم', tr: 'Çizim hızı' },
  speedSlow2: { en: 'Slowest', ar: 'أبطأ جداً', tr: 'En yavaş' },
  speedSlow: { en: 'Slow', ar: 'بطيء', tr: 'Yavaş' },
  speedNormal: { en: 'Normal', ar: 'عادي', tr: 'Normal' },
  speedFast: { en: 'Fast', ar: 'سريع', tr: 'Hızlı' },
  speedVerySlow: { en: 'Very slow', ar: 'بطيء جداً', tr: 'Çok yavaş' },
  speedVeryFast: { en: 'Very fast', ar: 'سريع جداً', tr: 'Çok hızlı' },
  playbackSpeed: { en: 'Playback speed', ar: 'سرعة التشغيل', tr: 'Oynatma hızı' },
  drawSpeedMultiplier: { en: 'Drawing speed multiplier', ar: 'مضاعف سرعة الرسم', tr: 'Çizim hızı çarpanı' },
  drawTime: { en: 'Draw time', ar: 'زمن الرسم', tr: 'Çizim süresi' },
  startDelay: { en: 'Start delay', ar: 'تأخير البداية', tr: 'Başlangıç gecikmesi' },
  pauseAfter: { en: 'Pause after draw', ar: 'توقف بعد الرسم', tr: 'Çizimden sonra bekle' },
  exitLabel: { en: 'Exit', ar: 'الخروج', tr: 'Çıkış' },
  stay: { en: 'Stays', ar: 'يبقى', tr: 'Kalır' },
  exitTime: { en: 'Exit time', ar: 'زمن الخروج', tr: 'Çıkış süresi' },
  sec: { en: 's', ar: 'ث', tr: 's' },

  // properties — keyframes (motion-graphics)
  keyframesSection: { en: 'Keyframes', ar: 'مفاتيح الحركة', tr: 'Anahtar kareler' },
  keyframesHint: {
    en: 'Animate any property across time. Park the playhead, set a value, then “Add key”. Unlike Motion (path) which only moves position, keyframes animate scale, rotation, opacity and position.',
    ar: 'حرّك أي خاصية عبر الزمن. أوقف المؤشّر عند اللحظة، اضبط القيمة، ثم «أضف مفتاحاً». على عكس «تحريك (مسار)» الذي يحرّك الموضع فقط، مفاتيح الحركة تحرّك الحجم والدوران والشفافية والموضع.',
    tr: 'Herhangi bir özelliği zaman içinde canlandırın. Oynatma başını park edin, bir değer ayarlayın, ardından “Anahtar ekle”. Yalnızca konumu taşıyan Hareket (yol) aksine, anahtar kareler ölçek, dönüş, saydamlık ve konumu canlandırır.',
  },
  kfScale: { en: 'Scale', ar: 'الحجم', tr: 'Ölçek' },
  kfOpacity: { en: 'Opacity', ar: 'الشفافية', tr: 'Saydamlık' },
  kfRotation: { en: 'Rotation', ar: 'الدوران', tr: 'Dönüş' },
  kfAddKey: { en: 'Add key', ar: 'أضف مفتاحاً', tr: 'Anahtar ekle' },
  kfTime: { en: 'Time', ar: 'الزمن', tr: 'Zaman' },
  kfValue: { en: 'Value', ar: 'القيمة', tr: 'Değer' },
  kfNoKeys: { en: 'No keys yet', ar: 'لا مفاتيح بعد', tr: 'Henüz anahtar yok' },

  // properties — motion
  motionSection: { en: 'Motion (path)', ar: 'تحريك (مسار)', tr: 'Hareket (yol)' },
  moveElement: { en: 'Move element', ar: 'تحريك العنصر', tr: 'Öğeyi taşı' },
  easing: { en: 'Easing', ar: 'نوع الحركة', tr: 'Yumuşatma' },
  easeSmooth: { en: 'Smooth (eases at ends)', ar: 'ناعمة (تتباطأ بالأطراف)', tr: 'Yumuşak (uçlarda yavaşlar)' },
  easeLinear: { en: 'Constant', ar: 'ثابتة', tr: 'Sabit' },

  // project studio kind + motion-graphics enter/exit
  studioKind: { en: 'Studio', ar: 'الاستوديو', tr: 'Stüdyo' },
  sceneMode: { en: 'Scene style', ar: 'نمط المشهد', tr: 'Sahne stili' },
  modeWhiteboard: { en: 'Whiteboard (hand draws)', ar: 'سبورة (اليد ترسم)', tr: 'Beyaz tahta (el çizer)' },
  modeMotion: { en: 'Motion graphics', ar: 'موشن غرافيك', tr: 'Hareketli grafik' },
  motionModeHint: { en: 'Elements appear with animations instead of being hand-drawn.', ar: 'العناصر تظهر بحركات بدل رسمها باليد.', tr: 'Öğeler elle çizilmek yerine animasyonla belirir.' },
  whiteboardModeHint: { en: 'The pen draws each element on the board.', ar: 'القلم يرسم كل عنصر على اللوح.', tr: 'Kalem her öğeyi tahtaya çizer.' },
  chooseStudioTitle: { en: 'Choose a studio', ar: 'اختر الاستوديو', tr: 'Bir stüdyo seçin' },
  chooseStudioSubtitle: { en: 'How should this project be created?', ar: 'كيف تريد إنشاء هذا المشروع؟', tr: 'Bu proje nasıl oluşturulsun?' },
  studioWhiteboardDesc: { en: 'A hand draws each element on a whiteboard.', ar: 'يد ترسم كل عنصر على السبورة.', tr: 'Bir el her öğeyi beyaz tahtaya çizer.' },
  studioAnimationDesc: { en: 'Elements appear and move with animations.', ar: 'العناصر تظهر وتتحرك بحركات.', tr: 'Öğeler animasyonlarla belirir ve hareket eder.' },
  cantSwitchLater: { en: 'This choice is fixed for the project and cannot be changed later.', ar: 'هذا الاختيار ثابت للمشروع ولا يمكن تغييره لاحقاً.', tr: 'Bu seçim proje için sabittir ve sonradan değiştirilemez.' },
  studioLabel: { en: 'Studio', ar: 'الاستوديو', tr: 'Stüdyo' },
  switchStudioBtn: { en: 'Change studio (new project)', ar: 'تغيير الاستوديو (مشروع جديد)', tr: 'Stüdyoyu değiştir (yeni proje)' },
  switchToWhiteboard: { en: 'Switch to Whiteboard (new project)', ar: 'التحويل إلى السبورة (مشروع جديد)', tr: 'Beyaz tahtaya geç (yeni proje)' },
  switchToMotion: { en: 'Switch to Motion graphics (new project)', ar: 'التحويل إلى الموشن (مشروع جديد)', tr: 'Hareketli grafiğe geç (yeni proje)' },
  switchStudioShort: { en: 'Switch mode', ar: 'تبديل النمط', tr: 'Modu değiştir' },
  switchStudioConfirm: { en: 'Switching studio starts a brand-new empty project. Your current work will be lost. Continue?', ar: 'تغيير الاستوديو يبدأ مشروعاً جديداً فارغاً، وسيُفقد عملك الحالي. هل تريد المتابعة؟', tr: 'Stüdyoyu değiştirmek yepyeni boş bir proje başlatır. Mevcut çalışmanız kaybolur. Devam edilsin mi?' },
  enterLabel: { en: 'Enter', ar: 'الدخول', tr: 'Giriş' },
  enterTime: { en: 'Enter time', ar: 'زمن الدخول', tr: 'Giriş süresi' },
  animNone: { en: 'None', ar: 'بلا', tr: 'Yok' },
  animSlideLeft: { en: 'Slide ←', ar: 'انزلاق ←', tr: 'Kaydır ←' },
  animSlideRight: { en: 'Slide →', ar: 'انزلاق →', tr: 'Kaydır →' },
  animSlideUp: { en: 'Slide ↑', ar: 'انزلاق ↑', tr: 'Kaydır ↑' },
  animSlideDown: { en: 'Slide ↓', ar: 'انزلاق ↓', tr: 'Kaydır ↓' },
  animZoom: { en: 'Zoom', ar: 'تكبير', tr: 'Yakınlaş' },
  easeOut: { en: 'Ease out', ar: 'تباطؤ ناعم', tr: 'Yavaşlayarak' },
  easeSmooth2: { en: 'Smooth', ar: 'ناعمة', tr: 'Yumuşak' },
  easeInOut: { en: 'Ease in-out', ar: 'تسارع وتباطؤ', tr: 'Hızlan-yavaşla' },
  easeBack: { en: 'Overshoot', ar: 'تجاوز وارتداد', tr: 'Aşım' },
  easeBounce: { en: 'Bounce', ar: 'نطّ', tr: 'Zıplama' },
  easeSpring: { en: 'Spring', ar: 'زنبرك', tr: 'Yay' },

  // scene transitions
  sceneTransition: { en: 'Transition in', ar: 'انتقال الدخول', tr: 'Giriş geçişi' },
  sceneTransitionHint: {
    en: 'How this scene enters from the previous one. Plays over the scene’s opening seconds; the first scene has none.',
    ar: 'كيف يدخل هذا المشهد من المشهد السابق. يُعرض خلال ثواني بداية المشهد؛ المشهد الأول بلا انتقال.',
    tr: 'Bu sahnenin bir öncekinden nasıl girdiği. Sahnenin açılış saniyelerinde oynatılır; ilk sahnede yoktur.',
  },
  transitionNone: { en: 'Cut (none)', ar: 'قطع (بلا)', tr: 'Kes (yok)' },
  transitionFade: { en: 'Fade', ar: 'تلاشٍ', tr: 'Solma' },
  transitionSlide: { en: 'Slide', ar: 'انزلاق', tr: 'Kaydırma' },
  transitionWipe: { en: 'Wipe', ar: 'مسح', tr: 'Silme' },
  transitionDuration: { en: 'Transition time', ar: 'زمن الانتقال', tr: 'Geçiş süresi' },
  motionTimesHint: { en: 'Times are in seconds from the scene start. This element finishes drawing at {a}s; all shapes finish at {b}s.', ar: 'الأوقات بالثواني من بداية المشهد. هذا العنصر يكتمل رسمه عند {a} ث، وكل الأشكال تكتمل عند {b} ث.', tr: 'Süreler sahne başından itibaren saniyedir. Bu öğenin çizimi {a}s, tüm şekiller {b}s’de biter.' },
  drawnUntil: { en: '• «{name}» is drawn until {t}s', ar: '• «{name}» يُرسم حتى {t} ث', tr: '• «{name}» {t}s’ye kadar çizilir' },
  startAfterAll: { en: 'Start motion after all shapes are drawn ({t}s)', ar: 'ابدأ التحريك بعد رسم كل الأشكال ({t} ث)', tr: 'Tüm şekiller çizildikten sonra başlat ({t}s)' },
  destination: { en: 'Destination {i}', ar: 'الوجهة {i}', tr: 'Hedef {i}' },
  startsAtSec: { en: 'Starts at (s)', ar: 'يبدأ عند (ث)', tr: 'Başlar (s)' },
  endsAtSec: { en: 'Ends at (s)', ar: 'ينتهي عند (ث)', tr: 'Biter (s)' },
  startLegFromPlayhead: { en: 'Start this leg from the playhead ({t}s)', ar: 'ابدأ هذه الوجهة من موضع المؤشّر ({t} ث)', tr: 'Bu adımı oynatma konumundan başlat ({t}s)' },
  deleteDestination: { en: 'Delete destination', ar: 'حذف الوجهة', tr: 'Hedefi sil' },
  addDestination: { en: '+ Add destination', ar: '+ إضافة وجهة', tr: '+ Hedef ekle' },
  motionHint: { en: 'To start exactly when you want: move the playhead to that second, then press “Start from the playhead”. Or type the start/end seconds. Motion does not delay the other elements. Drag the dots on the board to set positions.', ar: 'لتبدأ الحركة في اللحظة التي تريدها بالضبط: مرّر شريط التشغيل إلى تلك الثانية ثم اضغط «ابدأ من موضع المؤشّر». أو اكتب «يبدأ عند» و«ينتهي عند» يدوياً بالثواني. الحركة لا تؤخّر رسم بقية العناصر. اسحب النقاط على اللوح لتحديد المكان.', tr: 'Tam istediğiniz anda başlatmak için: oynatma çubuğunu o saniyeye getirin ve “Oynatma konumundan başlat”a basın. Veya başlangıç/bitiş saniyelerini yazın. Hareket diğer öğeleri geciktirmez. Konumları ayarlamak için noktaları tahtada sürükleyin.' },

  // properties — animated flip
  spinSection: { en: 'Animated flip', ar: 'قلب متحرك', tr: 'Animasyonlu çevirme' },
  flipOnShape: { en: 'Flip on the shape', ar: 'قلب فوق الشكل', tr: 'Şekil üzerinde çevir' },
  flipStyle: { en: 'Flip style', ar: 'نمط القلب', tr: 'Çevirme stili' },
  styleOscillate: { en: 'Back & forth (Oscillate)', ar: 'ذهاب وإياب (تموج)', tr: 'Geri ve ileri (Dalgalanma)' },
  styleStatic: { en: 'Static flip (during range)', ar: 'قلب ثابت (خلال الفترة)', tr: 'Statik çevirme (zaman aralığında)' },
  keepFlipped: { en: 'Keep flipped after end time', ar: 'البقاء مقلوباً بعد انتهاء الوقت', tr: 'Süre bittikten sonra ters kalsın' },
  direction: { en: 'Direction', ar: 'الاتجاه', tr: 'Yön' },
  leftRight: { en: 'Left/Right', ar: 'يمين/يسار', tr: 'Sağ/Sol' },
  upDown: { en: 'Up/Down', ar: 'أعلى/أسفل', tr: 'Yukarı/Aşağı' },
  flipCount: { en: 'Flip count', ar: 'عدد القلبات', tr: 'Çevirme sayısı' },
  startFromPlayhead: { en: 'Start from the playhead ({t}s)', ar: 'ابدأ من موضع المؤشّر ({t} ث)', tr: 'Oynatma konumundan başlat ({t}s)' },
  spinHint: { en: 'The flip happens in place. Choose "Back & forth" for rotation animation, or "Static flip" to mirror the shape only during this time range. Check "Keep flipped" to prevent it from returning to normal afterward.', ar: 'القلب يحدث في مكان الشكل نفسه. اختر «ذهاب وإياب» لعمل حركة دوران، أو «قلب ثابت» لعكس اتجاه الشكل خلال الفترة الزمنية فقط. فعّل «البقاء مقلوباً» لمنعه من العودة لحالته الأصلية بعد انتهاء الوقت.', tr: 'Çevirme yerinde olur. Döndürme animasyonu için "Geri ve ileri"yi, şekli yalnızca bu zaman aralığında aynalamak için "Statik çevirme"yi seçin. Sonrasında normale dönmesini önlemek için "Ters kalsın"ı işaretleyin.' },

  // properties — scene/project
  noSelection: { en: 'No element selected. Scene and project settings below.', ar: 'لم تختر عنصراً. إعدادات المشهد والمشروع بالأسفل.', tr: 'Öğe seçilmedi. Sahne ve proje ayarları aşağıda.' },
  sceneSection: { en: 'Scene', ar: 'المشهد', tr: 'Sahne' },
  sceneName: { en: 'Scene name', ar: 'اسم المشهد', tr: 'Sahne adı' },
  sceneBg: { en: 'Scene background', ar: 'خلفية المشهد', tr: 'Sahne arka planı' },
  sceneBgType: { en: 'Background style', ar: 'نمط الخلفية', tr: 'Arka plan stili' },
  sceneBgColor: { en: 'Background color', ar: 'لون الخلفية', tr: 'Arka plan rengi' },
  bgSolid: { en: 'Solid color', ar: 'لون موحّد', tr: 'Düz renk' },
  bgGrid: { en: 'Grid notebook', ar: 'ورق مربّعات (دفتر)', tr: 'Kareli kağıt' },
  bgDots: { en: 'Dotted paper', ar: 'ورق منقّط', tr: 'Noktalı kağıt' },
  bgLined: { en: 'Lined notebook', ar: 'ورق مسطّر (دفتر)', tr: 'Çizgili defter' },
  bgPatternSize: { en: 'Grid/Pattern spacing', ar: 'تباعد المربعات/النقاط', tr: 'Izgara/Desen aralığı' },
  bgPatternOpacity: { en: 'Line/pattern opacity', ar: 'درجة وضوح/غمق الخطوط', tr: 'Çizgi/desen belirginliği' },
  bgImage: { en: 'Background Image', ar: 'صورة خلفية', tr: 'Arka Plan Resmi' },
  sceneBgImage: { en: 'Background image', ar: 'صورة الخلفية', tr: 'Arka plan resmi' },
  uploadBgImage: { en: 'Choose image file', ar: 'اختر صورة من جهازك', tr: 'Resim dosyası seç' },
  customImageSet: { en: 'Custom background image loaded', ar: 'تم تحميل الصورة بنجاح ✓', tr: 'Özel resim yüklendi ✓' },
  bgImageAdded: { en: 'Background image set!', ar: 'تم تعيين صورة الخلفية بنجاح!', tr: 'Arka plan resmi ayarlandı!' },
  bgPreset: { en: 'Preset backgrounds', ar: 'خلفيات جاهزة', tr: 'Hazır arka planlar' },
  bgPresetLabel: { en: 'Select background preset', ar: 'اختر خلفية جاهزة', tr: 'Hazır arka plan seç' },
  projectSection: { en: 'Project', ar: 'المشروع', tr: 'Proje' },
  projectName: { en: 'Project name', ar: 'اسم المشروع', tr: 'Proje adı' },
  dimensions: { en: 'Dimensions', ar: 'الأبعاد', tr: 'Boyutlar' },
  dimFullHd: { en: '16:9 — 1920×1080 (Full HD, recommended)', ar: '16:9 — 1920×1080 (Full HD، مُستحسن)', tr: '16:9 — 1920×1080 (Full HD, önerilen)' },
  dimHd: { en: '16:9 — 1280×720 (HD)', ar: '16:9 — 1280×720 (HD)', tr: '16:9 — 1280×720 (HD)' },
  dimLight: { en: '16:9 — 960×540 (light)', ar: '16:9 — 960×540 (خفيف)', tr: '16:9 — 960×540 (hafif)' },
  dimSquare: { en: '1:1 — square (1080)', ar: '1:1 — مربع (1080)', tr: '1:1 — kare (1080)' },
  dimVertical: { en: '9:16 — vertical (Full HD)', ar: '9:16 — عمودي (Full HD)', tr: '9:16 — dikey (Full HD)' },
  fps: { en: 'Frame rate', ar: 'معدل الإطارات', tr: 'Kare hızı' },

  // properties — hand
  handSection: { en: 'Drawing hand', ar: 'يد الرسم', tr: 'Çizen el' },
  realisticHands: { en: 'Realistic drawing hands (writing on the board):', ar: 'أيادي رسم واقعية (تكتب على اللوح):', tr: 'Gerçekçi çizen eller (tahtaya yazar):' },
  calibratePen: { en: 'Calibrate pen tip', ar: 'اضبط رأس القلم', tr: 'Kalem ucunu ayarla' },
  searchHand: { en: 'Search for a hand', ar: 'بحث عن يد', tr: 'El ara' },
  uploadHand: { en: 'Upload your own realistic hand image', ar: 'رفع صورة يد واقعية خاصّة بك', tr: 'Kendi gerçekçi el görselinizi yükleyin' },
  handRotation: { en: 'Hand rotation (orientation)', ar: 'دوران اليد (الاتجاه)', tr: 'El döndürme (yön)' },
  handSize: { en: 'Hand size', ar: 'حجم اليد', tr: 'El boyutu' },
  handFromInternet: { en: 'Hand from the internet', ar: 'يد من الإنترنت', tr: "İnternetten el" },
  handPickerIntro: { en: 'Pick a hand from thousands of line icons and choose its color.', ar: 'اختر يداً من آلاف الأيقونات الخطية وحدّد لونها.', tr: 'Binlerce çizgi simgesinden bir el seçin ve rengini belirleyin.' },
  handSearchPh: { en: 'Search: hand, fist, finger, write…', ar: 'ابحث: hand, fist, finger, write…', tr: 'Ara: hand, fist, finger, write…' },
  handChosen: { en: 'Hand chosen — calibrate the pen tip if needed', ar: 'تم اختيار اليد — اضبط رأس القلم إن لزم', tr: 'El seçildi — gerekirse kalem ucunu ayarlayın' },
  close: { en: 'Close', ar: 'إغلاق', tr: 'Kapat' },
  calibrateTitle: { en: 'Calibrate drawing hand', ar: 'معايرة يد الرسم', tr: 'Çizen eli ayarla' },
  calibrateIntro: { en: 'Click the pen tip in the image (where it touches the surface) to align it with the drawing point.', ar: 'انقر على رأس القلم في الصورة (حيث يلمس السطح) لمحاذاته مع نقطة الرسم.', tr: 'Çizim noktasıyla hizalamak için görüntüdeki kalem ucuna (yüzeye değdiği yere) tıklayın.' },
  saveHand: { en: 'Save hand', ar: 'حفظ اليد', tr: 'Eli kaydet' },
  handCalibrated: { en: 'Custom hand set ✓', ar: 'تم ضبط اليد المخصّصة ✓', tr: 'Özel el ayarlandı ✓' },

  // properties — audio
  audioSection: { en: 'Audio', ar: 'الصوت', tr: 'Ses' },
  audioFile: { en: 'Audio file', ar: 'الملف الصوتي', tr: 'Ses dosyası' },
  volume: { en: 'Volume', ar: 'مستوى الصوت', tr: 'Ses düzeyi' },
  removeAudio: { en: 'Remove audio', ar: 'إزالة الصوت', tr: 'Sesi kaldır' },
  uploadAudio: { en: 'Upload music / voiceover', ar: 'رفع موسيقى / تعليق صوتي', tr: 'Müzik / seslendirme yükle' },
  audioAdded: { en: 'Audio added', ar: 'أُضيف الصوت', tr: 'Ses eklendi' },

  // AI Director translations
  aiDirector: { en: 'AI Director', ar: 'المُخرِج الذكي (AI)', tr: 'Yapay Zeka Yönetmeni' },
  customEndpoint: { en: 'Custom Endpoint', ar: 'عنوان API مخصص', tr: 'Özel API Adresi' },
  provider: { en: 'AI Provider', ar: 'مزود الذكاء الاصطناعي', tr: 'Yapay Zeka Sağlayıcısı' },
  apiKey: { en: 'API Key', ar: 'مفتاح الـ API', tr: 'API Anahtarı' },
  endpointUrl: { en: 'Endpoint URL', ar: 'رابط عنوان الـ API', tr: 'API Adresi URL' },
  modelName: { en: 'Model Name', ar: 'اسم النموذج', tr: 'Model Adı' },
  modelGemini35Flash: { en: 'Gemini 3.5 Flash (Recommended / Fast)', ar: 'Gemini 3.5 Flash (سريع / موصى به)', tr: 'Gemini 3.5 Flash (Önerilen / Hızlı)' },
  modelGemini35Pro: { en: 'Gemini 3.5 Pro (High intelligence)', ar: 'Gemini 3.5 Pro (ذكاء عالي)', tr: 'Gemini 3.5 Pro (Yüksek Zeka)' },
  modelGemini25Flash: { en: 'Gemini 2.5 Flash (Legacy)', ar: 'Gemini 2.5 Flash (قديم)', tr: 'Gemini 2.5 Flash (Eski)' },
  modelGemini25Pro: { en: 'Gemini 2.5 Pro (Legacy)', ar: 'Gemini 2.5 Pro (قديم)', tr: 'Gemini 2.5 Pro (Eski)' },
  modelGemini15Flash: { en: 'Gemini 1.5 Flash (Legacy)', ar: 'Gemini 1.5 Flash (قديم)', tr: 'Gemini 1.5 Flash (Eski)' },
  modelGemini15Pro: { en: 'Gemini 1.5 Pro (Legacy)', ar: 'Gemini 1.5 Pro (قديم)', tr: 'Gemini 1.5 Pro (Eski)' },
  modelOpenAi56Sol: { en: 'GPT-5.6 Sol (Recommended / Fast)', ar: 'GPT-5.6 Sol (سريع / موصى به)', tr: 'GPT-5.6 Sol (Önerilen / Hızlı)' },
  modelOpenAiMini: { en: 'GPT-4o Mini (Legacy)', ar: 'GPT-4o Mini (قديم)', tr: 'GPT-4o Mini (Eski)' },
  modelOpenAiPro: { en: 'GPT-4o (Legacy)', ar: 'GPT-4o (قديم)', tr: 'GPT-4o (Eski)' },
  modelOpenAiO3Mini: { en: 'o3-mini (Advanced Reasoning)', ar: 'o3-mini (استدلال متقدم)', tr: 'o3-mini (Gelişmiş Akıl Yürütme)' },
  modelClaudeFable5: { en: 'Claude Fable 5 (Recommended)', ar: 'Claude Fable 5 (موصى به)', tr: 'Claude Fable 5 (Önerilen)' },
  modelClaudeOpus48: { en: 'Claude Opus 4.8 (High intelligence)', ar: 'Claude Opus 4.8 (ذكاء عالي)', tr: 'Claude Opus 4.8 (Yüksek Zeka)' },
  modelClaudeSonnet5: { en: 'Claude Sonnet 5 (Balanced)', ar: 'Claude Sonnet 5 (متوازن)', tr: 'Claude Sonnet 5 (Dengeli)' },
  modelClaudeHaiku45: { en: 'Claude Haiku 4.5 (Fast)', ar: 'Claude Haiku 4.5 (سريع)', tr: 'Claude Haiku 4.5 (Hızlı)' },
  modelDeepSeekV3: { en: 'DeepSeek V3 (Chat)', ar: 'DeepSeek V3 (دردشة)', tr: 'DeepSeek V3 (Sohbet)' },
  modelDeepSeekR1: { en: 'DeepSeek R1 (Reasoner)', ar: 'DeepSeek R1 (استدلال متقدم)', tr: 'DeepSeek R1 (Akıl Yürütme)' },
  voiceover: { en: 'Generate Voiceover Narration', ar: 'توليد تعليق صوتي للمشهد', tr: 'Seslendirme Anlatımı Oluştur' },
  narratorVoice: { en: 'Narrator voice (free)', ar: 'صوت الراوي (مجاني)', tr: 'Anlatıcı sesi (ücretsiz)' },
  voiceRandom: { en: 'Automatic — a random voice for the language', ar: 'تلقائي — صوت عشوائي مناسب للغة', tr: 'Otomatik — dile uygun rastgele ses' },
  smartSearch: { en: 'Search the internet & summarize books/articles', ar: 'البحث بالإنترنت وتلخيص المصادر والمقالات', tr: 'İnternette ara ve kitapları/makaleleri özetle' },
  targetVideoLength: { en: 'Target Video Length:', ar: 'طول الفيديو المستهدف:', tr: 'Hedef Video Süresi:' },
  durationShorts: { en: 'Very Short Video (Shorts/Reels - few seconds, 1 scene)', ar: 'فيديو قصير جداً (ريلز/شورتس - ثوانٍ معدودة، مشهد واحد)', tr: 'Çok Kısa Video (Shorts/Reels - birkaç saniye, 1 sahne)' },
  durationSimple: { en: 'Simple Video (up to 2 mins max, 3-4 scenes)', ar: 'فيديو بسيط (دقيقتين كحد أقصى، ٣ - ٤ مشاهد)', tr: 'Basit Video (en fazla 2 dk, 3-4 sahne)' },
  durationStandard: { en: 'Standard Video (3 to 5 mins, 8-12 scenes)', ar: 'فيديو متوسط (٣ إلى ٥ دقائق، ٨ - ١٢ مشهدًا)', tr: 'Standart Video (3 ila 5 dk, 8-12 sahne)' },
  durationYoutube: { en: 'YouTube Long Video (8 to 15 mins, 16-24 scenes)', ar: 'فيديو يوتيوب طويل (٨ إلى ١٥ دقيقة، ١٦ - ٢٤ مشهدًا)', tr: 'YouTube Uzun Video (8 ila 15 dk, 16-24 sahne)' },
  promptLabel: { en: 'Describe your video concept', ar: 'صف فكرة الفيديو الخاص بك بالتفصيل', tr: 'Video konseptinizi detaylıca tanımlayın' },
  apiKeyRequired: { en: 'Please enter an API Key first.', ar: 'الرجاء إدخال مفتاح الـ API أولاً.', tr: 'Lütfen önce API anahtarını girin.' },
  promptRequired: { en: 'Please enter a description first.', ar: 'الرجاء إدخال وصف الفيديو أولاً.', tr: 'Lütfen önce video açıklamasını girin.' },
  generateScript: { en: 'Generate Script', ar: 'توليد السيناريو', tr: 'Senaryo Oluştur' },
  videoTitle: { en: 'Video Title', ar: 'عنوان الفيديو', tr: 'Video Başlığı' },
  layoutLabel: { en: 'Layout', ar: 'التخطيط', tr: 'Tasarım' },
  layoutSplit: { en: 'Split Column', ar: 'عمود منقسم', tr: 'İkiye Bölünmüş' },
  layoutComparison: { en: 'Comparison columns', ar: 'أعمدة مقارنة', tr: 'Karşılaştırma Sütunları' },
  layoutSteps: { en: 'Horizontal steps', ar: 'خطوات أفقية متتابعة', tr: 'Yatay Adımlar/Akış' },
  layoutCentral: { en: 'Central focal point', ar: 'فكرة مركزية بالوسط', tr: 'Merkezi Odak Noktası' },
  visualsList: { en: 'Whiteboard Elements', ar: 'عناصر الرسم والكتابة', tr: 'Yazı ve Çizim Öğeleri' },
  labelPlaceholder: { en: 'Label...', ar: 'تسمية...', tr: 'Etiket...' },
  kindTitle: { en: 'Heading', ar: 'عنوان رئيسي', tr: 'Başlık' },
  kindIcon: { en: 'Icon / Graphic', ar: 'أيقونة / رسمة', tr: 'Simge / Grafik' },
  kindBullet: { en: 'Bullet point', ar: 'نقطة فرعية', tr: 'Madde İşareti' },
  kindText: { en: 'Paragraph', ar: 'فقرة نصية', tr: 'Açıklama Metni' },
  addElement: { en: 'Add Element', ar: 'إضافة عنصر', tr: 'Öğe Ekle' },
  addScene: { en: 'Add New Scene', ar: 'إضافة مشهد جديد', tr: 'Yeni Sahne Ekle' },
  buildVideo: { en: 'Build Video Project', ar: 'بدء بناء المشروع', tr: 'Video Projesini İnşa Et' },
  projectGeneratedSuccess: { en: 'Video project generated successfully!', ar: 'تم بناء وتوليد فيديو المشروع بنجاح!', tr: 'Video projesi başarıyla oluşturuldu!' },
  someScenesSilent: { en: 'Video built, but {n} scene(s) have no voiceover — start the TTS server or add an OpenAI key, then rebuild.', ar: 'تم بناء الفيديو، لكن {n} مشهد بلا تعليق صوتي — شغّل خادم TTS أو أضف مفتاح OpenAI ثم أعد البناء.', tr: 'Video oluşturuldu, ancak {n} sahnede seslendirme yok — TTS sunucusunu başlatın veya bir OpenAI anahtarı ekleyip yeniden oluşturun.' },
  aiGenerateFailed: { en: 'Script generation failed: {msg}', ar: 'فشل توليد السكربت: {msg}', tr: 'Senaryo oluşturma başarısız: {msg}' },
  aiBuildFailed: { en: 'Video build failed: {msg}', ar: 'فشل بناء الفيديو: {msg}', tr: 'Video oluşturma başarısız: {msg}' },
  regenerateScene: { en: 'Regenerate this scene', ar: 'إعادة توليد هذا المشهد', tr: 'Bu sahneyi yeniden oluştur' },
  sceneRegenerated: { en: 'Scene {n} regenerated', ar: 'تمت إعادة توليد المشهد {n}', tr: '{n}. sahne yeniden oluşturuldu' },
  sceneRegenFailed: { en: 'Scene regeneration failed: {msg}', ar: 'فشلت إعادة توليد المشهد: {msg}', tr: 'Sahne yeniden oluşturma başarısız: {msg}' },
  back: { en: 'Back', ar: 'رجوع', tr: 'Geri' },
  narrationLabel: { en: 'Voice Narration Speech', ar: 'نص التعليق الصوتي', tr: 'Sesli Anlatım Metni' },
  customModelLabel: { en: 'Custom Model Name:', ar: 'اسم النموذج المخصص:', tr: 'Özel Model Adı:' },
  otherModelOption: { en: 'Other / Custom model name...', ar: 'أخرى / كتابة اسم نموذج مخصص...', tr: 'Diğer / Özel model adı...' },
  connectingAi: { en: 'Connecting to AI to generate script...', ar: 'جاري الاتصال بالذكاء الاصطناعي لتوليد السيناريو...', tr: 'Senaryo oluşturmak için yapay zekaya bağlanılıyor...' },
  buildingProject: { en: 'Building and organizing project...', ar: 'جاري بناء وتهيئة المشروع...', tr: 'Proje oluşturuluyor ve düzenleniyor...' },
  processingScene: { en: 'Processing scene {n}...', ar: 'جاري معالجة المشهد {n}...', tr: '{n}. sahne işleniyor...' },
  generatingVoiceover: { en: 'Generating voiceover for scene {n}...', ar: 'جاري توليد التعليق الصوتي للمشهد {n}...', tr: '{n}. sahne için seslendirme oluşturuluyor...' },
  sceneBuilt: { en: 'Scene {n} built', ar: 'اكتمل بناء المشهد {n}', tr: '{n}. sahne oluşturuldu' },
  newSceneTitle: { en: 'New Scene Title', ar: 'عنوان مشهد جديد', tr: 'Yeni Sahne Başlığı' },
  sceneLabel: { en: 'Scene {n}', ar: 'المشهد {n}', tr: '{n}. Sahne' },
  newItem: { en: 'New Item', ar: 'عنصر جديد', tr: 'Yeni Öğe' },
  narrationAudioName: { en: 'Scene {n} Narration', ar: 'تعليق المشهد {n}', tr: '{n}. Sahne Seslendirmesi' },
  newAiProject: { en: 'New AI Project', ar: 'مشروع ذكي جديد', tr: 'Yeni AI Projesi' },

  // components — modal defaults
  ok: { en: 'OK', ar: 'موافق', tr: 'Tamam' },
  cancel: { en: 'Cancel', ar: 'إلغاء', tr: 'İptal' },
  confirmTitle: { en: 'Confirm', ar: 'تأكيد', tr: 'Onayla' },
  yes: { en: 'Yes', ar: 'نعم', tr: 'Evet' },

  // engine defaults
  defaultProject: { en: 'New project', ar: 'مشروع جديد', tr: 'Yeni proje' },
  defaultElement: { en: 'Element', ar: 'عنصر', tr: 'Öğe' },
  defaultText: { en: 'Text', ar: 'نص', tr: 'Metin' },
  defaultImage: { en: 'Image', ar: 'صورة', tr: 'Görsel' },

  // custom additions
  copySuffix: { en: ' (copy)', ar: ' (نسخة)', tr: ' (kopya)' },
  elementsCount: { en: '{n} elements', ar: '{n} عنصر', tr: '{n} öğe' },
  scenesCount: { en: '{n} scenes', ar: '{n} مشهد', tr: '{n} sahne' },
  totalDuration: { en: '{dur} total', ar: '{dur} إجمالي', tr: '{dur} toplam' },
  audioDefaultName: { en: 'Audio', ar: 'صوت', tr: 'Ses' },
  resize: { en: 'Resize', ar: 'تغيير الحجم', tr: 'Yeniden boyutlandır' },
  rotate: { en: 'Rotate', ar: 'تدوير', tr: 'Döndür' },
  flipHorizontal: { en: 'Flip horizontal', ar: 'قلب أفقي', tr: 'Yatay çevir' },
  flipVertical: { en: 'Flip vertical', ar: 'قلب عمودي', tr: 'Dikey çevir' },
  motionPath: { en: 'Motion path', ar: 'تحريك مسار', tr: 'Hareket yolu' },
  destinationDrag: { en: 'Destination {i} — drag to position', ar: 'الوجهة {i} — اسحب لتحديد المكان', tr: 'Hedef {i} — konumu ayarlamak için sürükleyin' },

  tooltipFlipH: {
    en: 'Flip shape horizontally (mirror left/right)',
    ar: 'عكس الشكل أفقياً (مرآة يميناً ويساراً)',
    tr: 'Şekli yatay olarak çevir (sol/sağ ayna görüntüsü)'
  },
  tooltipFlipV: {
    en: 'Flip shape vertically (mirror up/down)',
    ar: 'عكس الشكل عمودياً (مرآة أعلى وأسفل)',
    tr: 'Şekli dikey olarak çevir (yukarı/aşağı ayna görüntüsü)'
  },
  tooltipFlipOnShape: {
    en: 'Enable/disable animated flip rotation over time',
    ar: 'تفعيل/تعطيل الدوران والقلب المتحرك أثناء العرض',
    tr: 'Zaman içinde animasyonlu çevirme döndürmesini etkinleştir/devre dışı bırak'
  },
  tooltipMotionPath: {
    en: 'Enable/disable custom drawing motion path waypoints',
    ar: 'تفعيل/تعطيل مسار الحركة المخصص ونقاط التوجيه للرسم',
    tr: 'Özel çizim hareket yolu bağlantı noktalarını etkinleştir/devre dışı bırak'
  },
  tooltipZoomToggle: {
    en: 'Toggle camera zoom-on-draw for this element',
    ar: 'تفعيل/تعطيل زوم الكاميرا أثناء رسم هذا العنصر',
    tr: 'Bu öğe için çizim esnasında kamera yakınlaştırmasını aç/kapat'
  },
  tooltipSpeedMultiplier: {
    en: 'Cycle element drawing speed (0.5x, 0.75x, 1x, 1.5x, 2x)',
    ar: 'تعديل سرعة رسم العنصر (0.5x, 0.75x, 1x, 1.5x, 2x)',
    tr: 'Öğe çizim hızını değiştir (0.5x, 0.75x, 1x, 1.5x, 2x)'
  },

  rect: { en: 'Rectangle', ar: 'مستطيل', tr: 'Dikdörtgen' },
  circle: { en: 'Circle', ar: 'دائرة', tr: 'Daire' },
  triangle: { en: 'Triangle', ar: 'مثلث', tr: 'Üçgen' },
  star: { en: 'Star', ar: 'نجمة', tr: 'Yıldız' },
  heart: { en: 'Heart', ar: 'قلب', tr: 'Kalp' },
  line: { en: 'Line', ar: 'خط', tr: 'Çizgi' },
  arrow: { en: 'Arrow', ar: 'سهم', tr: 'Ok' },

  autoZoomOnDraw: { en: 'Auto Zoom on Draw', ar: 'زوم تلقائي عند الرسم', tr: 'Çizerken Otomatik Yakınlaştır' },
  zoomOnDraw: { en: 'Zoom on Draw', ar: 'زوم عند الرسم', tr: 'Çizerken Yakınlaştır' },
  projDefault: { en: 'Project Default', ar: 'افتراضي المشروع', tr: 'Proje Varsayılanı' },
  zoomAlways: { en: 'Always Zoom', ar: 'زوم دائماً', tr: 'Her Zaman Yakınlaştır' },
  zoomNever: { en: 'Never Zoom', ar: 'بدون زوم مطلقاً', tr: 'Hiçbir Zaman Yakınlaştırma' },
  enabled: { en: 'Enabled', ar: 'مفعّل', tr: 'Etkin' },
  disabled: { en: 'Disabled', ar: 'معطّل', tr: 'Devre dışı' },

  // ---- UI reorganization (top bar / panels / help) ----
  // Phase 1 — consolidated top-bar menu
  menuMain: { en: 'Menu', ar: 'القائمة', tr: 'Menü' },

  // Phase 2 — right panel tabs + section descriptions
  tabElement: { en: 'Element', ar: 'العنصر', tr: 'Öğe' },
  tabSceneProject: { en: 'Scene & project', ar: 'المشهد والمشروع', tr: 'Sahne ve proje' },
  selectElementHint: { en: 'Select an element from the board or the timeline.', ar: 'اختر عنصراً من اللوح أو الخط الزمني.', tr: 'Panodan veya zaman çizelgesinden bir öğe seçin.' },
  descTransform: { en: 'Position, size, rotation, flip and opacity of the element.', ar: 'موضع العنصر وحجمه ودورانه وقلبه وشفافيته.', tr: 'Öğenin konumu, boyutu, dönüşü, çevrilmesi ve saydamlığı.' },
  descAppearance: { en: 'Colors, stroke thickness and text styling.', ar: 'الألوان وسُمك الخط وتنسيق النص.', tr: 'Renkler, çizgi kalınlığı ve metin biçimlendirmesi.' },
  descAnimTiming: { en: 'When the element starts drawing, how long it takes, and when it leaves.', ar: 'متى يبدأ رسم العنصر وكم يستغرق ومتى يختفي.', tr: 'Öğenin ne zaman çizilmeye başladığı, ne kadar sürdüğü ve ne zaman kaybolduğu.' },
  descKeyframes: { en: 'Animate scale, rotation, opacity and position across time.', ar: 'حرّك الحجم والدوران والشفافية والموضع عبر الزمن.', tr: 'Ölçek, dönüş, saydamlık ve konumu zaman içinde canlandırın.' },
  descMotion: { en: 'Move the element along a path between points on the board.', ar: 'حرّك العنصر على مسار بين نقاط على اللوح.', tr: 'Öğeyi pano üzerindeki noktalar arasında bir yol boyunca taşıyın.' },
  descSpin: { en: 'Flip the element in place during a time window you choose.', ar: 'اقلب العنصر في مكانه خلال فترة زمنية تختارها.', tr: 'Öğeyi seçtiğiniz bir zaman aralığında yerinde çevirin.' },
  descScene: { en: 'Name, background and entrance transition of this scene.', ar: 'اسم المشهد وخلفيته وانتقال دخوله.', tr: 'Bu sahnenin adı, arka planı ve giriş geçişi.' },
  descProject: { en: 'Studio, canvas size, frame rate and playback speed.', ar: 'الاستوديو وحجم اللوح ومعدل الإطارات وسرعة التشغيل.', tr: 'Stüdyo, tuval boyutu, kare hızı ve oynatma hızı.' },
  descHand: { en: 'Pick and calibrate the hand that draws on the board.', ar: 'اختر وعايِر اليد التي ترسم على اللوح.', tr: 'Panoya çizen eli seçin ve ayarlayın.' },
  descAudio: { en: 'Background music or voiceover for the video.', ar: 'موسيقى خلفية أو تعليق صوتي للفيديو.', tr: 'Video için arka plan müziği veya seslendirme.' },

  // Phase 3 — empty-scene guide overlay
  emptyTitle: { en: 'Your board is empty', ar: 'لوحك فارغ', tr: 'Tahtanız boş' },
  emptyStep1: { en: 'Pick a drawing from the library on the side, or upload your own image.', ar: 'اختر رسمة من المكتبة الجانبية أو ارفع صورتك.', tr: 'Yandaki kütüphaneden bir çizim seçin veya kendi görselinizi yükleyin.' },
  emptyStep2: { en: 'Press play to preview the hand drawing your scene.', ar: 'اضغط تشغيل لمعاينة اليد وهي ترسم مشهدك.', tr: 'Elin sahnenizi çizmesini önizlemek için oynat’a basın.' },
  emptyStep3: { en: 'When you are done, use Export video to save it.', ar: 'عند الانتهاء استخدم «تصدير فيديو» لحفظه.', tr: 'Bittiğinde kaydetmek için Video dışa aktar’ı kullanın.' },
  emptyAddText: { en: 'Add text', ar: 'أضف نصاً', tr: 'Metin ekle' },
  emptyTryAi: { en: 'Try the AI Director', ar: 'جرّب المخرج الذكي', tr: 'Yapay Zeka Yönetmenini deneyin' },

  // Phase 4 — timeline collapse / resize
  timelineCollapse: { en: 'Collapse timeline', ar: 'طيّ الخط الزمني', tr: 'Zaman çizelgesini daralt' },
  timelineExpand: { en: 'Expand timeline', ar: 'توسيع الخط الزمني', tr: 'Zaman çizelgesini genişlet' },
  timelineResize: { en: 'Drag to resize the timeline', ar: 'اسحب لتغيير ارتفاع الخط الزمني', tr: 'Zaman çizelgesinin yüksekliğini değiştirmek için sürükleyin' },

  // Phase 5 — library polish
  libraryHint: { en: 'Click any drawing to add it to the board.', ar: 'انقر أي رسمة لإضافتها إلى اللوح.', tr: 'Panoya eklemek için herhangi bir çizime tıklayın.' },
  unfavorite: { en: 'Remove from favorites', ar: 'إزالة من المفضلة', tr: 'Favorilerden kaldır' },

  // Phase 6 — help dialog
  help: { en: 'Help', ar: 'مساعدة', tr: 'Yardım' },
  helpTitle: { en: 'User guide', ar: 'دليل الاستخدام', tr: 'Kullanım kılavuzu' },
  helpWhatCanYouDo: { en: 'What you can do', ar: 'ماذا يمكنك أن تفعل', tr: 'Neler yapabilirsiniz' },
  helpShortcuts: { en: 'Keyboard shortcuts', ar: 'اختصارات لوحة المفاتيح', tr: 'Klavye kısayolları' },
  helpLibrary: { en: 'Library — click any drawing, character or icon to add it to the board; upload your own image or SVG; or add text.', ar: 'المكتبة — انقر أي رسمة أو شخصية أو أيقونة لإضافتها إلى اللوح؛ ارفع صورتك أو ملف SVG؛ أو أضف نصاً.', tr: 'Kütüphane — panoya eklemek için herhangi bir çizime, karaktere veya simgeye tıklayın; kendi görselinizi veya SVG’nizi yükleyin; ya da metin ekleyin.' },
  helpWhiteboard: { en: 'Whiteboard — drag to move, use the corner handle to resize and the top handle to rotate; the floating toolbar flips, animates and zooms the selected element.', ar: 'اللوح — اسحب للتحريك، استخدم المقبض الزاوي لتغيير الحجم والمقبض العلوي للتدوير؛ الشريط العائم يقلب ويحرّك ويكبّر العنصر المحدد.', tr: 'Beyaz tahta — taşımak için sürükleyin, boyutlandırmak için köşe tutamacını, döndürmek için üst tutamacı kullanın; kayan araç çubuğu seçili öğeyi çevirir, canlandırır ve yakınlaştırır.' },
  helpProperties: { en: 'Properties panel — the Element tab controls the selected element; the Scene & project tab controls the scene background, canvas size, drawing hand and audio.', ar: 'لوحة الخصائص — تبويب «العنصر» يتحكم بالعنصر المحدد؛ وتبويب «المشهد والمشروع» يتحكم بخلفية المشهد وحجم اللوح ويد الرسم والصوت.', tr: 'Özellikler paneli — Öğe sekmesi seçili öğeyi kontrol eder; Sahne ve proje sekmesi sahne arka planını, tuval boyutunu, çizen eli ve sesi kontrol eder.' },
  helpTimeline: { en: 'Timeline — switch and add scenes, reorder elements by dragging, and change how long each is drawn.', ar: 'الخط الزمني — بدّل وأضف المشاهد، أعد ترتيب العناصر بالسحب، وغيّر مدة رسم كل عنصر.', tr: 'Zaman çizelgesi — sahneleri değiştirin ve ekleyin, öğeleri sürükleyerek yeniden sıralayın ve her birinin ne kadar sürede çizileceğini değiştirin.' },
  helpTransport: { en: 'Transport — play or pause, jump to the start, show or hide the hand, and set the playback speed.', ar: 'شريط التشغيل — شغّل أو أوقف، اقفز للبداية، أظهر أو أخفِ اليد، واضبط سرعة التشغيل.', tr: 'Oynatma çubuğu — oynatın veya duraklatın, başa dönün, eli gösterin veya gizleyin ve oynatma hızını ayarlayın.' },
  helpAi: { en: 'AI Director — describe a video and let AI write the script, choose visuals and generate a voiceover.', ar: 'المخرج الذكي — صف فيديو ودع الذكاء الاصطناعي يكتب السيناريو ويختار الرسوم ويولّد التعليق الصوتي.', tr: 'Yapay Zeka Yönetmeni — bir videoyu tanımlayın; yapay zeka senaryoyu yazsın, görselleri seçsin ve seslendirme oluştursun.' },
  helpExport: { en: 'Export — save your work as an MP4 video, a JSON project file, a PNG frame or an SRT subtitle file.', ar: 'التصدير — احفظ عملك كفيديو MP4 أو ملف مشروع JSON أو إطار PNG أو ملف ترجمة SRT.', tr: 'Dışa aktarma — çalışmanızı MP4 video, JSON proje dosyası, PNG kare veya SRT altyazı dosyası olarak kaydedin.' },
  scPlay: { en: 'Play / pause', ar: 'تشغيل / إيقاف', tr: 'Oynat / duraklat' },
  scDelete: { en: 'Delete selected element', ar: 'حذف العنصر المحدد', tr: 'Seçili öğeyi sil' },
  scSave: { en: 'Save the project', ar: 'حفظ المشروع', tr: 'Projeyi kaydet' },
  scDuplicate: { en: 'Duplicate selected element', ar: 'تكرار العنصر المحدد', tr: 'Seçili öğeyi çoğalt' },
  scUndoRedo: { en: 'Undo / redo', ar: 'تراجع / إعادة', tr: 'Geri al / yinele' },
  scCopyPaste: { en: 'Copy / paste element', ar: 'نسخ / لصق العنصر', tr: 'Öğeyi kopyala / yapıştır' },
  scDeselect: { en: 'Deselect', ar: 'إلغاء التحديد', tr: 'Seçimi kaldır' },
  scNudge: { en: 'Nudge element (Shift = larger step)', ar: 'تحريك العنصر (Shift = خطوة أكبر)', tr: 'Öğeyi kaydır (Shift = daha büyük adım)' },
  scResize: { en: 'Grow / shrink element', ar: 'تكبير / تصغير العنصر', tr: 'Öğeyi büyüt / küçült' },

  // Phase 7 — AI Director settings accordion
  aiSettings: { en: 'AI settings (provider, key, voice)', ar: 'إعدادات الذكاء الاصطناعي (المزوّد والمفتاح والصوت)', tr: 'Yapay zeka ayarları (sağlayıcı, anahtar, ses)' },
  aiSettingsSummary: { en: 'Provider: {provider} · Model: {model}', ar: 'المزوّد: {provider} · النموذج: {model}', tr: 'Sağlayıcı: {provider} · Model: {model}' },
};
