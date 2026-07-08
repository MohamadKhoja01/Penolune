// Arabic → English icon-keyword dictionary, shared by the AI builder (so an Arabic scene brief
// resolves to real drawings) and the manual library search (so typing «قطة» finds the cat instead
// of zero results). Keys are common Arabic words/phrases used for whiteboard drawings; values are
// the English keyword Iconify search understands. Kept as one source of truth to avoid drift.
export const AR_ICON_DICT = {
  'نجمة': 'star',
  'نجمه': 'star',
  'مصباح': 'lightbulb',
  'فكرة': 'lightbulb',
  'فكره': 'lightbulb',
  'لمبة': 'lightbulb',
  'ترس': 'gear',
  'اعدادات': 'settings',
  'إعدادات': 'settings',
  'كتاب': 'book',
  'دفتر': 'notebook',
  'قراءة': 'book',
  'صاروخ': 'rocket',
  'هدف': 'target',
  'مخطط': 'chart',
  'رسم': 'chart',
  'شكل': 'shape',
  'قلب': 'heart',
  'عقل': 'brain',
  'تفكير': 'brain',
  'كرة': 'globe',
  'ارض': 'globe',
  'أرض': 'globe',
  'عالم': 'globe',
  'درع': 'shield',
  'حماية': 'shield',
  'ساعة': 'clock',
  'وقت': 'clock',
  'سحاب': 'cloud',
  'غيمة': 'cloud',
  'غيمه': 'cloud',
  'نار': 'fire',
  'شجرة': 'tree',
  'شجره': 'tree',
  'نبات': 'plant',
  'مستخدم': 'user',
  'شخص': 'user',
  'معلم': 'man-teacher',
  'معلمة': 'woman-teacher',
  'معلمه': 'woman-teacher',
  'طالب': 'man-student',
  'طالبة': 'woman-student',
  'طالبه': 'woman-student',
  'طبيب': 'man-health-worker',
  'طبيبة': 'woman-health-worker',
  'طبيبه': 'woman-health-worker',
  'مهندس': 'engineer',
  'كمبيوتر': 'computer',
  'شاشة': 'monitor',
  'شاشه': 'monitor',
  'سهم': 'arrow',
  'دائرة': 'circle',
  'دائره': 'circle',
  'مربع': 'rect',
  'مستطيل': 'rect',
  'مثلث': 'triangle',
  'صح': 'check',
  'كأس': 'trophy',
  'كاس': 'trophy',
  'ميدالية': 'medal',
  'ميداليه': 'medal',
  'مال': 'money',
  'نقود': 'money',
  'حقيبة': 'briefcase',
  'حقيبه': 'briefcase',
  'عمل': 'briefcase',
  'مفتاح': 'key',
  'قفل': 'lock',
  'تليفون': 'phone',
  'هاتف': 'phone',
  'جوال': 'phone',
  'اتصال': 'phone',
  'بحث': 'search',
  'عدسة': 'search',
  'عدسه': 'search',
  'موسيقى': 'music',
  'صوت': 'music',
  'كاميرا': 'camera',
  'كاميره': 'camera',
  'تصوير': 'camera',
  'سفر': 'plane',
  'طائرة': 'plane',
  'طائره': 'plane',
  'سيارة': 'car',
  'سياره': 'car',
  'شاحنة': 'truck',
  'شاحنه': 'truck',
  'منزل': 'home',
  'بيت': 'home',
  'مدرسة': 'school',
  'مدرسه': 'school',
  'مبنى': 'building',
  'روبوت': 'robot',
  'ذكاء': 'brain',
  'ذكاء_اصطناعي': 'robot',
  // Money & business
  'اقتصاد': 'chart', 'ميزانية': 'wallet', 'محفظة': 'wallet', 'استثمار': 'chart',
  'ربح': 'trending-up', 'ارباح': 'trending-up', 'خسارة': 'trending-down', 'بنك': 'bank',
  'عملة': 'coins', 'عملات': 'coins', 'دولار': 'dollar', 'توفير': 'piggy-bank', 'ادخار': 'piggy-bank',
  'ضريبة': 'receipt', 'فاتورة': 'receipt', 'عقد': 'contract', 'اتفاق': 'handshake', 'صفقة': 'handshake',
  // Time
  'تقويم': 'calendar', 'موعد': 'calendar', 'يوم': 'sun', 'ليل': 'moon', 'شمس': 'sun', 'قمر': 'moon',
  'تاريخ': 'calendar', 'جدول': 'calendar',
  // Communication
  'رسالة': 'envelope', 'ايميل': 'envelope', 'إيميل': 'envelope', 'بريد الكتروني': 'mail',
  'محادثة': 'chat', 'دردشة': 'chat', 'تعليق': 'message-circle', 'اشعار': 'bell', 'تنبيه': 'bell',
  // Education
  'تعليم': 'graduation-cap', 'تعلم': 'book-open', 'جامعة': 'graduation-cap', 'شهادة': 'certificate',
  'امتحان': 'clipboard', 'اختبار': 'clipboard', 'قلم': 'pen', 'رصاص': 'pencil', 'واجب': 'notebook',
  // Health
  'صحة': 'heart-pulse', 'مرض': 'virus', 'دواء': 'pill', 'مستشفى': 'hospital', 'سماعة': 'stethoscope',
  'لقاح': 'syringe', 'إبرة': 'syringe', 'جسم': 'body', 'دماغ': 'brain',
  // Technology
  'برمجة': 'code', 'كود': 'code', 'شبكة': 'network', 'انترنت': 'globe', 'إنترنت': 'globe',
  'واي_فاي': 'wifi', 'واي فاي': 'wifi', 'بيانات': 'database', 'قاعدة بيانات': 'database',
  'خوارزمية': 'cpu', 'معالج': 'cpu', 'تطبيق': 'app-window', 'موقع': 'browser', 'رابط': 'link',
  'تحميل': 'download', 'رفع': 'upload', 'حفظ': 'save', 'مجلد': 'folder', 'ملف': 'file',
  // Nature & energy
  'ماء': 'droplet', 'هواء': 'wind', 'طاقة': 'zap', 'كهرباء': 'zap', 'وقود': 'fuel',
  'زهرة': 'flower', 'ورقة': 'leaf', 'جبل': 'mountain', 'بحر': 'wave', 'مطر': 'cloud-rain',
  'برق': 'zap', 'بيئة': 'leaf', 'تدوير': 'recycle', 'زراعة': 'sprout',
  // Places & travel
  'خريطة': 'map', 'موقع جغرافي': 'map-pin', 'عنوان': 'map-pin', 'اتجاه': 'compass', 'رحلة': 'route',
  'مطار': 'plane', 'قطار': 'train', 'دراجة': 'bike', 'حافلة': 'bus', 'سفينة': 'ship',
  // Objects & actions
  'صندوق': 'box', 'هدية': 'gift', 'سلة': 'shopping-cart', 'تسوق': 'shopping-cart', 'متجر': 'store',
  'منتج': 'package', 'سؤال': 'help-circle', 'جواب': 'check', 'مشكلة': 'alert-triangle', 'حل': 'check',
  'تحذير': 'alert-triangle', 'نجاح': 'trophy', 'فشل': 'x', 'قائمة': 'list',
  'خطة': 'clipboard', 'خطوة': 'footprints', 'مراحل': 'list-ordered',
  'أمان': 'shield', 'خصوصية': 'shield', 'كلمة سر': 'key',
  'فريق': 'users', 'تعاون': 'handshake', 'مجتمع': 'users', 'قائد': 'crown', 'زعيم': 'crown',
  'إبداع': 'sparkles', 'ابتكار': 'lightbulb', 'رؤية': 'eye', 'تركيز': 'target', 'نمو': 'chart',
  // Concrete objects that render as vivid colour emoji (COLOR_OBJECTS) — the modern explainer look
  'تفاحة': 'apple', 'موز': 'banana', 'برتقال': 'orange', 'عنب': 'grapes', 'بيتزا': 'pizza',
  'خبز': 'bread', 'قهوة': 'coffee', 'شاي': 'tea', 'حليب': 'milk', 'بيضة': 'egg', 'كعكة': 'cake',
  'كلب': 'dog', 'قط': 'cat', 'قطة': 'cat', 'طائر': 'bird', 'عصفور': 'bird', 'سمكة': 'fish',
  'أسد': 'lion', 'حصان': 'horse', 'وردة': 'rose', 'ورقة شجر': 'leaf',
  'نجم': 'star', 'نجوم': 'star', 'ثلج': 'snow', 'قوس قزح': 'rainbow', 'كوكب': 'earth',
  // Sports (compound keys must precede the bare «كرة»→globe so exact-match wins)
  'كرة سلة': 'basketball', 'كرة قدم': 'soccer', 'كرة القدم': 'soccer', 'قدم': 'soccer',
  'كرة تنس': 'tennis', 'تنس': 'tennis', 'رياضة': 'sports', 'ملعب': 'stadium', 'لياقة': 'fitness',
  'باص': 'bus', 'مركبة': 'car',
  'قلم رصاص': 'pencil', 'مشبك': 'paperclip', 'جرس': 'bell',
  'بطارية': 'battery', 'مغناطيس': 'magnet', 'مطرقة': 'hammer', 'مفتاح ربط': 'wrench', 'تاج': 'crown',
  'ماس': 'diamond', 'جوهرة': 'gem', 'بوصلة': 'compass', 'مظروف': 'envelope', 'مكبر صوت': 'megaphone',
  'عربة تسوق': 'cart', 'طرد': 'package', 'أحجية': 'puzzle', 'عملة معدنية': 'coin', 'كنز': 'money-bag',
  'بطاقة': 'card', 'حصالة': 'piggy', 'مجهر': 'microscope', 'تلسكوب': 'telescope', 'أنبوب اختبار': 'test-tube',
  'حمض نووي': 'dna', 'حبة دواء': 'pill', 'حقنة': 'syringe', 'سماعة طبيب': 'stethoscope',
  // Abstract concepts normalized via ICON_ALIASES to a reliable keyword
  'استراتيجية': 'strategy', 'خطة عمل': 'plan', 'إنجاز': 'success', 'جائزة': 'award', 'مكافأة': 'reward',
  'إيرادات': 'revenue', 'شراكة': 'partnership', 'اجتماع': 'teamwork', 'تحليلات': 'analytics',
  'إحصائيات': 'statistics', 'تقرير': 'report', 'موعد نهائي': 'deadline', 'خطوات': 'steps',
  'إشعار': 'notification', 'تسويق': 'marketing', 'إعلان': 'advertising', 'ثقة': 'trust',
  'وصول': 'access', 'شهادة جامعية': 'education', 'دورة': 'course', 'تحليل': 'analysis', 'علوم': 'science',
  'تجربة': 'experiment', 'أحياء': 'biology', 'طب': 'medicine', 'تقنية': 'technology', 'برمجيات': 'software',
  'ذكاء اصطناعي': 'ai', 'اتصالات': 'connection', 'شراء': 'buy', 'متجر إلكتروني': 'ecommerce',
  'توصيل': 'delivery', 'شحن': 'shipping', 'طلبية': 'order', 'رحلة طيران': 'flight', 'استكشاف': 'explore',
  'صيانة': 'maintenance', 'قيادة': 'leadership', 'جودة': 'quality', 'فخامة': 'luxury',
  'خطر': 'danger', 'مخاطرة': 'risk', 'خطأ': 'error', 'مهمة': 'task', 'مكتمل': 'complete',
};

const AR_RX = /[؀-ۿ]/; // any Arabic letter

// Resolve an Arabic word/phrase to an English icon keyword. Exact match first, then substring
// (so «صورة قطة» still finds «قطة»). Non-Arabic or unknown input is returned unchanged.
export function translateArabicIcon(query) {
  if (!query) return '';
  const q = String(query).trim().toLowerCase();
  if (AR_ICON_DICT[q]) return AR_ICON_DICT[q];
  for (const [key, val] of Object.entries(AR_ICON_DICT)) {
    if (q.includes(key)) return val;
  }
  return query;
}

// True when the string contains any Arabic character — callers use it to decide whether a search
// query needs translating before hitting the (English-only) icon search.
export function hasArabic(s) {
  return AR_RX.test(String(s || ''));
}
