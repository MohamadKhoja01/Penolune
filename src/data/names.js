// Turns a raw icon id name (e.g. "person-standing-light", "automobile") into a tidy
// Arabic label. Unknown words fall back to the cleaned word; if nothing maps, a generic
// label is used. Keeps element names readable in the timeline/properties.

const WORDS = {
  // people
  man: 'رجل', woman: 'امرأة', person: 'شخص', people: 'أشخاص', baby: 'طفل', boy: 'ولد', girl: 'فتاة',
  family: 'عائلة', child: 'طفل', kid: 'طفل', user: 'مستخدم', users: 'مستخدمون', account: 'حساب',
  worker: 'عامل', cook: 'طبّاخ', chef: 'طاهٍ', doctor: 'طبيب', nurse: 'ممرّضة', teacher: 'معلّم',
  student: 'طالب', police: 'شرطي', officer: 'ضابط', king: 'ملك', queen: 'ملكة', prince: 'أمير',
  guard: 'حارس', farmer: 'مزارع', pilot: 'طيّار', judge: 'قاضٍ', singer: 'مغنٍّ', artist: 'فنّان',
  standing: 'واقف', walking: 'يمشي', running: 'يجري', dancing: 'يرقص', sitting: 'جالس', jumping: 'يقفز',
  gesture: 'إيماءة', hand: 'يد', writing: 'كتابة', face: 'وجه', head: 'رأس', body: 'جسم',
  // expressions
  smile: 'ابتسامة', smiling: 'مبتسم', happy: 'سعيد', sad: 'حزين', angry: 'غاضب', crying: 'يبكي',
  laughing: 'يضحك', love: 'حب', kiss: 'قبلة', wink: 'غمزة', cool: 'رائع', surprised: 'متفاجئ',
  // animals
  cat: 'قطة', dog: 'كلب', puppy: 'جرو', bird: 'طائر', fish: 'سمكة', lion: 'أسد', tiger: 'نمر',
  horse: 'حصان', cow: 'بقرة', pig: 'خنزير', sheep: 'خروف', goat: 'ماعز', frog: 'ضفدع', monkey: 'قرد',
  elephant: 'فيل', rabbit: 'أرنب', bear: 'دب', panda: 'باندا', fox: 'ثعلب', wolf: 'ذئب', deer: 'غزال',
  snake: 'ثعبان', turtle: 'سلحفاة', butterfly: 'فراشة', bee: 'نحلة', bug: 'حشرة', ant: 'نملة',
  spider: 'عنكبوت', chicken: 'دجاجة', rooster: 'ديك', duck: 'بطة', owl: 'بومة', eagle: 'نسر',
  penguin: 'بطريق', dolphin: 'دلفين', whale: 'حوت', shark: 'قرش', octopus: 'أخطبوط', crab: 'سلطعون',
  dragon: 'تنين', dinosaur: 'ديناصور', snail: 'حلزون', unicorn: 'يونيكورن', mouse: 'فأر', cute: 'لطيف',
  // food
  apple: 'تفاحة', banana: 'موزة', orange: 'برتقالة', grape: 'عنب', grapes: 'عنب', strawberry: 'فراولة',
  watermelon: 'بطيخ', lemon: 'ليمون', cherry: 'كرز', peach: 'خوخ', pineapple: 'أناناس', mango: 'مانجو',
  fruit: 'فاكهة', vegetable: 'خضار', pizza: 'بيتزا', burger: 'برغر', hamburger: 'برغر', hotdog: 'هوت دوغ',
  fries: 'بطاطس', bread: 'خبز', cheese: 'جبن', egg: 'بيضة', meat: 'لحم', cake: 'كعكة', cookie: 'بسكويت',
  donut: 'دونات', candy: 'حلوى', chocolate: 'شوكولاتة', icecream: 'آيس كريم', cream: 'كريمة',
  coffee: 'قهوة', tea: 'شاي', milk: 'حليب', drink: 'مشروب', juice: 'عصير', salad: 'سلطة', corn: 'ذرة',
  carrot: 'جزرة', tomato: 'طماطم', sushi: 'سوشي', noodles: 'نودلز', rice: 'أرز', soup: 'حساء', taco: 'تاكو',
  // nature / weather
  tree: 'شجرة', plant: 'نبتة', flower: 'زهرة', rose: 'وردة', leaf: 'ورقة', grass: 'عشب', cactus: 'صبّار',
  mountain: 'جبل', volcano: 'بركان', sun: 'شمس', moon: 'قمر', star: 'نجمة', cloud: 'سحابة', rain: 'مطر',
  snow: 'ثلج', snowflake: 'ندفة', rainbow: 'قوس قزح', fire: 'نار', flame: 'لهب', water: 'ماء',
  drop: 'قطرة', droplet: 'قطرة', wave: 'موجة', bolt: 'برق', lightning: 'برق', thunderstorm: 'عاصفة',
  weather: 'طقس', wind: 'رياح', tornado: 'إعصار', earth: 'أرض', world: 'عالم', globe: 'كرة أرضية',
  planet: 'كوكب', comet: 'مذنّب', // objects
  phone: 'هاتف', mobile: 'جوال', smartphone: 'هاتف', computer: 'حاسوب', laptop: 'حاسوب', desktop: 'حاسوب',
  camera: 'كاميرا', video: 'فيديو', tv: 'تلفاز', television: 'تلفاز', clock: 'ساعة', watch: 'ساعة',
  time: 'وقت', calendar: 'تقويم', book: 'كتاب', books: 'كتب', notebook: 'دفتر', pencil: 'قلم رصاص',
  pen: 'قلم', paper: 'ورقة', bag: 'حقيبة', briefcase: 'حقيبة عمل', gift: 'هدية', box: 'صندوق',
  key: 'مفتاح', lock: 'قفل', unlock: 'مفتوح', bell: 'جرس', mail: 'بريد', envelope: 'ظرف',
  message: 'رسالة', chat: 'محادثة', comment: 'تعليق', heart: 'قلب', crown: 'تاج', ring: 'خاتم',
  diamond: 'ماسة', gem: 'جوهرة', coin: 'عملة', money: 'مال', cash: 'نقود', dollar: 'دولار',
  card: 'بطاقة', wallet: 'محفظة', cart: 'عربة تسوّق', shop: 'متجر', store: 'متجر', trophy: 'كأس',
  medal: 'ميدالية', award: 'جائزة', flag: 'علم', balloon: 'بالون', umbrella: 'مظلّة', glasses: 'نظّارة',
  hat: 'قبّعة', shirt: 'قميص', shoe: 'حذاء', dress: 'فستان', crown2: 'تاج', ball: 'كرة', game: 'لعبة',
  controller: 'يد تحكّم', dice: 'نرد', puzzle: 'أحجية', music: 'موسيقى', note: 'نوتة', guitar: 'جيتار',
  piano: 'بيانو', drum: 'طبل', microphone: 'ميكروفون', headphones: 'سمّاعة', speaker: 'مكبّر',
  settings: 'إعدادات', gear: 'ترس', tool: 'أداة', tools: 'أدوات', hammer: 'مطرقة', wrench: 'مفتاح ربط',
  screwdriver: 'مفك', wifi: 'واي فاي', battery: 'بطارية', bulb: 'مصباح', light: 'ضوء', idea: 'فكرة',
  lamp: 'مصباح', plug: 'قابس', robot: 'روبوت', atom: 'ذرة', magnet: 'مغناطيس', rocket: 'صاروخ',
  shield: 'درع', search: 'بحث', home: 'منزل', house: 'منزل', building: 'مبنى', school: 'مدرسة',
  hospital: 'مستشفى', bank: 'بنك', church: 'كنيسة', mosque: 'مسجد', castle: 'قلعة', tent: 'خيمة',
  door: 'باب', window: 'نافذة', chair: 'كرسي', table: 'طاولة', bed: 'سرير', sofa: 'أريكة',
  // transport
  car: 'سيارة', automobile: 'سيارة', truck: 'شاحنة', bus: 'حافلة', taxi: 'تاكسي', bike: 'دراجة',
  bicycle: 'دراجة', motorcycle: 'دراجة نارية', scooter: 'سكوتر', plane: 'طائرة', airplane: 'طائرة',
  helicopter: 'مروحية', ship: 'سفينة', boat: 'قارب', train: 'قطار', tram: 'ترام', anchor: 'مرساة',
  // sports
  football: 'كرة قدم', soccer: 'كرة قدم', basketball: 'كرة سلة', tennis: 'تنس', baseball: 'بيسبول',
  golf: 'غولف', swimming: 'سباحة', cycling: 'دراجة', yoga: 'يوغا', gym: 'نادٍ', dumbbell: 'دمبل',
  target: 'هدف', player: 'لاعب', sport: 'رياضة',
  // ui / symbols
  check: 'صح', cross: 'خطأ', plus: 'زائد', minus: 'ناقص', arrow: 'سهم', up: 'أعلى', down: 'أسفل',
  back: 'رجوع', forward: 'تقديم', play: 'تشغيل', pause: 'إيقاف مؤقّت', stop: 'إيقاف', circle: 'دائرة',
  square: 'مربع', triangle: 'مثلث', hexagon: 'سداسي', like: 'إعجاب', thumb: 'إبهام', location: 'موقع',
  pin: 'دبوس', map: 'خريطة', eye: 'عين', trash: 'سلة', delete: 'حذف', edit: 'تعديل', save: 'حفظ',
  download: 'تنزيل', upload: 'رفع', share: 'مشاركة', link: 'رابط', folder: 'مجلد', file: 'ملف',
  image: 'صورة', photo: 'صورة', picture: 'صورة', print: 'طباعة', menu: 'قائمة', filter: 'تصفية',
  chart: 'مخطط', graph: 'رسم بياني', dashboard: 'لوحة تحكّم', list: 'قائمة', grid: 'شبكة',
  info: 'معلومات', warning: 'تحذير', error: 'خطأ', bookmark: 'علامة', tag: 'وسم', label: 'لصاقة',
  profile: 'ملف شخصي', group: 'مجموعة', team: 'فريق', call: 'اتصال', email: 'بريد', inbox: 'وارد',
  send: 'إرسال', reply: 'ردّ', notification: 'إشعار', star: 'نجمة', bell2: 'جرس', contact: 'جهة اتصال',
  // medical
  medical: 'طبّي', health: 'صحة', pill: 'حبة', medicine: 'دواء', ambulance: 'إسعاف', syringe: 'حقنة',
  vaccine: 'لقاح', stethoscope: 'سمّاعة طبيب', bandage: 'ضمادة', mask: 'كمامة', dna: 'حمض نووي',
  brain: 'دماغ', tooth: 'سن', bone: 'عظمة', virus: 'فيروس', heartbeat: 'نبض',
};

// words to drop (icon-set style / skin-tone / size noise)
const NOISE = new Set([
  'light', 'dark', 'medium', 'skin', 'tone', 'flat', 'regular', 'filled', 'fill', 'outline',
  'bold', 'thin', 'duotone', 'line', 'sharp', 'remix', 'solid', 'twotone', 'two', 'v1', 'v2',
  'icon', 'left', 'right', 'of', 'and', 'the', 'with', 'a', 'alt', 'rounded', 'square2',
  '16', '20', '24', '28', '32', '40', '48', '1', '2', '3',
  // color adjectives — drop for cleaner names
  'red', 'blue', 'green', 'yellow', 'orange', 'purple', 'pink', 'black', 'white', 'gray',
  'grey', 'brown', 'gold', 'silver',
]);

export function translateName(raw) {
  if (!raw) return 'رسمة';
  const words = String(raw).toLowerCase().replace(/[_:]/g, ' ').split(/[\s-]+/).filter(Boolean);
  const kept = [];
  for (const w of words) {
    if (NOISE.has(w)) continue;
    kept.push(WORDS[w] || w);
  }
  const out = kept.join(' ').trim();
  return out || 'رسمة';
}
