// Online icon library powered by the Iconify API (200,000+ icons from 150+ open sets,
// CORS-enabled, free). Icons are searched on demand, fetched as SVG, flattened to our
// drawable path model, and cached. Colorful sets give characters/emoji; line sets give
// clean whiteboard-style icons.
import { parseSVG } from '../engine/svgImport.js';
import { loadIndex, saveIndex } from '../engine/db.js';
import { translateArabicIcon, hasArabic } from './arDict.js';

const API = 'https://api.iconify.design';

// Colorful character/emoji/illustration sets, and clean monochrome line sets. Order = priority:
// when two sets contain the same icon name, the earlier set's version wins de-duplication, so the
// cleanest / most whiteboard-friendly styles are listed first. Together these expose ~230,000 raw
// icons (~141,000 after removing cross-set look-alikes) — essentially every high-quality open set
// on Iconify, excluding brand/app-logo packs that add noise rather than drawings.
export const COLOR_PREFIXES = [
  // Vivid full-colour emoji — the PRIMARY drawings; they lead the grid and win de-duplication.
  'fluent-emoji-flat', 'twemoji', 'noto', 'openmoji', 'emojione', 'fxemoji', 'fluent-emoji',
  'noto-v1', 'emojione-v1', 'streamline-emojis',
  // Colourful illustration / flat-multicolour sets (still lively, come right after the emoji).
  'icon-park', 'fluent-color', 'flat-color-icons', 'streamline-color', 'streamline-plump-color',
  'streamline-flex-color', 'streamline-sharp-color', 'streamline-ultimate-color', 'streamline-freehand-color',
  'streamline-cyber-color', 'streamline-kameleon-color', 'streamline-stickies-color', 'meteocons', 'marketeq', 'glyphs-poly',
  // Country flags (colourful and legitimate).
  'circle-flags', 'flag', 'flagpack',
  // Brand / app / dev logos LAST — kept browsable but never dominate the grid or beat a real object
  // in de-dup (this is why a black wireframe "package" logo was surfacing among the emoji).
  'logos', 'devicon', 'skill-icons', 'vscode-icons', 'material-icon-theme', 'catppuccin', 'gcp', 'cryptocurrency-color',
];
// Strictly monochrome sets only, so the "بلا ألوان" section never shows colored icons.
export const LINE_PREFIXES = [
  'tabler', 'lucide', 'mdi', 'material-symbols', 'ph', 'solar', 'iconoir', 'humbleicons',
  'fluent', 'ic', 'game-icons', 'hugeicons', 'boxicons', 'mingcute', 'ri', 'streamline', 'icon-park-outline',
  'mynaui', 'carbon', 'tdesign', 'bi', 'healthicons', 'fa7-solid', 'streamline-ultimate', 'icon-park-solid',
  'icon-park-twotone', 'iconamoon', 'fluent-mdl2', 'la', 'lets-icons', 'streamline-sharp', 'streamline-flex',
  'streamline-plump', 'ion', 'famicons', 'fa6-solid', 'fa6-regular', 'uil', 'teenyicons', 'clarity', 'jam',
  'heroicons', 'octicon', 'majesticons', 'gg', 'codicon', 'pajamas', 'radix-icons', 'prime', 'system-uicons',
  'pixelarticons', 'basil', 'akar-icons', 'eva', 'circum', 'gravity-ui', 'wi', 'whh', 'glyphs', 'ix',
  'emojione-monotone', 'fluent-emoji-high-contrast', 'material-symbols-light', 'feather', 'mage', 'memory',
  'mi', 'typcn', 'ei', 'zondicons', 'bx',
];

// Quick-browse categories (each runs a search) so users can explore without typing.
// Single concrete keywords return the most results on Iconify (multi-word = AND/narrower).
// NOTE: we deliberately do NOT hard-code per-category counts. Iconify's live results — and how
// many survive our de-duplication — vary, so any baked-in number is wrong (it claimed e.g. 168
// for a category that actually yields 6). The UI shows the REAL count after a category loads.

export const BROWSE = {
  // every keyword below returns plenty of results — no empty categories.
  color: {
    'الكل': '*', 'شخصيات': 'man', 'نساء': 'woman', 'أطفال': 'baby', 'عائلة': 'family', 'يمشي': 'person walking',
    'يجري': 'person running', 'يرقص': 'dancing', 'واقف': 'person standing', 'مهن': 'man cook', 'وجوه': 'face',
    'إيماءات': 'gesture', 'قلوب': 'heart', 'قطط': 'cat', 'كلاب': 'dog', 'أسماك': 'fish', 'طيور': 'bird', 'حيوانات': 'animal',
    'طعام': 'food', 'فواكه': 'apple', 'أشجار': 'tree', 'زهور': 'flower', 'شمس': 'sun', 'قمر': 'moon',
    'طقس': 'cloud', 'سيارات': 'car', 'طائرات': 'plane', 'رياضة': 'ball', 'موسيقى': 'music', 'كاميرا': 'camera',
    'هواتف': 'phone', 'ساعات': 'clock', 'كتب': 'book', 'نجوم': 'star', 'تيجان': 'crown', 'أعلام': 'flag',
    'مباني': 'building', 'كرات': 'ball', 'حفلة': 'party', 'مكتب': 'office', 'أيدي': 'hand', 'جواهر': 'gem',
    'نباتات': 'plant', 'بحر': 'sea', 'مشروبات': 'drink', 'حشرات': 'insect', 'فضاء': 'space', 'ملابس': 'clothing',
  },
  line: {
    'الكل': '*', 'واجهة': 'home', 'أشخاص': 'user', 'أسهم': 'arrow', 'مخططات': 'chart', 'قلوب': 'heart',
    'كتب': 'book', 'سيارات': 'car', 'طقس': 'cloud', 'نجوم': 'star', 'هواتف': 'phone', 'طبيعة': 'tree',
    'حماية': 'shield', 'تسوّق': 'cart', 'بريد': 'mail', 'موسيقى': 'music', 'إعدادات': 'settings', 'طعام': 'food',
    'طبّي': 'medical', 'عمل': 'briefcase', 'مال': 'money', 'ألعاب': 'game', 'أدوات': 'tool', 'شبكة': 'wifi',
    'وقت': 'clock', 'كاميرا': 'camera', 'بحث': 'search', 'تقويم': 'calendar',
    'أعمال': 'business', 'صحة': 'health', 'تعليم': 'education', 'إعلام': 'media', 'مالية': 'finance', 'علوم': 'science',
    'رياضة': 'sport', 'ملفات': 'file', 'تحرير': 'edit', 'مستخدم': 'user', 'أجهزة': 'device', 'قفل': 'lock',
    'خرائط': 'map', 'سهم يمين': 'arrow-right', 'تحميل': 'download', 'مشاركة': 'share',
  },
};

// ── Rich keyword map per browse category ────────────────────────────────────────────────────
// Each label maps to a list of name tokens. An icon belongs to the category when its NAME
// contains any token as a dash-separated word; a trailing '*' makes the token a prefix
// (e.g. 'magnif*' → magnifying-glass). Matching runs LOCALLY over the full downloaded sets, so
// categories return everything the sets actually contain — hundreds of icons instead of the
// handful the remote keyword search used to surface.
const KEYWORDS = {
  color: {
    'شخصيات': ['man', 'woman', 'person', 'people', 'boy', 'girl', 'child', 'baby', 'adult', 'elf', 'mage', 'vampire', 'zombie', 'genie', 'fairy', 'superhero', 'supervillain', 'mrs-claus', 'santa'],
    'نساء': ['woman', 'girl', 'princess', 'bride', 'mermaid', 'pregnant'],
    'أطفال': ['baby', 'child', 'boy', 'girl', 'kid'],
    'عائلة': ['family', 'couple', 'people-holding-hands', 'kiss'],
    'يمشي': ['walking', 'walk'],
    'يجري': ['running', 'runner', 'run'],
    'يرقص': ['dancing', 'dancer', 'dance'],
    'واقف': ['standing'],
    'مهن': ['teacher', 'student', 'cook', 'chef', 'farmer', 'firefighter', 'police', 'pilot', 'scientist', 'singer', 'mechanic', 'office-worker', 'technologist', 'judge', 'artist', 'astronaut', 'health-worker', 'doctor', 'nurse', 'detective', 'guard', 'construction-worker', 'factory-worker', 'worker'],
    'وجوه': ['face', 'grin*', 'smil*', 'frown*', 'cry*', 'angry', 'wink*', 'laugh*', 'kiss*', 'zany', 'yawn*', 'sleep*', 'shush*', 'smirk*', 'pout*', 'rage', 'weary', 'worried', 'astonished', 'flushed', 'anguished', 'confounded', 'confused', 'disappointed', 'dizzy', 'drooling', 'expressionless', 'fearful', 'grimacing', 'hushed', 'nauseated', 'neutral', 'pensive', 'persevering', 'pleading', 'relieved', 'sneezing', 'thinking', 'tired', 'unamused', 'monocle', 'halo', 'horns', 'sunglasses', 'star-struck'],
    'إيماءات': ['hand', 'hands', 'finger*', 'fist', 'clap*', 'thumbs', 'wave', 'waving', 'ok-hand', 'point*', 'palm*', 'pinch*', 'vulcan', 'crossed-fingers', 'folded-hands', 'handshake', 'muscle', 'biceps', 'nail-polish', 'victory'],
    'قلوب': ['heart', 'hearts', 'cupid'],
    'قطط': ['cat', 'kitten', 'tiger', 'lion', 'leopard'],
    'كلاب': ['dog', 'poodle', 'puppy', 'wolf', 'fox', 'guide-dog', 'service-dog'],
    'أسماك': ['fish', 'shark', 'whale', 'dolphin', 'octopus', 'squid', 'crab', 'lobster', 'shrimp', 'oyster', 'blowfish', 'seal'],
    'طيور': ['bird', 'chicken', 'rooster', 'chick', 'eagle', 'duck', 'swan', 'owl', 'dove', 'penguin', 'parrot', 'flamingo', 'peacock', 'turkey', 'dodo', 'feather'],
    'حيوانات': ['bear', 'panda', 'koala', 'monkey', 'gorilla', 'orangutan', 'elephant', 'giraffe', 'zebra', 'horse', 'unicorn', 'deer', 'bison', 'ox', 'cow', 'pig', 'boar', 'ram', 'ewe', 'sheep', 'goat', 'camel', 'llama', 'hippopotamus', 'rhinoceros', 'mouse', 'rat', 'hamster', 'rabbit', 'chipmunk', 'beaver', 'hedgehog', 'bat', 'otter', 'skunk', 'kangaroo', 'badger', 'sloth', 'frog', 'crocodile', 'turtle', 'lizard', 'snake', 'dragon', 'sauropod', 't-rex', 'dinosaur', 'mammoth'],
    'طعام': ['food', 'pizza', 'burger', 'hamburger', 'bread', 'cheese', 'egg', 'cake', 'rice', 'sushi', 'taco', 'burrito', 'sandwich', 'fries', 'hot-dog', 'hotdog', 'pancake*', 'waffle', 'croissant', 'bacon', 'steak', 'meat', 'poultry', 'soup', 'stew', 'salad', 'popcorn', 'pretzel', 'donut', 'doughnut', 'cookie', 'chocolate', 'candy', 'lollipop', 'ice-cream', 'icecream', 'pie', 'dumpling', 'curry', 'spaghetti', 'ramen', 'bento', 'oden', 'tamale', 'falafel', 'fondue', 'shallow-pan', 'butter', 'honey', 'salt', 'canned', 'cooking'],
    'فواكه': ['apple', 'banana', 'orange', 'tangerine', 'grape*', 'watermelon', 'melon', 'lemon', 'cherr*', 'peach', 'pear', 'pineapple', 'mango', 'coconut', 'kiwi', 'strawberr*', 'blueberr*', 'avocado', 'tomato', 'olive', 'carrot', 'corn', 'pepper', 'broccoli', 'mushroom', 'potato', 'eggplant', 'cucumber', 'onion', 'garlic', 'peanut*', 'chestnut', 'beans', 'pea-pod', 'ginger'],
    'أشجار': ['tree', 'palm', 'evergreen', 'deciduous', 'cactus', 'wood', 'log'],
    'زهور': ['flower', 'rose', 'tulip', 'blossom', 'sunflower', 'hibiscus', 'bouquet', 'lotus', 'hyacinth', 'daisy', 'wilted'],
    'نباتات': ['plant', 'seedling', 'herb', 'leaf', 'leaves', 'clover', 'shamrock', 'sheaf', 'rice-scene', 'fallen-leaf', 'maple-leaf'],
    'شمس': ['sun', 'sunrise', 'sunset', 'sun-behind*'],
    'قمر': ['moon', 'crescent*', 'full-moon', 'new-moon', 'waning*', 'waxing*'],
    'طقس': ['cloud', 'rain*', 'snow*', 'storm*', 'thunder*', 'tornado', 'fog', 'wind', 'umbrella', 'rainbow', 'droplet', 'thermometer', 'comet', 'cyclone'],
    'سيارات': ['car', 'automobile', 'taxi', 'bus', 'truck', 'tractor', 'ambulance', 'fire-engine', 'police-car', 'racing', 'motorcycle', 'scooter', 'auto-rickshaw', 'minibus', 'trolleybus'],
    'طائرات': ['plane', 'airplane', 'helicopter', 'rocket', 'flying-saucer', 'parachute', 'balloon', 'airship', 'kite'],
    'رياضة': ['ball', 'soccer', 'basketball', 'baseball', 'tennis', 'volleyball', 'rugby', 'football', 'bowling', 'golf*', 'cricket-game', 'hockey', 'ping-pong', 'badminton', 'boxing', 'martial-arts', 'ski*', 'skat*', 'surf*', 'swim*', 'climb*', 'lifting', 'juggling', 'gymnastics', 'wrestl*', 'fencing', 'lacrosse', 'curling', 'sled', 'trophy', 'medal', 'dart', 'bow-and-arrow', 'fishing', 'diving', 'goal', 'flying-disc'],
    'موسيقى': ['music*', 'note*', 'guitar', 'piano', 'keyboard-musical', 'trumpet', 'violin', 'saxophone', 'drum', 'banjo', 'accordion', 'flute', 'maracas', 'microphone', 'headphone*', 'speaker', 'bell', 'gong', 'radio'],
    'كاميرا': ['camera', 'video-camera', 'movie-camera', 'film*', 'clapper', 'projector', 'television'],
    'هواتف': ['phone', 'telephone', 'mobile*', 'pager', 'fax'],
    'ساعات': ['clock', 'watch', 'alarm*', 'stopwatch', 'timer*', 'hourglass*'],
    'كتب': ['book', 'books', 'notebook', 'ledger', 'scroll', 'newspaper', 'bookmark*', 'page*', 'memo', 'label'],
    'نجوم': ['star', 'stars', 'sparkle*', 'dizzy', 'glowing*', 'shooting*', 'comet'],
    'تيجان': ['crown', 'ring', 'gem*', 'top-hat', 'graduation-cap', 'crystal-ball'],
    'أعلام': ['flag*'],
    'مباني': ['house*', 'building*', 'office', 'hospital', 'school', 'bank', 'hotel', 'factory', 'castle', 'church', 'mosque', 'synagogue', 'temple', 'shrine', 'stadium', 'store', 'department-store', 'convenience-store', 'post-office', 'love-hotel', 'wedding', 'classical-building', 'hut', 'tent', 'bricks'],
    'كرات': ['ball', 'balloon', 'yarn', 'yo-yo', 'marble', '8-ball', 'globe*'],
    'حفلة': ['party*', 'confetti*', 'balloon', 'gift', 'wrapped*', 'ribbon', 'firework*', 'sparkler', 'pinata', 'birthday*', 'christmas*', 'jack-o-lantern', 'tanabata'],
    'مكتب': ['briefcase', 'folder*', 'file*', 'clipboard', 'paperclip*', 'pushpin', 'pen', 'pencil', 'fountain-pen', 'crayon', 'paintbrush', 'scissors', 'stapler', 'ruler*', 'card-index*', 'calendar*', 'chart*', 'trending*', 'abacus', 'printer', 'keyboard', 'computer*', 'desktop*', 'laptop', 'trackball', 'floppy*', 'cd', 'dvd', 'minidisc', 'envelope*', 'inbox*', 'outbox*', 'package', 'mailbox*'],
    'أيدي': ['hand', 'hands', 'handshake', 'fist*', 'thumbs*', 'clap*', 'wave', 'palm*', 'finger*', 'writing-hand'],
    'جواهر': ['gem*', 'ring', 'crown', 'diamond*', 'prayer-beads'],
    'بحر': ['wave', 'ocean', 'beach*', 'island', 'anchor', 'ship', 'boat*', 'sailboat', 'canoe', 'ferry', 'speedboat', 'shell', 'spiral-shell', 'coral', 'fish', 'buoy', 'lighthouse'],
    'مشروبات': ['coffee', 'tea*', 'beverage*', 'cup*', 'milk', 'juice*', 'mate', 'bubble-tea', 'wine*', 'beer*', 'cocktail', 'tropical-drink', 'champagne', 'sake', 'tumbler', 'clinking*', 'bottle*', 'pouring*'],
    'حشرات': ['bug', 'insect', 'butterfly', 'bee*', 'honeybee', 'beetle', 'lady-beetle', 'ladybug', 'ant', 'spider*', 'scorpion', 'mosquito', 'cricket', 'cockroach', 'fly', 'worm', 'snail', 'caterpillar', 'microbe'],
    'فضاء': ['rocket', 'satellite', 'telescope', 'astronaut', 'alien', 'planet', 'ringed-planet', 'star', 'milky-way', 'comet', 'moon', 'sun', 'ufo', 'flying-saucer'],
    'ملابس': ['shirt', 't-shirt', 'dress', 'kimono', 'sari', 'coat', 'jacket', 'jeans', 'shorts', 'sock*', 'shoe*', 'boot*', 'sandal', 'thong-sandal', 'high-heel*', 'hat', 'cap', 'beret', 'helmet*', 'glove*', 'scarf', 'necktie', 'glasses', 'sunglasses', 'goggles', 'handbag', 'purse', 'backpack', 'briefcase', 'luggage', 'bikini', 'swimsuit', 'lab-coat', 'safety-vest'],
  },
  line: {
    'واجهة': ['home', 'menu', 'layout*', 'window*', 'sidebar', 'panel*', 'dashboard', 'apps', 'grid*', 'list*', 'template', 'section*', 'columns', 'rows', 'navbar', 'toolbar'],
    'أشخاص': ['user*', 'users', 'person*', 'people', 'man', 'woman', 'account*', 'profile', 'team', 'group*', 'contact*', 'friend*', 'baby*', 'child*'],
    'أسهم': ['arrow*', 'arrows*', 'chevron*', 'caret*', 'corner*', 'trending*', 'expand*', 'collapse*', 'maximize', 'minimize', 'move*', 'swap*', 'transfer*', 'switch*', 'refresh*', 'repeat*', 'rotate*', 'undo*', 'redo*', 'back*', 'forward*', 'up*', 'down*', 'left*', 'right*'],
    'مخططات': ['chart*', 'graph*', 'analytics', 'statistic*', 'stats', 'trending*', 'presentation*', 'report*', 'diagram*', 'gauge*', 'poll', 'progress*', 'timeline*', 'activity'],
    'قلوب': ['heart*', 'love', 'favorite*', 'like', 'romance'],
    'كتب': ['book*', 'books', 'library*', 'notebook*', 'journal*', 'novel', 'dictionary', 'encyclopedia', 'read*', 'bookmark*', 'notes', 'notepad*'],
    'سيارات': ['car*', 'vehicle*', 'truck*', 'bus*', 'van', 'taxi', 'ambulance', 'tractor', 'motorbike', 'motorcycle', 'scooter', 'caravan', 'jeep*', 'automobile', 'engine*', 'steering*', 'gas-station', 'parking*', 'traffic*', 'road*'],
    'طقس': ['cloud*', 'rain*', 'snow*', 'storm*', 'weather*', 'sun*', 'moon*', 'wind*', 'fog*', 'temperature*', 'thermometer*', 'umbrella*', 'drizzle', 'hail', 'hurricane', 'tornado*', 'rainbow', 'mist', 'bolt', 'lightning*', 'celsius', 'fahrenheit'],
    'نجوم': ['star*', 'stars', 'sparkle*', 'sparkles', 'shining*', 'galaxy', 'comet*', 'asterisk*'],
    'هواتف': ['phone*', 'mobile*', 'smartphone*', 'call*', 'telephone*', 'device-mobile*', 'sim*', 'voicemail'],
    'طبيعة': ['tree*', 'trees', 'leaf*', 'plant*', 'flower*', 'forest', 'mountain*', 'nature', 'seed*', 'sprout', 'cactus', 'grass', 'wood', 'mushroom', 'clover', 'rose*', 'garden*'],
    'حماية': ['shield*', 'lock*', 'security', 'secure*', 'guard*', 'key*', 'password*', 'protect*', 'safe*', 'firewall', 'fingerprint*', 'incognito', 'spy', 'verified*', 'certificate*'],
    'تسوّق': ['cart*', 'shop*', 'store*', 'basket*', 'bag*', 'purchase*', 'buy*', 'sale*', 'discount*', 'coupon*', 'barcode*', 'tag*', 'price*', 'receipt*', 'checkout'],
    'بريد': ['mail*', 'envelope*', 'inbox*', 'send*', 'letter*', 'postcard', 'stamp*', 'at-sign', 'email*'],
    'موسيقى': ['music*', 'note*', 'playlist*', 'album*', 'headphone*', 'headset*', 'speaker*', 'volume*', 'microphone*', 'guitar*', 'piano*', 'vinyl', 'radio*', 'podcast*', 'equalizer', 'sound*', 'audio*'],
    'إعدادات': ['settings*', 'gear*', 'cog*', 'adjust*', 'tune*', 'slider*', 'toggle*', 'wrench*', 'options', 'preferences', 'control*', 'config*', 'filter*'],
    'طعام': ['food*', 'pizza*', 'burger*', 'coffee*', 'cup*', 'bread*', 'meat*', 'apple*', 'cake*', 'egg*', 'restaurant*', 'dish*', 'cook*', 'chef*', 'kitchen*', 'fork*', 'knife*', 'spoon*', 'plate*', 'bowl*', 'soup*', 'salad*', 'ice-cream*', 'candy*', 'cookie*', 'cheese*', 'fish*', 'grill*', 'toast*', 'tea*', 'beer*', 'wine*', 'bottle*', 'glass*', 'mug*', 'drink*', 'juice*', 'lemon*', 'cherry*', 'carrot*', 'pepper*'],
    'طبّي': ['medical*', 'health*', 'hospital*', 'pill*', 'pills', 'syringe*', 'stethoscope', 'bandage*', 'virus*', 'vaccin*', 'dna', 'first-aid', 'nurse*', 'doctor*', 'ambulance*', 'heartbeat', 'pulse*', 'medicine*', 'capsule*', 'thermometer*', 'tooth*', 'dental*', 'bone*', 'brain*', 'lungs', 'microscope*', 'wheelchair*', 'crutch*', 'emergency*', 'vial*', 'prescription*'],
    'عمل': ['briefcase*', 'work*', 'office*', 'business*', 'meeting*', 'presentation*', 'employee*', 'manager*', 'career', 'job*', 'workspace*', 'desk*', 'tie'],
    'مال': ['money*', 'dollar*', 'coin*', 'coins', 'cash*', 'currency*', 'wallet*', 'bank*', 'credit-card*', 'payment*', 'receipt*', 'piggy*', 'invoice*', 'atm', 'euro*', 'pound*', 'yen*', 'bitcoin*', 'exchange*', 'savings', 'deposit*', 'withdraw*', 'tax*', 'budget*', 'billing*'],
    'ألعاب': ['game*', 'games', 'joystick*', 'dice*', 'puzzle*', 'chess*', 'controller*', 'playstation', 'xbox', 'gamepad*', 'poker*', 'cards', 'trophy*', 'play*', 'spade*', 'club*', 'bowling*', 'billiard*', 'target*'],
    'أدوات': ['tool*', 'tools', 'hammer*', 'wrench*', 'screwdriver*', 'drill*', 'saw*', 'axe', 'ruler*', 'scissors*', 'toolbox', 'shovel', 'paint*', 'brush*', 'roller*', 'bolt*', 'nut*', 'nail*', 'screw*', 'tape*', 'measure*', 'level*', 'pliers', 'crane', 'bulldozer', 'construction*'],
    'شبكة': ['wifi*', 'network*', 'signal*', 'router*', 'antenna*', 'broadcast*', 'rss*', 'server*', 'globe*', 'world*', 'internet*', 'lan', 'ethernet*', 'satellite*', 'bluetooth*', 'hotspot*', 'connection*', 'cast*', 'nfc'],
    'وقت': ['clock*', 'time*', 'watch*', 'timer*', 'hourglass*', 'alarm*', 'calendar*', 'schedule*', 'stopwatch*', 'history', 'deadline', 'reminder*'],
    'كاميرا': ['camera*', 'photo*', 'video*', 'film*', 'movie*', 'image*', 'picture*', 'gallery*', 'polaroid*', 'aperture', 'lens', 'capture*', 'screenshot*', 'gif'],
    'بحث': ['search*', 'magnif*', 'zoom*', 'find*', 'explore*', 'discover*', 'scan*', 'lookup', 'binoculars'],
    'تقويم': ['calendar*', 'date*', 'event*', 'schedule*', 'agenda*', 'appointment*', 'month*', 'week*', 'today'],
    'أعمال': ['business*', 'briefcase*', 'strategy', 'target*', 'goal*', 'mission*', 'growth*', 'startup*', 'company*', 'corporate*', 'organization*', 'management*', 'leadership*', 'handshake*', 'deal*', 'partnership*', 'contract*', 'stamp*', 'award*', 'badge*', 'rank*', 'crown*', 'certificate*', 'diploma*', 'milestone*'],
    'صحة': ['health*', 'fitness*', 'activity*', 'yoga', 'run*', 'gym*', 'dumbbell*', 'barbell*', 'exercise*', 'wellness', 'meditation*', 'spa*', 'sleep*', 'diet*', 'nutrition*', 'weight*', 'walk*', 'heart-rate*', 'treadmill*', 'stretching*'],
    'تعليم': ['school*', 'graduation*', 'education*', 'pencil*', 'pen*', 'teacher*', 'abacus*', 'certificate*', 'award*', 'diploma*', 'university*', 'college*', 'student*', 'learn*', 'lesson*', 'class*', 'exam*', 'test*', 'quiz*', 'blackboard*', 'chalkboard*', 'whiteboard*', 'backpack*', 'eraser*', 'highlight*', 'math*', 'calculator*', 'geometry*', 'compass*', 'globe*', 'atlas', 'language*', 'translate*', 'vocabulary', 'grammar*', 'spelling', 'alphabet*'],
    'إعلام': ['media*', 'play*', 'pause*', 'stop*', 'video*', 'music*', 'radio*', 'tv*', 'television*', 'film*', 'podcast*', 'stream*', 'broadcast*', 'youtube', 'live*', 'record*', 'rewind*', 'fast-forward*', 'skip*', 'shuffle*', 'subtitles*', 'closed-caption*', 'theater*', 'cinema*', 'news*', 'megaphone*', 'announcement*', 'advertise*', 'billboard*', 'campaign*'],
    'مالية': ['finance*', 'money*', 'bank*', 'dollar*', 'coin*', 'invoice*', 'receipt*', 'credit*', 'wallet*', 'chart*', 'stock*', 'trading*', 'investment*', 'portfolio*', 'dividend*', 'interest*', 'loan*', 'mortgage*', 'insurance*', 'fund*', 'asset*', 'crypto*', 'bitcoin*', 'ethereum*'],
    'علوم': ['science*', 'atom*', 'flask*', 'test-tube*', 'microscope*', 'telescope*', 'dna*', 'magnet*', 'rocket*', 'planet*', 'satellite*', 'chemistry*', 'physics*', 'biology*', 'lab*', 'laboratory*', 'experiment*', 'formula*', 'molecule*', 'cell*', 'bacteria*', 'radiation*', 'nuclear*', 'orbit*', 'universe*', 'astronomy*', 'meteor*'],
    'رياضة': ['sport*', 'ball*', 'football*', 'soccer*', 'basketball*', 'tennis*', 'golf*', 'swim*', 'bike*', 'bicycle*', 'run*', 'gym*', 'dumbbell*', 'trophy*', 'medal*', 'baseball*', 'volleyball*', 'rugby*', 'cricket*', 'hockey*', 'boxing*', 'karate*', 'ski*', 'skate*', 'surf*', 'climbing*', 'olympics*', 'race*', 'marathon*', 'whistle*', 'stadium*', 'scoreboard*', 'championship*'],
    'ملفات': ['file*', 'files', 'folder*', 'document*', 'archive*', 'zip*', 'pdf*', 'clipboard*', 'copy*', 'paste*', 'attachment*', 'paperclip*', 'doc*', 'sheet*', 'spreadsheet*', 'csv*', 'txt', 'export*', 'import*', 'draft*'],
    'تحرير': ['edit*', 'pencil*', 'pen*', 'brush*', 'eraser*', 'crop*', 'cut*', 'copy*', 'paste*', 'text*', 'font*', 'bold', 'italic*', 'underline*', 'strikethrough', 'align*', 'indent*', 'format*', 'color-picker*', 'palette*', 'highlighter*', 'marker*', 'draw*', 'sketch*', 'design*', 'vector*', 'bezier*', 'shape*', 'layers*', 'group*', 'transform*'],
    'مستخدم': ['user*', 'account*', 'profile*', 'person*', 'team*', 'group*', 'avatar*', 'identity*', 'member*', 'admin*', 'login*', 'logout*', 'register*', 'signin*', 'signup*'],
    'أجهزة': ['device*', 'laptop*', 'desktop*', 'tablet*', 'mobile*', 'keyboard*', 'mouse*', 'monitor*', 'printer*', 'cpu*', 'battery*', 'usb*', 'chip*', 'hardware*', 'ram', 'gpu', 'disk*', 'drive*', 'ssd', 'router*', 'webcam*', 'projector*', 'scanner*', 'console*', 'smartwatch*', 'headset*', 'plug*', 'charger*', 'power*', 'cable*'],
    'قفل': ['lock*', 'unlock*', 'key*', 'password*', 'shield*', 'secure*', 'padlock*', 'combination*', 'vault*', 'safe*'],
    'خرائط': ['map*', 'pin*', 'location*', 'navigation*', 'compass*', 'route*', 'gps*', 'marker*', 'direction*', 'destination*', 'globe*', 'world*', 'street*', 'address*', 'geo*', 'position*', 'place*', 'landmark*'],
    'سهم يمين': ['arrow-right*', 'chevron-right*', 'caret-right*', 'arrow-big-right*', 'circle-arrow-right*', 'square-arrow-right*'],
    'تحميل': ['download*', 'upload*', 'import*', 'export*', 'save*', 'transfer*', 'sync*', 'backup*', 'restore*', 'install*', 'cloud-down*', 'cloud-up*'],
    'مشاركة': ['share*', 'link*', 'external*', 'forward*', 'send*', 'social*', 'repost*', 'retweet*', 'network*'],
  },
};

// Token → regex over the icon NAME: dash-separated word match, or prefix match for 'tok*'.
const _rxCache = new Map();
function tokensRegex(tokens) {
  const key = tokens.join('|');
  if (_rxCache.has(key)) return _rxCache.get(key);
  const parts = tokens.filter(Boolean).map((tk) => {
    const t = String(tk).toLowerCase().trim();
    const esc = (s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
    return t.endsWith('*') ? `(^|-)${esc(t.slice(0, -1))}` : `(^|-)${esc(t)}(s)?(-|$)`;
  });
  const rx = new RegExp(parts.join('|'));
  _rxCache.set(key, rx);
  return rx;
}

// ── Full-collection engine ─────────────────────────────────────────────────────────────────
// Instead of the remote keyword search (which caps out at a few hundred hits and misses most
// emoji, whose names rarely contain generic words), we download each set's complete icon LIST
// once per session via /collection — ~72,000 names across our 15 sets, a few hundred KB total —
// then categorize locally with KEYWORDS. Categories jump from a handful of icons to everything
// the sets truly contain, and "الكل" exposes the entire de-duplicated universe.
const _collCache = new Map();
function fetchCollectionIds(prefix) {
  if (_collCache.has(prefix)) return _collCache.get(prefix);
  const pr = (async () => {
    // IndexedDB first: a warm cache means zero network for this set (works offline too).
    const cached = await loadIndex(`coll:${prefix}`);
    if (cached) return cached;
    const r = await fetch(`${API}/collection?prefix=${prefix}`);
    if (!r.ok) throw new Error('collection ' + r.status);
    const j = await r.json();
    const names = new Set(j.uncategorized || []);
    for (const list of Object.values(j.categories || {})) for (const n of list) names.add(n);
    for (const n of j.hidden || []) names.delete(n);
    const ids = [...names].map((n) => `${prefix}:${n}`);
    saveIndex(`coll:${prefix}`, ids); // fire-and-forget persist for next session
    return ids;
  })();
  _collCache.set(prefix, pr);
  pr.catch(() => _collCache.delete(prefix));
  return pr;
}

// The complete set list for a kind: our curated favorites FIRST (they win de-duplication, so the
// cleanest styles represent each name), then EVERY remaining Iconify set of the same palette type,
// largest first — the absolute maximum the API offers (~314k raw icons across ~230 sets), and any
// set Iconify adds in the future joins automatically. Falls back to the curated list offline.
let _collectionsIndex = null;
function collectionsIndex() {
  if (_collectionsIndex) return _collectionsIndex;
  _collectionsIndex = (async () => {
    const cached = await loadIndex('collections');
    if (cached) return cached;
    const r = await fetch(`${API}/collections`);
    if (!r.ok) throw new Error('collections ' + r.status);
    const j = await r.json();
    saveIndex('collections', j);
    return j;
  })();
  _collectionsIndex.catch(() => { _collectionsIndex = null; });
  return _collectionsIndex;
}
async function allPrefixes(kind) {
  const curated = kind === 'color' ? COLOR_PREFIXES : LINE_PREFIXES;
  try {
    const index = await collectionsIndex();
    const extra = Object.entries(index)
      .filter(([p, m]) => !!m.palette === (kind === 'color') && (m.total || 0) > 0 && !curated.includes(p))
      .sort((a, b) => (b[1].total || 0) - (a[1].total || 0))
      .map(([p]) => p);
    return [...curated, ...extra];
  } catch { return curated; }
}

const _allCache = new Map();
export function getAllIcons(kind) {
  if (_allCache.has(kind)) return _allCache.get(kind);
  const pr = (async () => {
    const order = await allPrefixes(kind);
    const lists = await Promise.all(order.map((p) => fetchCollectionIds(p).catch(() => [])));
    // Round-robin interleave so the grid mixes sets instead of clumping one set first.
    const merged = [];
    const longest = Math.max(...lists.map((l) => l.length));
    for (let i = 0; i < longest; i++) for (const l of lists) if (l[i]) merged.push(l[i]);
    let ids = merged;
    if (kind === 'line') ids = ids.filter((id) => !/duotone|color/i.test(id));
    return dedupeByName(ids, order);
  })();
  _allCache.set(kind, pr);
  pr.catch(() => _allCache.delete(kind));
  return pr;
}

// All icons of a browse category — full local filtering over the complete downloaded sets.
export async function browseIcons(kind, label) {
  const all = await getAllIcons(kind);
  if (label === 'الكل') return all;
  const tokens = KEYWORDS[kind]?.[label] || [BROWSE[kind][label] || label];
  const rx = tokensRegex(tokens);
  return all.filter((id) => rx.test(id.split(':')[1] || ''));
}

// Typed search: remote (semantic) results first, then every LOCAL name match the remote search
// missed — so a query is never limited to the API's shortlist.
export async function searchCombined(query, kind, limit = 400) {
  // Arabic queries (the icon names are English-only) get mapped to their English keyword first,
  // so «قطة» searches "cat" instead of returning nothing. Non-Arabic/unknown input is unchanged.
  const q = hasArabic(query) ? translateArabicIcon(query) : query;
  const [remote, all] = await Promise.all([
    searchIcons(q, kind, Math.min(limit, 200)).catch(() => []),
    getAllIcons(kind).catch(() => []),
  ]);
  const words = String(q || '').toLowerCase().split(/\s+/).filter((w) => w.length >= 2);
  const local = words.length ? all.filter((id) => {
    const name = id.split(':')[1] || '';
    return words.every((w) => name.includes(w));
  }) : [];
  const order = kind === 'color' ? COLOR_PREFIXES : LINE_PREFIXES;
  return dedupeByName([...remote, ...local], order).slice(0, limit);
}

// Keep only the keyword as a whole word in the icon name (filters misplaced matches like
// "category" for "cat"). Falls back to all results if filtering leaves too few.
function relevant(ids, query) {
  if (!query || query === '*') return ids;
  const kw = query.toLowerCase().split(/\s+/)[0];
  if (kw.length < 3) return ids;
  const rx = new RegExp(`(^|[-_])${kw}s?([-_]|$)`);
  const hit = ids.filter((id) => rx.test((id.split(':')[1] || '')));
  return hit.length >= 6 ? hit : ids;
}

// Canonical name: strips trailing skin-tone words so "man", "man-light", "man-dark",
// "writing-hand-medium-dark-skin-tone" all collapse to one entry (no near-identical repeats).
export function canonName(name) {
  let n = name || '';
  n = n.replace(/-skin-tone$/, '');
  while (/-(light|medium|dark)$/.test(n)) n = n.replace(/-(light|medium|dark)$/, '');
  // Multi-person group emojis (family-*, couple/kiss, people-holding-hands) render as
  // near-identical glyphs in many sets, so collapse every composition to ONE entry —
  // otherwise the grid fills with dozens of look-alike "family" icons.
  if (/^family/.test(n)) return 'family';
  if (/^(couple-with-heart|kiss)/.test(n)) return 'couple';
  if (/^people-holding-hands/.test(n)) return 'people-holding-hands';
  if (/^people/.test(n)) return 'people';
  // Flags: the same nation shows up under many naming forms across sets —
  // "flag-for-saudi-arabia", "saudi-arabia-flag", "flag-saudi-arabia", "waving-flag-…".
  // Strip the flag/decorator words so every form of one flag collapses to a single entry
  // and the grid never repeats the same flag in different ways.
  if (/flags?/.test(n)) {
    const parts = n.split('-').filter((t) => !['flag', 'flags', 'for', 'waving', 'national', 'the', 'of', 'a'].includes(t));
    return 'flag-' + parts.join('-');
  }
  return n;
}

// Remove visual duplicates: one icon per canonical name, preferring the highest-priority set.
function dedupeByName(ids, prefixOrder) {
  const rankOf = new Map(prefixOrder.map((p, i) => [p, i])); // O(1) rank at 300k-id scale
  const best = new Map();
  for (const id of ids) {
    const [prefix, name] = id.split(':');
    const key = canonName(name);
    const r = rankOf.get(prefix) ?? 999;
    const ex = best.get(key);
    // prefer higher-priority set, then the shorter (base) name
    if (!ex || r < ex.r || (r === ex.r && name.length < ex.len)) best.set(key, { id, r, len: name.length });
  }
  return [...best.values()].map((x) => x.id);
}

// Returns array of icon ids "prefix:name" — relevant, de-duplicated, ordered.
export async function searchIcons(query, kind, limit = 120) {
  if (query === '*') return searchAll(kind, Math.max(limit, 600));
  const order = kind === 'color' ? COLOR_PREFIXES : LINE_PREFIXES;
  const url = `${API}/search?query=${encodeURIComponent(query || 'star')}&limit=${Math.min(999, limit * 4)}&prefixes=${order.join(',')}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error('بحث فشل (' + r.status + ')');
  const j = await r.json();
  let icons = j.icons || [];
  if (kind === 'line') icons = icons.filter((id) => !/duotone|color/i.test(id));
  icons = relevant(icons, query);
  icons = dedupeByName(icons, order);
  return icons.slice(0, limit);
}

// "الكل": merge results from every browse keyword into one big, diverse grid.
export async function searchAll(kind, limit = 600) {
  const keys = Object.values(BROWSE[kind]).filter((q) => q !== '*');
  const per = Math.ceil(limit / keys.length) + 6;
  const lists = await Promise.all(keys.map((q) => searchIcons(q, kind, per).catch(() => [])));
  const seen = new Set();   // by canonical name, so no visual duplicates across categories
  const out = [];
  // interleave so the grid is varied, not grouped by category
  for (let i = 0; out.length < limit && i < per; i++) {
    for (const list of lists) {
      const id = list[i];
      if (!id) continue;
      const key = canonName(id.split(':')[1]);
      if (seen.has(key)) continue;
      seen.add(key); out.push(id);
      if (out.length >= limit) break;
    }
  }
  return out;
}

// Thumbnail / image URL for an icon id, optionally tinted (line icons use currentColor).
export function iconUrl(id, kind, color) {
  const tint = kind === 'line' && color ? `?color=${encodeURIComponent(color)}` : '';
  return `${API}/${id}.svg${tint}`;
}

const _cache = new Map();
export async function fetchIcon(id, kind, color) {
  const url = iconUrl(id, kind, color);
  if (_cache.has(url)) return _cache.get(url);
  const r = await fetch(url);
  if (!r.ok) throw new Error('تعذّر الجلب (' + r.status + ')');
  const parsed = parseSVG(await r.text());
  const asset = { name: (id.split(':')[1] || 'icon').replace(/-/g, ' '), vb: parsed.vb, paths: parsed.paths };
  _cache.set(url, asset);
  return asset;
}
