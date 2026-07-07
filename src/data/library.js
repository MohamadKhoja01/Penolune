// Built-in colored line-art library.
// Each asset: { id, name, cat, vb:[w,h], paths:[{ d, fill?, stroke?, w? }] }.
// Paths draw back-to-front. Strokes are traced by the hand; fills reveal as the
// outline completes. Users can switch any element to single-color mode in the UI.

export const CATEGORIES = [
  'الكل', 'أساسي', 'شخصيات', 'طبيعة', 'حيوانات', 'طعام',
  'مواصلات', 'تقنية', 'أعمال', 'تعليم', 'طقس', 'تواصل', 'أسهم',
];

const P = (d, fill, stroke, w) => ({ d, fill, stroke, w });

// Realistic characters (شخصيات): fetched on demand from Iconify's fluent-emoji-flat set
// (polished, full-color people in many professions and poses), then converted to drawable
// paths — far more lifelike than hand-drawn stick figures, and they keep the bundle small.
export const CHARACTERS = [
  // ---- people (basic) ----
  { id: 'fluent-emoji-flat:man', name: 'رجل' },
  { id: 'fluent-emoji-flat:woman', name: 'امرأة' },
  { id: 'fluent-emoji-flat:person', name: 'شخص' },
  { id: 'fluent-emoji-flat:boy', name: 'ولد' },
  { id: 'fluent-emoji-flat:girl', name: 'بنت' },
  { id: 'fluent-emoji-flat:child', name: 'طفل' },
  { id: 'fluent-emoji-flat:baby', name: 'رضيع' },
  { id: 'fluent-emoji-flat:older-person', name: 'مُسِنّ' },

  // ---- professions (men + women) ----
  { id: 'fluent-emoji-flat:man-cook', name: 'طبّاخ' },
  { id: 'fluent-emoji-flat:woman-cook', name: 'طبّاخة' },
  { id: 'fluent-emoji-flat:man-health-worker', name: 'طبيب' },
  { id: 'fluent-emoji-flat:woman-health-worker', name: 'طبيبة' },
  { id: 'fluent-emoji-flat:man-teacher', name: 'معلّم' },
  { id: 'fluent-emoji-flat:woman-teacher', name: 'معلّمة' },
  { id: 'fluent-emoji-flat:man-student', name: 'طالب' },
  { id: 'fluent-emoji-flat:woman-student', name: 'طالبة' },
  { id: 'fluent-emoji-flat:man-farmer', name: 'مزارع' },
  { id: 'fluent-emoji-flat:woman-farmer', name: 'مزارعة' },
  { id: 'fluent-emoji-flat:man-firefighter', name: 'إطفائي' },
  { id: 'fluent-emoji-flat:woman-firefighter', name: 'إطفائية' },
  { id: 'fluent-emoji-flat:man-police-officer', name: 'شرطي' },
  { id: 'fluent-emoji-flat:woman-police-officer', name: 'شرطية' },
  { id: 'fluent-emoji-flat:man-pilot', name: 'طيّار' },
  { id: 'fluent-emoji-flat:woman-pilot', name: 'طيّارة' },
  { id: 'fluent-emoji-flat:man-scientist', name: 'عالِم' },
  { id: 'fluent-emoji-flat:woman-scientist', name: 'عالِمة' },
  { id: 'fluent-emoji-flat:man-singer', name: 'مغنٍّ' },
  { id: 'fluent-emoji-flat:woman-singer', name: 'مغنّية' },
  { id: 'fluent-emoji-flat:man-mechanic', name: 'ميكانيكي' },
  { id: 'fluent-emoji-flat:woman-mechanic', name: 'ميكانيكية' },
  { id: 'fluent-emoji-flat:man-office-worker', name: 'موظّف' },
  { id: 'fluent-emoji-flat:woman-office-worker', name: 'موظّفة' },
  { id: 'fluent-emoji-flat:man-technologist', name: 'تقني' },
  { id: 'fluent-emoji-flat:woman-technologist', name: 'تقنية' },
  { id: 'fluent-emoji-flat:judge', name: 'قاضٍ' },
  { id: 'fluent-emoji-flat:woman-judge', name: 'قاضية' },
  { id: 'fluent-emoji-flat:artist', name: 'فنّان' },
  { id: 'fluent-emoji-flat:woman-artist', name: 'فنّانة' },
  { id: 'fluent-emoji-flat:astronaut', name: 'رائد فضاء' },
  { id: 'fluent-emoji-flat:woman-astronaut', name: 'رائدة فضاء' },
  { id: 'fluent-emoji-flat:construction-worker', name: 'عامل بناء' },
  { id: 'fluent-emoji-flat:woman-construction-worker', name: 'عاملة بناء' },
  { id: 'fluent-emoji-flat:factory-worker', name: 'عامل مصنع' },
  { id: 'fluent-emoji-flat:woman-factory-worker', name: 'عاملة مصنع' },
  { id: 'fluent-emoji-flat:detective', name: 'محقّق' },
  { id: 'fluent-emoji-flat:woman-detective', name: 'محقّقة' },
  { id: 'fluent-emoji-flat:guard', name: 'حارس' },
  { id: 'fluent-emoji-flat:woman-guard', name: 'حارسة' },

  // ---- occasions / special ----
  { id: 'fluent-emoji-flat:man-in-tuxedo', name: 'عريس' },
  { id: 'fluent-emoji-flat:person-with-veil', name: 'عروس' },
  { id: 'fluent-emoji-flat:woman-with-headscarf', name: 'محجّبة' },
  { id: 'fluent-emoji-flat:pregnant-woman', name: 'حامل' },
  { id: 'fluent-emoji-flat:person-feeding-baby', name: 'يُطعم طفلاً' },
  { id: 'fluent-emoji-flat:santa-claus', name: 'بابا نويل' },
  { id: 'fluent-emoji-flat:mrs-claus', name: 'ماما نويل' },

  // ---- fantasy ----
  { id: 'fluent-emoji-flat:ninja', name: 'نينجا' },
  { id: 'fluent-emoji-flat:man-superhero', name: 'بطل خارق' },
  { id: 'fluent-emoji-flat:woman-superhero', name: 'بطلة خارقة' },
  { id: 'fluent-emoji-flat:man-supervillain', name: 'شرير خارق' },
  { id: 'fluent-emoji-flat:woman-supervillain', name: 'شريرة خارقة' },
  { id: 'fluent-emoji-flat:man-mage', name: 'ساحر' },
  { id: 'fluent-emoji-flat:woman-mage', name: 'ساحرة' },
  { id: 'fluent-emoji-flat:man-fairy', name: 'جنّي' },
  { id: 'fluent-emoji-flat:woman-fairy', name: 'جنّية' },
  { id: 'fluent-emoji-flat:man-elf', name: 'قزم' },
  { id: 'fluent-emoji-flat:woman-elf', name: 'قزمة' },
  { id: 'fluent-emoji-flat:man-vampire', name: 'مصّاص دماء' },
  { id: 'fluent-emoji-flat:woman-vampire', name: 'مصّاصة دماء' },
  { id: 'fluent-emoji-flat:man-genie', name: 'مارد' },
  { id: 'fluent-emoji-flat:woman-genie', name: 'مارِدة' },
  { id: 'fluent-emoji-flat:man-zombie', name: 'زومبي' },
  { id: 'fluent-emoji-flat:woman-zombie', name: 'زومبي (أنثى)' },
  { id: 'fluent-emoji-flat:prince', name: 'أمير' },
  { id: 'fluent-emoji-flat:princess', name: 'أميرة' },

  // ---- poses / actions ----
  { id: 'fluent-emoji-flat:person-standing', name: 'واقف' },
  { id: 'fluent-emoji-flat:woman-standing', name: 'واقفة' },
  { id: 'fluent-emoji-flat:man-walking', name: 'يمشي' },
  { id: 'fluent-emoji-flat:woman-walking', name: 'تمشي' },
  { id: 'fluent-emoji-flat:man-running', name: 'يجري' },
  { id: 'fluent-emoji-flat:woman-running', name: 'تجري' },
  { id: 'fluent-emoji-flat:person-kneeling', name: 'راكع' },
  { id: 'fluent-emoji-flat:woman-kneeling', name: 'راكعة' },
  { id: 'fluent-emoji-flat:man-dancing', name: 'يرقص' },
  { id: 'fluent-emoji-flat:woman-dancing', name: 'ترقص' },
  { id: 'fluent-emoji-flat:man-raising-hand', name: 'رفع اليد (رجل)' },
  { id: 'fluent-emoji-flat:woman-raising-hand', name: 'رفع اليد (امرأة)' },
  { id: 'fluent-emoji-flat:man-bowing', name: 'انحناء' },
  { id: 'fluent-emoji-flat:man-shrugging', name: 'هزّ الكتفين' },
  { id: 'fluent-emoji-flat:woman-shrugging', name: 'هزّ الكتفين (أنثى)' },
  { id: 'fluent-emoji-flat:man-facepalming', name: 'كفّ على الوجه' },
  { id: 'fluent-emoji-flat:woman-facepalming', name: 'كفّ على الوجه (أنثى)' },
  { id: 'fluent-emoji-flat:man-gesturing-ok', name: 'إشارة موافقة' },
  { id: 'fluent-emoji-flat:man-gesturing-no', name: 'إشارة رفض' },
  { id: 'fluent-emoji-flat:man-tipping-hand', name: 'إيماءة معلومات' },
  { id: 'fluent-emoji-flat:person-in-lotus-position', name: 'تأمّل / يوغا' },
  { id: 'fluent-emoji-flat:man-in-manual-wheelchair', name: 'كرسي متحرك' },
  { id: 'fluent-emoji-flat:man-with-white-cane', name: 'عصا المكفوفين' },

  // ---- sports ----
  { id: 'fluent-emoji-flat:man-biking', name: 'دراجة' },
  { id: 'fluent-emoji-flat:woman-biking', name: 'دراجة (أنثى)' },
  { id: 'fluent-emoji-flat:man-lifting-weights', name: 'رفع أثقال' },
  { id: 'fluent-emoji-flat:woman-lifting-weights', name: 'رفع أثقال (أنثى)' },
  { id: 'fluent-emoji-flat:man-golfing', name: 'غولف' },
  { id: 'fluent-emoji-flat:man-swimming', name: 'سباحة' },
  { id: 'fluent-emoji-flat:woman-swimming', name: 'سباحة (أنثى)' },
  { id: 'fluent-emoji-flat:man-climbing', name: 'تسلّق' },
  { id: 'fluent-emoji-flat:woman-climbing', name: 'تسلّق (أنثى)' },
  { id: 'fluent-emoji-flat:man-juggling', name: 'تلاعب بالكرات' },
  { id: 'fluent-emoji-flat:man-bouncing-ball', name: 'كرة سلة' },
  { id: 'fluent-emoji-flat:woman-bouncing-ball', name: 'كرة سلة (أنثى)' },
  { id: 'fluent-emoji-flat:man-surfing', name: 'ركوب أمواج' },
  { id: 'fluent-emoji-flat:man-rowing-boat', name: 'تجديف' },
  { id: 'fluent-emoji-flat:person-fencing', name: 'مبارزة' },
  { id: 'fluent-emoji-flat:snowboarder', name: 'تزلّج لوحي' },
  { id: 'fluent-emoji-flat:skier', name: 'تزلّج' },
  { id: 'fluent-emoji-flat:man-cartwheeling', name: 'شقلبة' },
];

export const LIBRARY = [
  // ---------------- أساسي ----------------
  { id: 'star', name: 'نجمة', cat: 'أساسي', vb: [100, 100], paths: [
    P('M50 6 L62 38 L96 38 L68 58 L78 92 L50 72 L22 92 L32 58 L4 38 L38 38 Z', '#fde047', '#f59e0b', 2) ]},
  { id: 'heart', name: 'قلب', cat: 'أساسي', vb: [100, 100], paths: [
    P('M50 86 C 8 56, 10 22, 32 18 C 44 16, 50 28, 50 34 C 50 28, 56 16, 68 18 C 90 22, 92 56, 50 86 Z', '#ef4444', '#b91c1c', 2) ]},
  { id: 'circle', name: 'دائرة', cat: 'أساسي', vb: [100, 100], paths: [
    P('M50 8 a 42 42 0 1 0 0.1 0 Z', '#3b82f6', '#1d4ed8', 2) ]},
  { id: 'square', name: 'مربع', cat: 'أساسي', vb: [100, 100], paths: [
    P('M14 14 H86 V86 H14 Z', '#22c55e', '#15803d', 2) ]},
  { id: 'triangle', name: 'مثلث', cat: 'أساسي', vb: [100, 100], paths: [
    P('M50 12 L88 84 L12 84 Z', '#a855f7', '#7e22ce', 2) ]},
  { id: 'diamond', name: 'معيّن', cat: 'أساسي', vb: [100, 100], paths: [
    P('M50 8 L86 50 L50 92 L14 50 Z', '#14b8a6', '#0f766e', 2) ]},
  { id: 'hexagon', name: 'سداسي', cat: 'أساسي', vb: [100, 100], paths: [
    P('M30 14 H70 L90 50 L70 86 H30 L10 50 Z', '#6366f1', '#4338ca', 2) ]},
  { id: 'pentagon', name: 'خماسي', cat: 'أساسي', vb: [100, 100], paths: [
    P('M50 8 L90 38 L74 86 L26 86 L10 38 Z', '#f59e0b', '#b45309', 2) ]},
  { id: 'check', name: 'صح', cat: 'أساسي', vb: [100, 100], paths: [
    P('M16 52 L40 78 L86 22', null, '#22c55e', 9) ]},
  { id: 'xmark', name: 'خطأ', cat: 'أساسي', vb: [100, 100], paths: [
    P('M26 26 L74 74', null, '#ef4444', 9), P('M74 26 L26 74', null, '#ef4444', 9) ]},

  // ---------------- طبيعة ----------------
  { id: 'sun', name: 'شمس', cat: 'طبيعة', vb: [100, 100], paths: [
    P('M50 32 a 18 18 0 1 0 0.1 0 Z', '#fde047', '#f59e0b', 2),
    P('M50 6 V18', null, '#f59e0b', 4), P('M50 82 V94', null, '#f59e0b', 4),
    P('M6 50 H18', null, '#f59e0b', 4), P('M82 50 H94', null, '#f59e0b', 4),
    P('M20 20 L28 28', null, '#f59e0b', 4), P('M72 72 L80 80', null, '#f59e0b', 4),
    P('M80 20 L72 28', null, '#f59e0b', 4), P('M28 72 L20 80', null, '#f59e0b', 4) ]},
  { id: 'tree', name: 'شجرة', cat: 'طبيعة', vb: [100, 100], paths: [
    P('M44 60 H56 V92 H44 Z', '#92400e', '#78350f', 2),
    P('M50 8 C 24 20, 22 54, 46 60 L54 60 C 78 54, 76 20, 50 8 Z', '#22c55e', '#15803d', 2) ]},
  { id: 'flower', name: 'وردة', cat: 'طبيعة', vb: [100, 100], paths: [
    P('M48 48 H52 V92 H48 Z', '#16a34a', '#15803d', 2),
    P('M52 70 C 70 64, 76 50, 76 50 C 60 50, 52 60, 52 70 Z', '#22c55e', '#15803d', 2),
    P('M50 16 a 12 12 0 1 0 0.1 0 Z', '#ec4899', '#be185d', 2),
    P('M67 28 a 12 12 0 1 0 0.1 0 Z', '#ec4899', '#be185d', 2),
    P('M61 49 a 12 12 0 1 0 0.1 0 Z', '#ec4899', '#be185d', 2),
    P('M39 49 a 12 12 0 1 0 0.1 0 Z', '#ec4899', '#be185d', 2),
    P('M33 28 a 12 12 0 1 0 0.1 0 Z', '#ec4899', '#be185d', 2),
    P('M50 38 a 11 11 0 1 0 0.1 0 Z', '#fde047', '#f59e0b', 2) ]},
  { id: 'cloud', name: 'سحابة', cat: 'طبيعة', vb: [100, 100], paths: [
    P('M28 70 C 8 70, 8 46, 28 48 C 30 28, 60 26, 64 44 C 84 40, 92 66, 74 70 Z', '#ffffff', '#94a3b8', 3) ]},
  { id: 'leaf', name: 'ورقة', cat: 'طبيعة', vb: [100, 100], paths: [
    P('M22 78 C 22 30, 62 14, 84 18 C 86 52, 60 84, 22 78 Z', '#22c55e', '#15803d', 2),
    P('M30 72 L78 26', null, '#15803d', 3) ]},
  { id: 'mountain', name: 'جبل', cat: 'طبيعة', vb: [100, 100], paths: [
    P('M6 84 L36 30 L56 60 L70 40 L94 84 Z', '#64748b', '#475569', 2),
    P('M30 40 L36 30 L42 40 L37 44 L31 40 Z', '#ffffff', '#e2e8f0', 1) ]},
  { id: 'drop', name: 'قطرة', cat: 'طبيعة', vb: [100, 100], paths: [
    P('M50 12 C 30 40, 24 56, 32 72 C 40 86, 60 86, 68 72 C 76 56, 70 40, 50 12 Z', '#38bdf8', '#0284c7', 2) ]},

  // ---------------- حيوانات ----------------
  { id: 'cat', name: 'قطة', cat: 'حيوانات', vb: [100, 100], paths: [
    P('M30 42 L25 16 L48 30 Z', '#fbbf24', '#b45309', 2),
    P('M70 42 L75 16 L52 30 Z', '#fbbf24', '#b45309', 2),
    P('M33 36 L31 23 L43 31 Z', '#f9a8d4', null, 0),
    P('M67 36 L69 23 L57 31 Z', '#f9a8d4', null, 0),
    P('M50 28 C 28 28, 22 48, 26 64 C 30 80, 40 86, 50 86 C 60 86, 70 80, 74 64 C 78 48, 72 28, 50 28 Z', '#fbbf24', '#b45309', 2),
    P('M40 54 a 3.5 3.5 0 1 0 0.1 0 Z', '#1f2933', null, 0),
    P('M60 54 a 3.5 3.5 0 1 0 0.1 0 Z', '#1f2933', null, 0),
    P('M47 62 L53 62 L50 67 Z', '#ec4899', '#be185d', 1),
    P('M50 67 C 48 71, 44 71, 42 68', null, '#92400e', 2),
    P('M50 67 C 52 71, 56 71, 58 68', null, '#92400e', 2),
    P('M30 58 L14 55 M30 64 L15 64', null, '#92400e', 2),
    P('M70 58 L86 55 M70 64 L85 64', null, '#92400e', 2) ]},
  { id: 'fish', name: 'سمكة', cat: 'حيوانات', vb: [100, 100], paths: [
    P('M20 50 C 30 30, 64 30, 78 50 C 64 70, 30 70, 20 50 Z', '#3b82f6', '#1d4ed8', 2),
    P('M78 50 L94 38 L90 50 L94 62 Z', '#2563eb', '#1d4ed8', 2),
    P('M34 44 a 4 4 0 1 0 0.1 0 Z', '#ffffff', '#1f2933', 1) ]},
  { id: 'bird', name: 'عصفور', cat: 'حيوانات', vb: [100, 100], paths: [
    P('M36 52 C 36 36, 54 30, 66 40 C 74 34, 84 38, 82 48 C 80 54, 74 54, 70 52 C 78 62, 72 78, 54 78 C 38 78, 28 68, 30 56 C 31 52, 34 51, 36 52 Z', '#38bdf8', '#0284c7', 2),
    P('M36 50 L18 44 L36 58 Z', '#f59e0b', '#b45309', 2),
    P('M70 52 L92 48 L74 62 Z', '#0ea5e9', '#0284c7', 2),
    P('M54 56 C 62 54, 70 58, 72 66 C 64 70, 56 66, 52 60 Z', '#0ea5e9', '#0284c7', 2),
    P('M46 46 a 3 3 0 1 0 0.1 0 Z', '#1f2933', null, 0),
    P('M48 78 V88 M58 78 V88', null, '#f59e0b', 3) ]},
  { id: 'butterfly', name: 'فراشة', cat: 'حيوانات', vb: [100, 100], paths: [
    P('M50 34 C 30 16, 12 32, 22 50 C 14 66, 32 78, 50 62 Z', '#a855f7', '#7e22ce', 2),
    P('M50 34 C 70 16, 88 32, 78 50 C 86 66, 68 78, 50 62 Z', '#ec4899', '#be185d', 2),
    P('M50 30 V70', null, '#1f2933', 4),
    P('M50 30 L44 20', null, '#1f2933', 2), P('M50 30 L56 20', null, '#1f2933', 2) ]},
  { id: 'bee', name: 'نحلة', cat: 'حيوانات', vb: [100, 100], paths: [
    P('M40 32 C 22 14, 10 30, 24 44 C 32 51, 45 44, 40 32 Z', '#e0f2fe', '#60a5fa', 2),
    P('M60 32 C 78 14, 90 30, 76 44 C 68 51, 55 44, 60 32 Z', '#e0f2fe', '#60a5fa', 2),
    P('M22 54 L12 49 L12 59 Z', '#1f2933', null, 0),
    P('M48 54 m -23 0 a 23 16 0 1 0 46 0 a 23 16 0 1 0 -46 0', '#fbbf24', '#b45309', 2),
    P('M40 40 V68', null, '#1f2933', 5), P('M52 41 V67', null, '#1f2933', 5),
    P('M72 54 a 10 10 0 1 0 0.1 0 Z', '#1f2933', '#0f172a', 1),
    P('M77 51 a 2.5 2.5 0 1 0 0.1 0 Z', '#ffffff', null, 0),
    P('M77 45 C 81 35, 87 35, 87 29', null, '#1f2933', 2),
    P('M87 28 a 2.5 2.5 0 1 0 0.1 0 Z', '#1f2933', null, 0) ]},
  { id: 'snail', name: 'حلزون', cat: 'حيوانات', vb: [100, 100], paths: [
    P('M12 80 C 12 86, 18 88, 26 88 L74 88 C 82 88, 88 84, 88 78 C 78 80, 62 80, 48 80 L28 80 C 18 80, 13 78, 12 80 Z', '#86efac', '#15803d', 2),
    P('M74 82 C 88 82, 92 66, 84 58 C 79 54, 72 57, 72 64 L72 80 Z', '#86efac', '#15803d', 2),
    P('M80 57 L84 45 M72 57 L69 45', null, '#15803d', 3),
    P('M84 43 a 2.5 2.5 0 1 0 0.1 0 Z', '#15803d', null, 0),
    P('M69 43 a 2.5 2.5 0 1 0 0.1 0 Z', '#15803d', null, 0),
    P('M30 80 a 25 25 0 1 1 0.1 0 Z', '#fbbf24', '#b45309', 2),
    P('M30 55 m 0 -15 a 15 15 0 1 1 -11 25', null, '#b45309', 3),
    P('M30 55 m 0 -6 a 6 6 0 1 0 5 10', null, '#b45309', 3) ]},

  // ---------------- طعام ----------------
  { id: 'apple', name: 'تفاحة', cat: 'طعام', vb: [100, 100], paths: [
    P('M50 32 C 34 22, 18 34, 22 54 C 25 76, 40 88, 50 84 C 60 88, 75 76, 78 54 C 82 34, 66 22, 50 32 Z', '#ef4444', '#b91c1c', 2),
    P('M50 32 V18', null, '#92400e', 3),
    P('M52 26 C 60 14, 76 16, 74 24 C 66 32, 56 30, 52 26 Z', '#22c55e', '#15803d', 2) ]},
  { id: 'banana', name: 'موزة', cat: 'طعام', vb: [100, 100], paths: [
    P('M18 32 C 22 66, 46 86, 82 80 C 86 79, 87 74, 84 72 C 79 77, 73 78, 66 77 C 42 73, 30 54, 28 32 C 28 27, 21 27, 18 32 Z', '#fde047', '#ca8a04', 2),
    P('M82 80 L90 84 L84 72 Z', '#92400e', '#78350f', 1),
    P('M18 32 L15 24 L28 32 Z', '#a16207', '#78350f', 1) ]},
  { id: 'pizza', name: 'بيتزا', cat: 'طعام', vb: [100, 100], paths: [
    P('M50 16 L84 80 Q 50 94 16 80 Z', '#fcd34d', '#d97706', 2),
    P('M16 80 Q 50 94 84 80', null, '#d97706', 5),
    P('M42 50 a 5 5 0 1 0 0.1 0 Z', '#ef4444', '#b91c1c', 1),
    P('M58 56 a 5 5 0 1 0 0.1 0 Z', '#ef4444', '#b91c1c', 1),
    P('M50 72 a 5 5 0 1 0 0.1 0 Z', '#ef4444', '#b91c1c', 1) ]},
  { id: 'icecream', name: 'آيس كريم', cat: 'طعام', vb: [100, 100], paths: [
    P('M34 50 L66 50 L50 92 Z', '#d97706', '#92400e', 2),
    P('M38 42 a 13 13 0 1 0 0.1 0 Z', '#f472b6', '#be185d', 2),
    P('M62 42 a 13 13 0 1 0 0.1 0 Z', '#fca5a5', '#ef4444', 2),
    P('M50 30 a 14 14 0 1 0 0.1 0 Z', '#fde047', '#f59e0b', 2) ]},
  { id: 'coffee', name: 'قهوة', cat: 'طعام', vb: [100, 100], paths: [
    P('M26 42 H70 V60 C 70 76, 58 84, 48 84 C 38 84, 26 76, 26 60 Z', '#ffffff', '#92400e', 3),
    P('M30 46 H66 V54 H30 Z', '#92400e', null, 0),
    P('M70 48 C 86 48, 86 70, 70 68', null, '#92400e', 4),
    P('M40 30 C 44 24, 36 22, 40 16', null, '#cbd5e1', 3),
    P('M54 30 C 58 24, 50 22, 54 16', null, '#cbd5e1', 3) ]},
  { id: 'donut', name: 'دونات', cat: 'طعام', vb: [100, 100], paths: [
    P('M50 18 a 32 32 0 1 0 0.1 0 Z', '#f472b6', '#be185d', 2),
    P('M50 38 a 12 12 0 1 0 0.1 0 Z', '#ffffff', '#e2e8f0', 1),
    P('M36 30 L40 26', null, '#fde047', 3), P('M64 32 L68 28', null, '#22c55e', 3),
    P('M58 64 L62 68', null, '#3b82f6', 3), P('M34 60 L30 64', null, '#a855f7', 3) ]},

  // ---------------- مواصلات ----------------
  { id: 'car', name: 'سيارة', cat: 'مواصلات', vb: [100, 100], paths: [
    P('M12 62 L24 44 H70 L86 62 V70 H12 Z', '#ef4444', '#b91c1c', 2),
    P('M30 47 H48 V60 H26 Z', '#bae6fd', '#0284c7', 1),
    P('M52 47 H66 L78 60 H52 Z', '#bae6fd', '#0284c7', 1),
    P('M32 72 a 8 8 0 1 0 0.1 0 Z', '#1f2933', null, 0),
    P('M68 72 a 8 8 0 1 0 0.1 0 Z', '#1f2933', null, 0) ]},
  { id: 'airplane', name: 'طائرة', cat: 'مواصلات', vb: [100, 100], paths: [
    P('M50 10 C 56 10 58 22 58 34 L88 54 V62 L58 52 V72 L68 82 V88 L50 82 L32 88 V82 L42 72 V52 L12 62 V54 L42 34 C 42 22 44 10 50 10 Z', '#cbd5e1', '#475569', 2),
    P('M48 26 a 2.5 2.5 0 1 0 0.1 0 Z', '#3b82f6', null, 0) ]},
  { id: 'rocket', name: 'صاروخ', cat: 'مواصلات', vb: [100, 100], paths: [
    P('M50 8 C 64 24, 68 50, 60 70 H40 C 32 50, 36 24, 50 8 Z', '#e5e7eb', '#475569', 2),
    P('M50 34 a 7 7 0 1 0 0.1 0 Z', '#38bdf8', '#0284c7', 2),
    P('M40 62 L28 82 L42 74 Z', '#ef4444', '#b91c1c', 2),
    P('M60 62 L72 82 L58 74 Z', '#ef4444', '#b91c1c', 2),
    P('M44 70 Q 50 92 56 70 Z', '#f59e0b', '#ea580c', 1) ]},
  { id: 'bus', name: 'حافلة', cat: 'مواصلات', vb: [100, 100], paths: [
    P('M14 28 H86 V70 H14 Z', '#f59e0b', '#b45309', 2),
    P('M20 36 H38 V52 H20 Z', '#bae6fd', '#0284c7', 1),
    P('M44 36 H62 V52 H44 Z', '#bae6fd', '#0284c7', 1),
    P('M68 36 H80 V52 H68 Z', '#bae6fd', '#0284c7', 1),
    P('M30 78 a 7 7 0 1 0 0.1 0 Z', '#1f2933', null, 0),
    P('M70 78 a 7 7 0 1 0 0.1 0 Z', '#1f2933', null, 0) ]},
  { id: 'boat', name: 'قارب', cat: 'مواصلات', vb: [100, 100], paths: [
    P('M16 64 H84 L74 84 H26 Z', '#ef4444', '#b91c1c', 2),
    P('M50 18 V64', null, '#92400e', 3),
    P('M52 24 L78 58 L52 58 Z', '#ffffff', '#cbd5e1', 2),
    P('M48 28 L24 58 L48 58 Z', '#bfdbfe', '#3b82f6', 2) ]},
  { id: 'bicycle', name: 'دراجة', cat: 'مواصلات', vb: [100, 100], paths: [
    P('M26 66 a 15 15 0 1 0 0.1 0 Z', null, '#1f2933', 4),
    P('M74 66 a 15 15 0 1 0 0.1 0 Z', null, '#1f2933', 4),
    P('M26 66 L44 66 L34 42 Z', null, '#3b82f6', 3),
    P('M44 66 L60 42 L74 66', null, '#3b82f6', 3),
    P('M34 42 H60', null, '#3b82f6', 3),
    P('M34 42 L31 32 M27 32 H39', null, '#1f2933', 3),
    P('M60 42 L66 30 H74', null, '#3b82f6', 3),
    P('M44 66 a 3 3 0 1 0 0.1 0 Z', '#1f2933', null, 0) ]},

  // ---------------- تقنية ----------------
  { id: 'laptop', name: 'حاسوب', cat: 'تقنية', vb: [100, 100], paths: [
    P('M24 28 H76 V62 H24 Z', '#1f2933', '#0f172a', 2),
    P('M28 32 H72 V58 H28 Z', '#38bdf8', '#0284c7', 1),
    P('M14 64 H86 L90 76 H10 Z', '#94a3b8', '#475569', 2) ]},
  { id: 'phone', name: 'هاتف', cat: 'تقنية', vb: [100, 100], paths: [
    P('M34 12 H66 V88 H34 Z', '#1f2933', '#0f172a', 2),
    P('M38 20 H62 V78 H38 Z', '#bae6fd', '#0284c7', 1),
    P('M44 14 H56', null, '#94a3b8', 2),
    P('M50 83 a 2.5 2.5 0 1 0 0.1 0 Z', '#94a3b8', null, 0) ]},
  { id: 'bulb', name: 'فكرة', cat: 'تقنية', vb: [100, 100], paths: [
    P('M50 14 C 32 14, 22 30, 30 46 C 34 54, 42 58, 42 68 H58 C 58 58 66 54 70 46 C 78 30 68 14 50 14 Z', '#fde047', '#f59e0b', 2),
    P('M42 72 H58', null, '#94a3b8', 3), P('M44 80 H56', null, '#94a3b8', 3),
    P('M44 88 H56', null, '#94a3b8', 3) ]},
  { id: 'gear', name: 'إعدادات', cat: 'تقنية', vb: [100, 100], paths: [
    P('M50 30 a 20 20 0 1 0 0.1 0 Z', '#cbd5e1', '#475569', 2),
    P('M50 36 a 14 14 0 1 0 0.1 0 Z', '#ffffff', '#94a3b8', 2),
    P('M50 8 V20', null, '#475569', 5), P('M50 80 V92', null, '#475569', 5),
    P('M8 50 H20', null, '#475569', 5), P('M80 50 H92', null, '#475569', 5),
    P('M22 22 L30 30', null, '#475569', 5), P('M70 70 L78 78', null, '#475569', 5),
    P('M78 22 L70 30', null, '#475569', 5), P('M30 70 L22 78', null, '#475569', 5) ]},
  { id: 'wifi', name: 'واي فاي', cat: 'تقنية', vb: [100, 100], paths: [
    P('M22 46 C 38 30, 62 30, 78 46', null, '#3b82f6', 5),
    P('M32 56 C 42 46, 58 46, 68 56', null, '#3b82f6', 5),
    P('M42 66 C 47 61, 53 61, 58 66', null, '#3b82f6', 5),
    P('M50 76 a 3 3 0 1 0 0.1 0 Z', '#3b82f6', null, 0) ]},
  { id: 'camera', name: 'كاميرا', cat: 'تقنية', vb: [100, 100], paths: [
    P('M16 34 H32 L38 26 H62 L68 34 H84 V74 H16 Z', '#1f2933', '#0f172a', 2),
    P('M50 54 a 14 14 0 1 0 0.1 0 Z', '#38bdf8', '#0284c7', 2),
    P('M50 54 a 6 6 0 1 0 0.1 0 Z', '#ffffff', '#94a3b8', 1) ]},
  { id: 'battery', name: 'بطارية', cat: 'تقنية', vb: [100, 100], paths: [
    P('M18 34 H78 V66 H18 Z', '#ffffff', '#475569', 3),
    P('M78 42 H86 V58 H78 Z', '#475569', null, 0),
    P('M22 38 H54 V62 H22 Z', '#22c55e', '#15803d', 1) ]},

  // ---------------- أعمال ----------------
  { id: 'barchart', name: 'مخطط', cat: 'أعمال', vb: [100, 100], paths: [
    P('M18 16 V84 H90', null, '#475569', 4),
    P('M26 80 V58 H38 V80 Z', '#3b82f6', '#1d4ed8', 1),
    P('M44 80 V44 H56 V80 Z', '#22c55e', '#15803d', 1),
    P('M62 80 V52 H74 V80 Z', '#f59e0b', '#b45309', 1),
    P('M80 80 V30 H92 V80 Z', '#a855f7', '#7e22ce', 1) ]},
  { id: 'piechart', name: 'دائري', cat: 'أعمال', vb: [100, 100], paths: [
    P('M50 50 m -40 0 a 40 40 0 1 0 80 0 a 40 40 0 1 0 -80 0', '#3b82f6', '#1d4ed8', 2),
    P('M50 50 L50 10 A 40 40 0 0 1 90 50 Z', '#f59e0b', '#b45309', 1),
    P('M50 50 L90 50 A 40 40 0 0 1 64 88 Z', '#22c55e', '#15803d', 1) ]},
  { id: 'briefcase', name: 'حقيبة', cat: 'أعمال', vb: [100, 100], paths: [
    P('M18 38 H82 V80 H18 Z', '#92400e', '#78350f', 2),
    P('M40 38 V30 H60 V38', null, '#78350f', 4),
    P('M18 54 H82', null, '#fbbf24', 3) ]},
  { id: 'target', name: 'هدف', cat: 'أعمال', vb: [100, 100], paths: [
    P('M50 12 a 38 38 0 1 0 0.1 0 Z', '#ffffff', '#ef4444', 3),
    P('M50 26 a 24 24 0 1 0 0.1 0 Z', '#ffffff', '#ef4444', 3),
    P('M50 40 a 10 10 0 1 0 0.1 0 Z', '#ef4444', '#b91c1c', 2) ]},
  { id: 'trophy', name: 'كأس', cat: 'أعمال', vb: [100, 100], paths: [
    P('M32 20 H68 V40 C 68 56, 58 62, 50 62 C 42 62, 32 56, 32 40 Z', '#fbbf24', '#d97706', 2),
    P('M32 26 C 18 26, 18 44, 32 44', null, '#d97706', 4),
    P('M68 26 C 82 26, 82 44, 68 44', null, '#d97706', 4),
    P('M46 62 H54 V74 H46 Z', '#d97706', null, 0),
    P('M36 74 H64 V82 H36 Z', '#92400e', '#78350f', 1) ]},
  { id: 'coin', name: 'عملة', cat: 'أعمال', vb: [100, 100], paths: [
    P('M50 14 a 36 36 0 1 0 0.1 0 Z', '#fbbf24', '#d97706', 2),
    P('M50 24 a 26 26 0 1 0 0.1 0 Z', null, '#d97706', 2),
    P('M50 34 V66', null, '#92400e', 4), P('M42 42 H58', null, '#92400e', 4) ]},

  // ---------------- تعليم ----------------
  { id: 'book', name: 'كتاب', cat: 'تعليم', vb: [100, 100], paths: [
    P('M50 26 C 38 18, 22 18, 12 24 V78 C 22 72, 38 72, 50 80 C 62 72, 78 72, 88 78 V24 C 78 18, 62 18, 50 26 Z', '#ffffff', '#3b82f6', 3),
    P('M50 26 V80', null, '#3b82f6', 2),
    P('M20 36 H42', null, '#93c5fd', 2), P('M58 36 H80', null, '#93c5fd', 2) ]},
  { id: 'cap', name: 'تخرّج', cat: 'تعليم', vb: [100, 100], paths: [
    P('M50 24 L92 42 L50 60 L8 42 Z', '#1f2933', '#0f172a', 2),
    P('M30 50 V70 C 42 80, 58 80, 70 70 V50', null, '#475569', 3),
    P('M92 42 V62', null, '#f59e0b', 3),
    P('M92 62 a 3 3 0 1 0 0.1 0 Z', '#f59e0b', null, 0) ]},
  { id: 'pencil', name: 'قلم', cat: 'تعليم', vb: [100, 100], paths: [
    P('M28 76 L62 42 L70 50 L36 84 L24 88 Z', '#fde047', '#ca8a04', 2),
    P('M62 42 L74 30 L82 38 L70 50 Z', '#ec4899', '#be185d', 2),
    P('M24 88 L30 80 L36 84 Z', '#1f2933', null, 0) ]},
  { id: 'globe', name: 'كرة أرضية', cat: 'تعليم', vb: [100, 100], paths: [
    P('M50 12 a 38 38 0 1 0 0.1 0 Z', '#38bdf8', '#0284c7', 2),
    P('M50 12 C 30 30, 30 70, 50 88', null, '#0284c7', 2),
    P('M50 12 C 70 30, 70 70, 50 88', null, '#0284c7', 2),
    P('M12 50 H88', null, '#0284c7', 2),
    P('M26 60 C 36 54, 44 60, 40 68 Z', '#22c55e', '#15803d', 1),
    P('M58 30 C 70 28, 74 38, 64 42 Z', '#22c55e', '#15803d', 1) ]},
  { id: 'atom', name: 'ذرة', cat: 'تعليم', vb: [100, 100], paths: [
    P('M50 46 a 6 6 0 1 0 0.1 0 Z', '#ef4444', '#b91c1c', 1),
    P('M50 50 m -40 0 a 40 16 0 1 0 80 0 a 40 16 0 1 0 -80 0', null, '#3b82f6', 2),
    P('M50 50 m -40 0 a 40 16 60 1 0 80 0 a 40 16 60 1 0 -80 0', null, '#22c55e', 2),
    P('M50 50 m -40 0 a 40 16 -60 1 0 80 0 a 40 16 -60 1 0 -80 0', null, '#f59e0b', 2) ]},
  { id: 'ruler', name: 'مسطرة', cat: 'تعليم', vb: [100, 100], paths: [
    P('M22 22 L78 78 L68 88 L12 32 Z', '#fde047', '#ca8a04', 2),
    P('M30 30 L34 26', null, '#ca8a04', 2), P('M40 40 L44 36', null, '#ca8a04', 2),
    P('M50 50 L54 46', null, '#ca8a04', 2), P('M60 60 L64 56', null, '#ca8a04', 2) ]},

  // ---------------- طقس ----------------
  { id: 'rain', name: 'مطر', cat: 'طقس', vb: [100, 100], paths: [
    P('M26 50 C 8 50, 8 28, 28 30 C 30 12, 60 10, 64 28 C 84 24, 92 48, 74 52 Z', '#cbd5e1', '#64748b', 3),
    P('M34 60 L30 74', null, '#3b82f6', 4), P('M50 60 L46 74', null, '#3b82f6', 4),
    P('M66 60 L62 74', null, '#3b82f6', 4) ]},
  { id: 'snow', name: 'ثلج', cat: 'طقس', vb: [100, 100], paths: [
    P('M50 12 V88', null, '#38bdf8', 4), P('M16 31 L84 69', null, '#38bdf8', 4),
    P('M84 31 L16 69', null, '#38bdf8', 4),
    P('M50 24 L42 18 M50 24 L58 18', null, '#38bdf8', 3),
    P('M50 76 L42 82 M50 76 L58 82', null, '#38bdf8', 3) ]},
  { id: 'moon', name: 'هلال ونجمة', cat: 'طقس', vb: [100, 100], paths: [
    P('M64 12 C 40 14, 24 34, 28 56 C 32 78, 54 90, 78 84 C 58 78, 46 60, 48 44 C 50 28, 56 18, 64 12 Z', '#fde047', '#f59e0b', 2),
    P('M70 36 L74 47 L86 47 L76 54 L80 66 L70 59 L60 66 L64 54 L54 47 L66 47 Z', '#fde047', '#f59e0b', 2) ]},
  { id: 'rainbow', name: 'قوس قزح', cat: 'طقس', vb: [100, 100], paths: [
    P('M14 76 A 36 36 0 0 1 86 76', null, '#ef4444', 5),
    P('M22 76 A 28 28 0 0 1 78 76', null, '#f59e0b', 5),
    P('M30 76 A 20 20 0 0 1 70 76', null, '#22c55e', 5),
    P('M38 76 A 12 12 0 0 1 62 76', null, '#3b82f6', 5) ]},
  { id: 'thunder', name: 'عاصفة', cat: 'طقس', vb: [100, 100], paths: [
    P('M26 46 C 8 46, 8 24, 28 26 C 30 8, 60 6, 64 24 C 84 20, 92 44, 74 48 Z', '#64748b', '#475569', 3),
    P('M50 52 L40 72 L50 72 L44 90 L64 64 L52 64 Z', '#fde047', '#f59e0b', 2) ]},
  { id: 'suncloud', name: 'غائم جزئي', cat: 'طقس', vb: [100, 100], paths: [
    P('M38 30 a 14 14 0 1 0 0.1 0 Z', '#fde047', '#f59e0b', 2),
    P('M38 8 V16 M16 30 H24 M22 14 L27 19', null, '#f59e0b', 3),
    P('M40 70 C 24 70, 24 50, 42 52 C 44 38, 70 38, 72 54 C 88 52, 92 72, 76 72 Z', '#ffffff', '#94a3b8', 3) ]},

  // ---------------- تواصل ----------------
  { id: 'chat', name: 'محادثة', cat: 'تواصل', vb: [100, 100], paths: [
    P('M16 22 H84 V62 H46 L30 78 V62 H16 Z', '#3b82f6', '#1d4ed8', 2),
    P('M30 40 a 3 3 0 1 0 0.1 0 Z', '#ffffff', null, 0),
    P('M48 40 a 3 3 0 1 0 0.1 0 Z', '#ffffff', null, 0),
    P('M66 40 a 3 3 0 1 0 0.1 0 Z', '#ffffff', null, 0) ]},
  { id: 'mail', name: 'بريد', cat: 'تواصل', vb: [100, 100], paths: [
    P('M14 28 H86 V72 H14 Z', '#ffffff', '#3b82f6', 3),
    P('M14 30 L50 56 L86 30', null, '#3b82f6', 3) ]},
  { id: 'bell', name: 'جرس', cat: 'تواصل', vb: [100, 100], paths: [
    P('M50 16 C 36 16 32 28 32 40 C 32 56 24 62 24 68 H76 C 76 62 68 56 68 40 C 68 28 64 16 50 16 Z', '#fbbf24', '#d97706', 2),
    P('M42 70 C 42 80 58 80 58 70', null, '#d97706', 3),
    P('M50 10 a 3 3 0 1 0 0.1 0 Z', '#d97706', null, 0) ]},
  { id: 'like', name: 'إعجاب', cat: 'تواصل', vb: [100, 100], paths: [
    P('M30 46 L46 16 C 56 16, 56 28, 50 40 L74 40 C 82 40, 84 50, 80 58 C 84 64, 80 72, 74 74 C 78 80, 72 88, 64 88 L40 88 L30 82 Z', '#3b82f6', '#1d4ed8', 2),
    P('M30 46 V88 H18 V46 Z', '#60a5fa', '#1d4ed8', 1) ]},
  { id: 'pin', name: 'موقع', cat: 'تواصل', vb: [100, 100], paths: [
    P('M50 12 C 32 12, 22 28, 30 46 C 36 60, 50 88, 50 88 C 50 88, 64 60, 70 46 C 78 28, 68 12, 50 12 Z', '#ef4444', '#b91c1c', 2),
    P('M50 38 a 9 9 0 1 0 0.1 0 Z', '#ffffff', '#b91c1c', 1) ]},
  { id: 'megaphone', name: 'إعلان', cat: 'تواصل', vb: [100, 100], paths: [
    P('M18 44 L54 30 V72 L18 58 Z', '#f59e0b', '#b45309', 2),
    P('M54 30 L74 22 V80 L54 70 Z', '#fbbf24', '#b45309', 2),
    P('M24 58 V74 H34 V62', null, '#b45309', 3),
    P('M80 40 H90 M80 52 H92 M80 64 H90', null, '#f59e0b', 3) ]},
  { id: 'smiley', name: 'وجه مبتسم', cat: 'تواصل', vb: [100, 100], paths: [
    P('M50 10 a 40 40 0 1 0 0.1 0 Z', '#fde047', '#f59e0b', 2),
    P('M36 42 a 4 4 0 1 0 0.1 0 Z', '#1f2933', null, 0),
    P('M64 42 a 4 4 0 1 0 0.1 0 Z', '#1f2933', null, 0),
    P('M32 60 C 42 76, 58 76, 68 60', null, '#1f2933', 4) ]},

  // ---------------- أسهم ----------------
  { id: 'arrow-r', name: 'سهم', cat: 'أسهم', vb: [100, 100], paths: [
    P('M14 50 H78', null, '#1f2933', 7), P('M58 30 L80 50 L58 70', null, '#1f2933', 7) ]},
  { id: 'arrow-up', name: 'سهم أعلى', cat: 'أسهم', vb: [100, 100], paths: [
    P('M50 86 V18', null, '#22c55e', 7), P('M30 38 L50 16 L70 38', null, '#22c55e', 7) ]},
  { id: 'curve', name: 'منحنى صاعد', cat: 'أسهم', vb: [100, 100], paths: [
    P('M14 80 C 40 80, 50 30, 84 26', null, '#3b82f6', 6), P('M66 18 L86 24 L72 40', null, '#3b82f6', 6) ]},
  { id: 'refresh', name: 'تحديث', cat: 'أسهم', vb: [100, 100], paths: [
    P('M22 50 a 28 28 0 1 1 8 20', null, '#6366f1', 6), P('M14 36 L22 52 L36 46', null, '#6366f1', 6) ]},
  { id: 'plus', name: 'زائد', cat: 'أسهم', vb: [100, 100], paths: [
    P('M50 18 V82', null, '#22c55e', 9), P('M18 50 H82', null, '#22c55e', 9) ]},
  { id: 'minus', name: 'ناقص', cat: 'أسهم', vb: [100, 100], paths: [
    P('M18 50 H82', null, '#ef4444', 9) ]},
  { id: 'play', name: 'تشغيل', cat: 'أسهم', vb: [100, 100], paths: [
    P('M34 26 L76 50 L34 74 Z', '#22c55e', '#15803d', 2) ]},

  // ---------------- حيوانات (إضافات) ----------------
  { id: 'dog', name: 'كلب', cat: 'حيوانات', vb: [100, 100], paths: [
    P('M28 38 C 18 40, 18 60, 30 58 Z', '#92400e', '#78350f', 2), P('M72 38 C 82 40, 82 60, 70 58 Z', '#92400e', '#78350f', 2),
    P('M50 32 C 34 32, 30 50, 38 64 C 46 74, 54 74, 62 64 C 70 50, 66 32, 50 32 Z', '#d4a373', '#92400e', 2),
    P('M42 50 a 3 3 0 1 0 0.1 0 Z', '#1f2933', null, 0), P('M58 50 a 3 3 0 1 0 0.1 0 Z', '#1f2933', null, 0),
    P('M50 58 a 4 4 0 1 0 0.1 0 Z', '#1f2933', null, 0),
    P('M50 62 V68', null, '#78350f', 2), P('M50 68 C 45 70, 43 67, 43 65', null, '#78350f', 2), P('M50 68 C 55 70, 57 67, 57 65', null, '#78350f', 2) ]},
  { id: 'rabbit', name: 'أرنب', cat: 'حيوانات', vb: [100, 100], paths: [
    P('M42 36 C 38 8, 47 8, 47 36 Z', '#f1f5f9', '#cbd5e1', 2), P('M58 36 C 62 8, 53 8, 53 36 Z', '#f1f5f9', '#cbd5e1', 2),
    P('M44 18 C 42 30, 47 30, 46 18 Z', '#f9a8d4', null, 0), P('M56 18 C 58 30, 53 30, 54 18 Z', '#f9a8d4', null, 0),
    P('M50 40 a 18 18 0 1 0 0.1 0 Z', '#f8fafc', '#cbd5e1', 2),
    P('M44 54 a 2.5 2.5 0 1 0 0.1 0 Z', '#1f2933', null, 0), P('M56 54 a 2.5 2.5 0 1 0 0.1 0 Z', '#1f2933', null, 0),
    P('M50 60 a 2.5 2.5 0 1 0 0.1 0 Z', '#f472b6', null, 0), P('M50 62 V68', null, '#cbd5e1', 2) ]},
  { id: 'turtle', name: 'سلحفاة', cat: 'حيوانات', vb: [100, 100], paths: [
    P('M76 56 C 88 54, 88 66, 78 66 Z', '#86efac', '#15803d', 2), P('M30 66 L26 78 M70 66 L74 78', null, '#15803d', 4),
    P('M22 58 C 22 40, 78 40, 78 58 C 78 66, 22 66, 22 58 Z', '#22c55e', '#15803d', 2),
    P('M50 42 V64 M34 46 L34 62 M66 46 L66 62 M40 50 L60 50', null, '#15803d', 1.5) ]},
  { id: 'duck', name: 'بطة', cat: 'حيوانات', vb: [100, 100], paths: [
    P('M28 60 C 28 44, 58 44, 62 58 C 72 56, 78 68, 64 72 L40 72 C 28 72, 26 66, 28 60 Z', '#fde047', '#ca8a04', 2),
    P('M60 44 a 11 11 0 1 0 0.1 0 Z', '#fde047', '#ca8a04', 2), P('M68 50 L84 48 L68 56 Z', '#f59e0b', '#b45309', 2),
    P('M58 48 a 2.5 2.5 0 1 0 0.1 0 Z', '#1f2933', null, 0) ]},
  { id: 'frog', name: 'ضفدع', cat: 'حيوانات', vb: [100, 100], paths: [
    P('M38 40 a 9 9 0 1 0 0.1 0 Z', '#22c55e', '#15803d', 2), P('M62 40 a 9 9 0 1 0 0.1 0 Z', '#22c55e', '#15803d', 2),
    P('M26 60 C 26 42, 74 42, 74 60 C 74 74, 26 74, 26 60 Z', '#22c55e', '#15803d', 2),
    P('M38 40 a 4 4 0 1 0 0.1 0 Z', '#ffffff', null, 0), P('M62 40 a 4 4 0 1 0 0.1 0 Z', '#ffffff', null, 0),
    P('M38 41 a 2 2 0 1 0 0.1 0 Z', '#1f2933', null, 0), P('M62 41 a 2 2 0 1 0 0.1 0 Z', '#1f2933', null, 0),
    P('M36 62 C 46 70, 54 70, 64 62', null, '#15803d', 2) ]},
  { id: 'ladybug', name: 'دعسوقة', cat: 'حيوانات', vb: [100, 100], paths: [
    P('M50 30 a 9 9 0 1 0 0.1 0 Z', '#1f2933', null, 0),
    P('M24 58 a 26 22 0 1 0 52 0 a 26 22 0 1 0 -52 0', '#ef4444', '#b91c1c', 2),
    P('M50 38 V80', null, '#1f2933', 2),
    P('M38 50 a 3.5 3.5 0 1 0 0.1 0 Z', '#1f2933', null, 0), P('M62 50 a 3.5 3.5 0 1 0 0.1 0 Z', '#1f2933', null, 0),
    P('M36 66 a 3.5 3.5 0 1 0 0.1 0 Z', '#1f2933', null, 0), P('M64 66 a 3.5 3.5 0 1 0 0.1 0 Z', '#1f2933', null, 0) ]},

  // ---------------- طعام (إضافات) ----------------
  { id: 'carrot', name: 'جزرة', cat: 'طعام', vb: [100, 100], paths: [
    P('M40 40 L60 40 L52 86 L48 86 Z', '#f97316', '#c2410c', 2),
    P('M50 40 L44 24 M50 40 L52 22 M50 40 L58 26', null, '#22c55e', 5),
    P('M44 50 H56 M46 60 H54 M47 70 H53', null, '#c2410c', 1.5) ]},
  { id: 'grapes', name: 'عنب', cat: 'طعام', vb: [100, 100], paths: [
    P('M50 18 V28', null, '#78350f', 3), P('M48 22 C 56 18, 64 22, 58 30 Z', '#22c55e', '#15803d', 1),
    P('M40 36 a 8 8 0 1 0 0.1 0 Z', '#a855f7', '#7e22ce', 1), P('M60 36 a 8 8 0 1 0 0.1 0 Z', '#a855f7', '#7e22ce', 1),
    P('M50 44 a 8 8 0 1 0 0.1 0 Z', '#a855f7', '#7e22ce', 1),
    P('M34 52 a 8 8 0 1 0 0.1 0 Z', '#a855f7', '#7e22ce', 1), P('M66 52 a 8 8 0 1 0 0.1 0 Z', '#a855f7', '#7e22ce', 1),
    P('M44 58 a 8 8 0 1 0 0.1 0 Z', '#a855f7', '#7e22ce', 1), P('M56 58 a 8 8 0 1 0 0.1 0 Z', '#a855f7', '#7e22ce', 1),
    P('M50 70 a 8 8 0 1 0 0.1 0 Z', '#a855f7', '#7e22ce', 1) ]},
  { id: 'strawberry', name: 'فراولة', cat: 'طعام', vb: [100, 100], paths: [
    P('M50 30 C 30 30, 26 48, 38 68 C 44 80, 56 80, 62 68 C 74 48, 70 30, 50 30 Z', '#ef4444', '#b91c1c', 2),
    P('M38 30 L34 22 L44 26 L50 18 L56 26 L66 22 L62 30 Z', '#22c55e', '#15803d', 2),
    P('M44 44 a 1.5 1.5 0 1 0 0.1 0 Z', '#fde047', null, 0), P('M56 44 a 1.5 1.5 0 1 0 0.1 0 Z', '#fde047', null, 0),
    P('M50 52 a 1.5 1.5 0 1 0 0.1 0 Z', '#fde047', null, 0), P('M40 56 a 1.5 1.5 0 1 0 0.1 0 Z', '#fde047', null, 0),
    P('M60 56 a 1.5 1.5 0 1 0 0.1 0 Z', '#fde047', null, 0), P('M50 66 a 1.5 1.5 0 1 0 0.1 0 Z', '#fde047', null, 0) ]},
  { id: 'cake', name: 'كعكة', cat: 'طعام', vb: [100, 100], paths: [
    P('M24 62 H76 V84 H24 Z', '#a16207', '#78350f', 2),
    P('M22 58 C 30 52, 38 62, 50 56 C 62 62, 70 52, 78 58 L78 64 H22 Z', '#fde68a', '#f59e0b', 2),
    P('M48 40 H52 V56 H48 Z', '#ef4444', '#b91c1c', 1), P('M50 34 C 46 38, 54 38, 50 34 Z', '#f59e0b', '#ea580c', 1) ]},
  { id: 'egg', name: 'بيضة', cat: 'طعام', vb: [100, 100], paths: [
    P('M28 50 C 20 38, 36 28, 46 34 C 54 24, 72 30, 70 44 C 82 48, 78 66, 64 64 C 60 76, 40 76, 36 64 C 24 64, 22 54, 28 50 Z', '#ffffff', '#e2e8f0', 2),
    P('M50 50 a 12 12 0 1 0 0.1 0 Z', '#fde047', '#f59e0b', 2) ]},
  { id: 'cherry', name: 'كرز', cat: 'طعام', vb: [100, 100], paths: [
    P('M40 70 a 12 12 0 1 0 0.1 0 Z', '#ef4444', '#b91c1c', 2), P('M64 74 a 12 12 0 1 0 0.1 0 Z', '#ef4444', '#b91c1c', 2),
    P('M40 60 C 46 40, 60 28, 70 24', null, '#15803d', 3), P('M64 64 C 66 44, 64 32, 70 24', null, '#15803d', 3),
    P('M70 24 C 80 20, 86 28, 78 32 Z', '#22c55e', '#15803d', 2) ]},

  // ---------------- مواصلات (إضافات) ----------------
  { id: 'train', name: 'قطار', cat: 'مواصلات', vb: [100, 100], paths: [
    P('M22 36 H66 V70 H22 Z', '#ef4444', '#b91c1c', 2), P('M66 48 H80 V70 H66 Z', '#3b82f6', '#1d4ed8', 2),
    P('M28 42 H44 V56 H28 Z', '#bae6fd', '#0284c7', 1), P('M52 26 H60 V36 H52 Z', '#475569', null, 0),
    P('M22 70 H82 V76 H22 Z', '#475569', '#1f2933', 1),
    P('M34 80 a 6 6 0 1 0 0.1 0 Z', '#1f2933', null, 0), P('M62 80 a 6 6 0 1 0 0.1 0 Z', '#1f2933', null, 0) ]},
  { id: 'truck', name: 'شاحنة', cat: 'مواصلات', vb: [100, 100], paths: [
    P('M12 40 H56 V68 H12 Z', '#22c55e', '#15803d', 2), P('M56 50 H74 L86 62 V68 H56 Z', '#3b82f6', '#1d4ed8', 2),
    P('M60 54 H72 L80 62 H60 Z', '#bae6fd', '#0284c7', 1),
    P('M28 78 a 7 7 0 1 0 0.1 0 Z', '#1f2933', null, 0), P('M70 78 a 7 7 0 1 0 0.1 0 Z', '#1f2933', null, 0) ]},
  { id: 'helicopter', name: 'مروحية', cat: 'مواصلات', vb: [100, 100], paths: [
    P('M18 28 H82', null, '#475569', 4), P('M50 28 V36', null, '#475569', 3),
    P('M30 40 C 30 36, 58 36, 62 44 L62 58 C 62 64, 36 64, 30 58 Z', '#ef4444', '#b91c1c', 2),
    P('M62 50 H86 V54 H66 Z', '#b91c1c', '#7f1d1d', 1), P('M82 44 V60', null, '#475569', 3),
    P('M36 44 H50 V56 H34 Z', '#bae6fd', '#0284c7', 1), P('M36 64 H58 V68 H36 Z', '#475569', null, 0) ]},
  { id: 'trafficlight', name: 'إشارة مرور', cat: 'مواصلات', vb: [100, 100], paths: [
    P('M38 16 H62 V82 H38 Z', '#1f2933', '#0f172a', 2), P('M50 82 V94', null, '#475569', 4),
    P('M50 30 a 7 7 0 1 0 0.1 0 Z', '#ef4444', null, 0), P('M50 49 a 7 7 0 1 0 0.1 0 Z', '#fde047', null, 0),
    P('M50 68 a 7 7 0 1 0 0.1 0 Z', '#22c55e', null, 0) ]},

  // ---------------- تقنية (إضافات) ----------------
  { id: 'monitor', name: 'شاشة', cat: 'تقنية', vb: [100, 100], paths: [
    P('M16 22 H84 V64 H16 Z', '#1f2933', '#0f172a', 2), P('M20 26 H80 V60 H20 Z', '#38bdf8', '#0284c7', 1),
    P('M44 64 H56 V74 H44 Z', '#94a3b8', null, 0), P('M34 74 H66 V80 H34 Z', '#475569', '#1f2933', 1) ]},
  { id: 'robot', name: 'روبوت', cat: 'تقنية', vb: [100, 100], paths: [
    P('M50 14 V22', null, '#475569', 2), P('M50 9 a 3 3 0 1 0 0 6 a 3 3 0 1 0 0 -6 Z', '#ef4444', null, 0), // Head Antenna
    P('M26 34 H30 V42 H26 Z', '#475569', null, 0), P('M70 34 H74 V42 H70 Z', '#475569', null, 0), // Ears
    P('M46 52 H54 V56 H46 Z', '#64748b', '#475569', 1.5), // Neck
    P('M30 24 H70 V52 H30 Z', '#cbd5e1', '#475569', 2), // Head
    P('M38 31 a 5 5 0 1 0 0 10 a 5 5 0 1 0 0 -10 Z', '#38bdf8', '#0284c7', 1.5), // Left Eye
    P('M62 31 a 5 5 0 1 0 0 10 a 5 5 0 1 0 0 -10 Z', '#38bdf8', '#0284c7', 1.5), // Right Eye
    P('M42 45 H58', null, '#475569', 2), // Mouth
    P('M24 62 H34', null, '#475569', 3), P('M21 59 a 3 3 0 1 0 0 6 a 3 3 0 1 0 0 -6 Z', '#cbd5e1', '#475569', 1.5), // Left Arm & Hand
    P('M66 62 H76', null, '#475569', 3), P('M76 59 a 3 3 0 1 0 0 6 a 3 3 0 1 0 0 -6 Z', '#cbd5e1', '#475569', 1.5), // Right Arm & Hand
    P('M34 56 H66 V84 H34 Z', '#94a3b8', '#475569', 2), // Body Chest
    P('M40 66 a 4 4 0 1 0 0 8 a 4 4 0 1 0 0 -8 Z', '#eab308', null, 0), // Yellow chest light
    P('M60 66 a 4 4 0 1 0 0 8 a 4 4 0 1 0 0 -8 Z', '#22c55e', null, 0), // Green chest light
    P('M44 72 H56 V78 H44 Z', '#1f2933', null, 0) // Button/Panel
  ]},
  { id: 'headphones', name: 'سماعات', cat: 'تقنية', vb: [100, 100], paths: [
    P('M24 56 C 24 28, 76 28, 76 56', null, '#1f2933', 5),
    P('M20 54 H32 V76 H20 Z', '#3b82f6', '#1d4ed8', 2), P('M68 54 H80 V76 H68 Z', '#3b82f6', '#1d4ed8', 2) ]},
  { id: 'printer', name: 'طابعة', cat: 'تقنية', vb: [100, 100], paths: [
    P('M30 22 H70 V40 H30 Z', '#ffffff', '#94a3b8', 2), P('M22 40 H78 V70 H22 Z', '#cbd5e1', '#475569', 2),
    P('M34 70 H66 V86 H34 Z', '#ffffff', '#94a3b8', 2),
    P('M64 48 a 2.5 2.5 0 1 0 0.1 0 Z', '#22c55e', null, 0), P('M30 56 H50', null, '#475569', 2) ]},

  // ---------------- طبيعة (إضافات) ----------------
  { id: 'cactus', name: 'صبار', cat: 'طبيعة', vb: [100, 100], paths: [
    P('M44 30 C 44 24, 56 24, 56 30 V78 H44 Z', '#22c55e', '#15803d', 2),
    P('M44 46 C 34 46, 30 40, 30 32 C 30 28, 36 28, 36 34 C 36 40, 40 42, 44 42 Z', '#22c55e', '#15803d', 2),
    P('M56 52 C 66 52, 70 46, 70 38 C 70 34, 64 34, 64 40 C 64 46, 60 48, 56 48 Z', '#22c55e', '#15803d', 2),
    P('M36 78 H64 V86 H36 Z', '#b45309', '#78350f', 2) ]},
  { id: 'mushroom', name: 'فطر', cat: 'طبيعة', vb: [100, 100], paths: [
    P('M22 50 C 22 26, 78 26, 78 50 C 78 56, 22 56, 22 50 Z', '#ef4444', '#b91c1c', 2),
    P('M40 56 H60 C 60 78, 40 78, 40 56 Z', '#fef3c7', '#d97706', 2),
    P('M36 40 a 4 4 0 1 0 0.1 0 Z', '#ffffff', null, 0), P('M54 36 a 5 5 0 1 0 0.1 0 Z', '#ffffff', null, 0), P('M64 44 a 4 4 0 1 0 0.1 0 Z', '#ffffff', null, 0) ]},
  { id: 'snowman', name: 'رجل ثلج', cat: 'طبيعة', vb: [100, 100], paths: [
    P('M50 56 a 22 22 0 1 0 0.1 0 Z', '#ffffff', '#cbd5e1', 2), P('M50 24 a 15 15 0 1 0 0.1 0 Z', '#ffffff', '#cbd5e1', 2),
    P('M30 24 H70 V28 H30 Z', '#1f2933', null, 0), P('M40 12 H60 V24 H40 Z', '#1f2933', null, 0),
    P('M44 36 a 2 2 0 1 0 0.1 0 Z', '#1f2933', null, 0), P('M56 36 a 2 2 0 1 0 0.1 0 Z', '#1f2933', null, 0),
    P('M50 40 L60 42 L50 44 Z', '#f97316', '#c2410c', 1),
    P('M50 70 a 2 2 0 1 0 0.1 0 Z', '#1f2933', null, 0), P('M50 82 a 2 2 0 1 0 0.1 0 Z', '#1f2933', null, 0) ]},
  { id: 'fire', name: 'نار', cat: 'طبيعة', vb: [100, 100], paths: [
    P('M50 10 C 64 30, 70 40, 68 56 C 66 76, 52 86, 40 80 C 28 74, 28 58, 38 50 C 36 60, 44 64, 46 56 C 48 44, 40 36, 50 10 Z', '#f97316', '#ea580c', 2),
    P('M52 40 C 60 52, 60 64, 52 72 C 44 76, 38 68, 42 60 C 44 66, 50 64, 50 58 C 50 50, 48 48, 52 40 Z', '#fde047', '#f59e0b', 1) ]},

  // ---------------- أعمال (إضافات) ----------------
  { id: 'clock', name: 'ساعة', cat: 'أعمال', vb: [100, 100], paths: [
    P('M50 14 a 36 36 0 1 0 0.1 0 Z', '#ffffff', '#475569', 3),
    P('M50 50 V26 M50 50 L66 58', null, '#1f2933', 3), P('M50 50 a 2.5 2.5 0 1 0 0.1 0 Z', '#ef4444', null, 0),
    P('M50 20 V24 M50 76 V80 M20 50 H24 M76 50 H80', null, '#475569', 2) ]},
  { id: 'calendar', name: 'تقويم', cat: 'أعمال', vb: [100, 100], paths: [
    P('M18 24 H82 V82 H18 Z', '#ffffff', '#475569', 2), P('M18 24 H82 V38 H18 Z', '#ef4444', '#b91c1c', 2),
    P('M32 16 V30 M68 16 V30', null, '#475569', 4),
    P('M28 48 H40 M48 48 H60 M68 48 H80 M28 62 H40 M48 62 H60 M68 62 H80', null, '#94a3b8', 2) ]},
  { id: 'money', name: 'نقود', cat: 'أعمال', vb: [100, 100], paths: [
    P('M14 34 H86 V70 H14 Z', '#22c55e', '#15803d', 2), P('M50 52 a 13 13 0 1 0 0.1 0 Z', '#ffffff', '#15803d', 1),
    P('M50 44 V60 M46 48 H54 M46 56 H54', null, '#15803d', 2),
    P('M24 44 a 3 3 0 1 0 0.1 0 Z', '#bbf7d0', null, 0), P('M76 60 a 3 3 0 1 0 0.1 0 Z', '#bbf7d0', null, 0) ]},

  // ---------------- تعليم (إضافات) ----------------
  { id: 'medal', name: 'ميدالية', cat: 'تعليم', vb: [100, 100], paths: [
    P('M38 16 L48 52 L40 52 L30 16 Z', '#3b82f6', '#1d4ed8', 2), P('M62 16 L52 52 L60 52 L70 16 Z', '#ef4444', '#b91c1c', 2),
    P('M50 60 a 20 20 0 1 0 0.1 0 Z', '#fbbf24', '#d97706', 2),
    P('M50 70 L54 78 L62 78 L56 84 L58 92 L50 87 L42 92 L44 84 L38 78 L46 78 Z', '#fde047', '#f59e0b', 1) ]},
  { id: 'paintbrush', name: 'فرشاة', cat: 'تعليم', vb: [100, 100], paths: [
    P('M64 20 L80 36 L48 68 L32 52 Z', '#fbbf24', '#ca8a04', 2),
    P('M32 52 L48 68 L36 80 C 28 84, 16 72, 20 64 Z', '#a855f7', '#7e22ce', 2),
    P('M64 20 L80 36 L74 42 L58 26 Z', '#94a3b8', '#475569', 1) ]},
  { id: 'microscope', name: 'مجهر', cat: 'تعليم', vb: [100, 100], paths: [
    P('M30 84 H70 V90 H30 Z', '#475569', '#1f2933', 2), P('M44 84 V60 C 44 44, 64 44, 64 60', null, '#3b82f6', 4),
    P('M58 30 H66 V52 H58 Z', '#1f2933', '#0f172a', 2), P('M56 24 H68 V32 H56 Z', '#475569', null, 0),
    P('M48 64 H72 V68 H48 Z', '#94a3b8', '#475569', 1), P('M58 68 a 3 3 0 1 0 0.1 0 Z', '#38bdf8', null, 0) ]},

  // ---------------- طقس (إضافات) ----------------
  { id: 'umbrella', name: 'مظلة', cat: 'طقس', vb: [100, 100], paths: [
    P('M16 52 C 16 26, 84 26, 84 52 C 72 44, 60 44, 50 52 C 40 44, 28 44, 16 52 Z', '#ef4444', '#b91c1c', 2),
    P('M50 52 V80 C 50 88, 40 88, 40 82', null, '#475569', 3), P('M50 26 V20', null, '#475569', 2) ]},
  { id: 'tornado', name: 'إعصار', cat: 'طقس', vb: [100, 100], paths: [
    P('M20 24 H80 M26 36 H74 M32 48 H68 M38 60 H62 M44 72 H56', null, '#94a3b8', 5),
    P('M50 72 C 48 82, 52 88, 48 92', null, '#94a3b8', 4) ]},
  { id: 'thermometer', name: 'حرارة', cat: 'طقس', vb: [100, 100], paths: [
    P('M44 18 C 44 12, 56 12, 56 18 V64 C 64 70, 64 82, 50 84 C 36 82, 36 70, 44 64 Z', '#ffffff', '#475569', 2),
    P('M50 76 a 9 9 0 1 0 0.1 0 Z', '#ef4444', null, 0), P('M47 36 H53 V76 H47 Z', '#ef4444', null, 0),
    P('M58 28 H64 M58 38 H64 M58 48 H64', null, '#475569', 2) ]},

  // ---------------- تواصل (إضافات) ----------------
  { id: 'microphone', name: 'ميكروفون', cat: 'تواصل', vb: [100, 100], paths: [
    P('M40 16 H60 C 64 16, 64 20, 64 24 V44 C 64 52, 36 52, 36 44 V24 C 36 20, 36 16, 40 16 Z', '#475569', '#1f2933', 2),
    P('M30 44 C 30 60, 70 60, 70 44', null, '#3b82f6', 3), P('M50 60 V78', null, '#475569', 4),
    P('M36 84 H64', null, '#475569', 4), P('M42 28 H58 M42 36 H58', null, '#94a3b8', 1.5) ]},
  { id: 'share', name: 'مشاركة', cat: 'تواصل', vb: [100, 100], paths: [
    P('M72 24 a 10 10 0 1 0 0.1 0 Z', '#3b82f6', '#1d4ed8', 2), P('M28 50 a 10 10 0 1 0 0.1 0 Z', '#3b82f6', '#1d4ed8', 2),
    P('M72 66 a 10 10 0 1 0 0.1 0 Z', '#3b82f6', '#1d4ed8', 2), P('M38 55 L62 38 M38 65 L62 71', null, '#475569', 3) ]},
  { id: 'video', name: 'فيديو', cat: 'تواصل', vb: [100, 100], paths: [
    P('M18 32 H62 V68 H18 Z', '#1f2933', '#0f172a', 2), P('M62 44 L84 32 V68 L62 56 Z', '#475569', '#1f2933', 2),
    P('M30 44 L46 50 L30 56 Z', '#ffffff', null, 0) ]},

  // ---------------- أسهم (إضافات) ----------------
  { id: 'arrow-down', name: 'سهم أسفل', cat: 'أسهم', vb: [100, 100], paths: [
    P('M50 14 V82', null, '#ef4444', 7), P('M30 62 L50 84 L70 62', null, '#ef4444', 7) ]},
  { id: 'arrow-left', name: 'سهم يسار', cat: 'أسهم', vb: [100, 100], paths: [
    P('M86 50 H22', null, '#3b82f6', 7), P('M42 30 L20 50 L42 70', null, '#3b82f6', 7) ]},
];

export function getAsset(id) {
  return LIBRARY.find((a) => a.id === id);
}
