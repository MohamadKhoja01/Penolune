// Curated catalog of FREE Microsoft Edge neural voices (the same zero-cost service the app already
// uses — no key, no account). Names are the official Edge "read aloud" voice ShortNames, verified
// against the service's public voice list; every locale speaks the written text natively, so an
// Arabic script can be narrated in a Saudi, Egyptian, Syrian… voice, male or female.
// Kept free of browser/UI imports so it is unit-testable and shareable.

// `top: true` marks the PREMIUM voices — the newer-generation neural models that actually sound
// human. Edge's regional Arabic voices (Syrian, Yemeni, Libyan…) come from an older model
// generation and sound noticeably robotic, so they stay AVAILABLE for manual choice but the
// automatic/random narrator is drawn from the top tier only.
export const VOICE_CATALOG = {
  ar: [
    { locale: 'ar-SA', name: 'HamedNeural',    gender: 'm', label: 'حامد — السعودية', top: true },
    { locale: 'ar-SA', name: 'ZariyahNeural',  gender: 'f', label: 'زارية — السعودية', top: true },
    { locale: 'ar-EG', name: 'ShakirNeural',   gender: 'm', label: 'شاكر — مصر', top: true },
    { locale: 'ar-EG', name: 'SalmaNeural',    gender: 'f', label: 'سلمى — مصر', top: true },
    { locale: 'ar-SY', name: 'LaithNeural',    gender: 'm', label: 'ليث — سوريا', rate: '-12%', pitch: '-1Hz' },
    { locale: 'ar-SY', name: 'AmanyNeural',    gender: 'f', label: 'أماني — سوريا', rate: '-10%', pitch: '+0.5Hz' },
    { locale: 'ar-AE', name: 'HamdanNeural',   gender: 'm', label: 'حمدان — الإمارات', top: true },
    { locale: 'ar-AE', name: 'FatimaNeural',   gender: 'f', label: 'فاطمة — الإمارات', top: true },
    { locale: 'ar-JO', name: 'TaimNeural',     gender: 'm', label: 'تيم — الأردن', rate: '-8%', pitch: '+0Hz' },
    { locale: 'ar-JO', name: 'SanaNeural',     gender: 'f', label: 'سناء — الأردن', rate: '-6%', pitch: '+0Hz' },
    { locale: 'ar-LB', name: 'RamiNeural',     gender: 'm', label: 'رامي — لبنان', rate: '-8%', pitch: '+0Hz' },
    { locale: 'ar-LB', name: 'LaylaNeural',    gender: 'f', label: 'ليلى — لبنان', rate: '-6%', pitch: '+0Hz' },
    { locale: 'ar-IQ', name: 'BasselNeural',   gender: 'm', label: 'باسل — العراق', rate: '-8%', pitch: '+0Hz' },
    { locale: 'ar-IQ', name: 'RanaNeural',     gender: 'f', label: 'رنا — العراق', rate: '-6%', pitch: '+0Hz' },
    { locale: 'ar-KW', name: 'FahedNeural',    gender: 'm', label: 'فهد — الكويت' },
    { locale: 'ar-KW', name: 'NouraNeural',    gender: 'f', label: 'نورة — الكويت' },
    { locale: 'ar-QA', name: 'MoazNeural',     gender: 'm', label: 'معاذ — قطر' },
    { locale: 'ar-QA', name: 'AmalNeural',     gender: 'f', label: 'أمل — قطر' },
    { locale: 'ar-BH', name: 'AliNeural',      gender: 'm', label: 'علي — البحرين' },
    { locale: 'ar-BH', name: 'LailaNeural',    gender: 'f', label: 'ليلى — البحرين' },
    { locale: 'ar-OM', name: 'AbdullahNeural', gender: 'm', label: 'عبدالله — عُمان' },
    { locale: 'ar-OM', name: 'AyshaNeural',    gender: 'f', label: 'عائشة — عُمان' },
    { locale: 'ar-YE', name: 'SalehNeural',    gender: 'm', label: 'صالح — اليمن', rate: '-10%', pitch: '-1Hz' },
    { locale: 'ar-YE', name: 'MaryamNeural',   gender: 'f', label: 'مريم — اليمن', rate: '-8%', pitch: '+0Hz' },
    { locale: 'ar-MA', name: 'JamalNeural',    gender: 'm', label: 'جمال — المغرب' },
    { locale: 'ar-MA', name: 'MounaNeural',    gender: 'f', label: 'منى — المغرب' },
    { locale: 'ar-DZ', name: 'IsmaelNeural',   gender: 'm', label: 'إسماعيل — الجزائر' },
    { locale: 'ar-DZ', name: 'AminaNeural',    gender: 'f', label: 'أمينة — الجزائر' },
    { locale: 'ar-TN', name: 'HediNeural',     gender: 'm', label: 'هادي — تونس' },
    { locale: 'ar-TN', name: 'ReemNeural',     gender: 'f', label: 'ريم — تونس' },
    { locale: 'ar-LY', name: 'OmarNeural',     gender: 'm', label: 'عمر — ليبيا', rate: '-10%', pitch: '-1Hz' },
    { locale: 'ar-LY', name: 'ImanNeural',     gender: 'f', label: 'إيمان — ليبيا', rate: '-8%', pitch: '+0Hz' },
  ],
  en: [
    { locale: 'en-US', name: 'GuyNeural',         gender: 'm', label: 'Guy — US', top: true },
    { locale: 'en-US', name: 'AriaNeural',        gender: 'f', label: 'Aria — US', top: true },
    { locale: 'en-US', name: 'ChristopherNeural', gender: 'm', label: 'Christopher — US', top: true },
    { locale: 'en-US', name: 'JennyNeural',       gender: 'f', label: 'Jenny — US', top: true },
    { locale: 'en-US', name: 'EricNeural',        gender: 'm', label: 'Eric — US', top: true },
    { locale: 'en-US', name: 'MichelleNeural',    gender: 'f', label: 'Michelle — US', top: true },
    { locale: 'en-US', name: 'RogerNeural',       gender: 'm', label: 'Roger — US' },
    { locale: 'en-US', name: 'SteffanNeural',     gender: 'm', label: 'Steffan — US' },
    { locale: 'en-GB', name: 'RyanNeural',        gender: 'm', label: 'Ryan — UK', top: true },
    { locale: 'en-GB', name: 'SoniaNeural',       gender: 'f', label: 'Sonia — UK', top: true },
    { locale: 'en-GB', name: 'ThomasNeural',      gender: 'm', label: 'Thomas — UK' },
    { locale: 'en-GB', name: 'LibbyNeural',       gender: 'f', label: 'Libby — UK' },
    { locale: 'en-AU', name: 'WilliamNeural',     gender: 'm', label: 'William — Australia', top: true },
    { locale: 'en-AU', name: 'NatashaNeural',     gender: 'f', label: 'Natasha — Australia', top: true },
    { locale: 'en-CA', name: 'LiamNeural',        gender: 'm', label: 'Liam — Canada' },
    { locale: 'en-CA', name: 'ClaraNeural',       gender: 'f', label: 'Clara — Canada' },
    { locale: 'en-IE', name: 'ConnorNeural',      gender: 'm', label: 'Connor — Ireland' },
    { locale: 'en-IE', name: 'EmilyNeural',       gender: 'f', label: 'Emily — Ireland' },
    { locale: 'en-IN', name: 'PrabhatNeural',     gender: 'm', label: 'Prabhat — India' },
    { locale: 'en-IN', name: 'NeerjaNeural',      gender: 'f', label: 'Neerja — India' },
  ],
  tr: [
    { locale: 'tr-TR', name: 'AhmetNeural', gender: 'm', label: 'Ahmet — Türkiye', top: true },
    { locale: 'tr-TR', name: 'EmelNeural',  gender: 'f', label: 'Emel — Türkiye', top: true },
  ],
};

export const voiceId = (v) => `${v.locale}:${v.name}`;

export function voicesForLang(lang) {
  return VOICE_CATALOG[lang] || VOICE_CATALOG.en;
}

// Resolve which narrator to use for a whole video. `savedId` is the user's saved choice
// ('' / 'random' / 'locale:Name'). A saved voice is honored only when it belongs to the video's
// language — a video is narrated in ITS language, so an Arabic voice saved earlier must not be
// forced onto an English script. In every other case (no choice, 'random', or a mismatch) a
// random voice of the right language is drawn from the FULL catalog — natural randomness across
// every dialect — called ONCE per video so the narrator stays consistent across all scenes.
// (`top` remains a UI hint marking the standout voices; it does not gate the random pool.)
export function resolveVoice(lang, savedId, rng = Math.random) {
  const list = voicesForLang(lang);
  if (savedId && savedId !== 'random') {
    const v = list.find((v) => voiceId(v) === savedId);
    if (v) return v;
  }
  return list[Math.floor(rng() * list.length)];
}
