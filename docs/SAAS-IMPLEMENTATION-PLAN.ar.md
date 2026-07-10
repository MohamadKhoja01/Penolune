# Penolune → SaaS: خطة التنفيذ التقنية الكاملة (للتنفيذ الحرفي بواسطة موديل منفّذ)

> **هذه وثيقة تنفيذ، وليست وثيقة عمل.** الخلفية التجارية والتسعير في [SAAS-PLAN.ar.md](SAAS-PLAN.ar.md).
> اكتُبت لتُسلَّم إلى موديل منفّذ (مثل Opus 4.8) لينفذها مرحلة-مرحلة دون قرارات معمارية جديدة.
> كل القرارات محسومة هنا. عند أي غموض: اتبع "قواعد المنفّذ" في القسم 0 ولا تخترع بدائل.

---

## 0. قواعد المنفّذ (اقرأها قبل أي سطر كود)

1. **لا تغيّر المعمارية الأساسية**: التطبيق Vanilla JS + Vite بلا أي إطار عمل (React/Vue ممنوعة). كل كود واجهة جديد يُكتب بنفس أسلوب الملفات الحالية في `src/ui/` (دوال تبني DOM يدويًا، أحداث مباشرة).
2. **التطبيق يجب أن يظل يعمل بلا خادم وبلا إنترنت** (وضع Offline/ضيف). كل ميزة SaaS تُفعَّل فقط عند توفر متغيرات البيئة — غيابها = يعمل التطبيق كما هو اليوم تمامًا. هذا شرط قبول في كل مرحلة.
3. **كل نص جديد للمستخدم يمر عبر i18n**: أضف كل مفتاح جديد إلى `src/ui/i18n.js` بالثلاث لغات (en, ar, tr). ممنوع أي نص Hardcoded في الواجهة.
4. **الميزات المدفوعة تُفرَض من الخادم فقط**. أي تحقق في المتصفح هو لتحسين UX فقط، ولا يُعتبر حماية.
5. **بعد كل مرحلة**: شغّل `npm test` (يجب أن تبقى كل الاختبارات الحالية خضراء)، وأضف اختبارات المرحلة المذكورة، وتحقق من معايير القبول قبل الانتقال للمرحلة التالية.
6. **لا تحذف الوضع المحلي**: IndexedDB يبقى مصدر الحقيقة المحلي؛ السحابة مرآة له.
7. **الأسرار لا تلمس المتصفح أبدًا**: مفاتيح OpenAI/Gemini/LS Webhook Secret/Supabase Service Role تعيش في بيئة الخادم فقط.
8. **Commits صغيرة**: commit واحد لكل خطوة مرقمة، برسالة `feat(saas): <step>` أو `chore(saas): <step>`.
9. الملفات المذكورة بأسماء دوالها لا بأرقام أسطر (الأرقام تنزاح). ابحث عن الدالة بالاسم.
10. **خطوات "يدوي 🔑"** لا ينفذها الموديل — ينفذها المالك (إنشاء حسابات خارجية، مفاتيح، DNS). الموديل يكتب الكود بحيث يقرأ كل شيء من env ويعمل بوضع mock محلي حتى تتوفر القيم.

---

## 1. القرارات المحسومة (Stack نهائي — لا بدائل)

| المجال | القرار |
|---|---|
| هوية + قاعدة بيانات | **Supabase** (Auth: بريد/كلمة مرور + Google OAuth، Postgres + RLS) |
| SDK للعميل | `@supabase/supabase-js@2` |
| الدفع | **Lemon Squeezy** (Merchant of Record) — Checkout Overlay + Webhooks. كل كود الدفع معزول في ملفين فقط (`server/billing.mjs`, `src/saas/billing.js`) ليَسهُل استبداله بـ Paddle لاحقًا |
| خادم API | توسيع الخادم الحالي `server/` (Node بلا إطار، بنفس أسلوب `standalone.mjs`) إلى خادم API معياري. Deps خادمية مسموحة: `@supabase/supabase-js`, `jose` فقط |
| توقيع توكنات التصدير | JWT عبر مكتبة `jose`، خوارزمية HS256، سر في env |
| TTS المدفوع | **OpenAI TTS** (رسمي) عبر الخادم. صوت المتصفح `speechSynthesis` يبقى fallback مجاني. Edge TTS يبقى للوضع المحلي/الضيف فقط ويُعطَّل في الإنتاج بعلَم بيئة |
| AI المدفوع | وكيل خادمي يستدعي Gemini/OpenAI/Claude بمفاتيح المالك + نظام Credits. وضع BYO-key الحالي يبقى كما هو للمجاني |
| تحليلات | PostHog (سكربت في `index.html` خلف env) + Sentry للأخطاء |
| نشر | الواجهة: Cloudflare Pages. الخادم: Railway أو Fly.io (Dockerfile مرفق بالخطة) |

**متغيرات البيئة** (المرجع الكامل في القسم 12):
- عميل (Vite، بادئة `VITE_`): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE`, `VITE_LS_CHECKOUT_URL_PRO`, `VITE_LS_CHECKOUT_URL_STUDIO`, `VITE_POSTHOG_KEY`, `VITE_SENTRY_DSN`
- خادم: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `EXPORT_TOKEN_SECRET`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `LS_WEBHOOK_SECRET`, `LS_API_KEY`, `ALLOW_EDGE_TTS` (default `false` في الإنتاج), `CORS_ORIGIN`

---

## 2. حالة الكود الحالية — نقاط الالتحام (خريطة للمنفّذ)

| ما تحتاجه | أين هو اليوم |
|---|---|
| الإقلاع | `src/main.js` → `resolveInitialProject()` ثم `new App(projectData)` |
| التخزين المحلي | `src/engine/db.js` (IndexedDB helpers) + `src/data/projectStore.js` (getIndex/saveProject/loadProject/deleteProject/pushBackup/renameProject/resolveInitialProject) |
| التصدير | `src/engine/exporter.js` (class `Exporter`، Realtime) و `src/engine/fastExporter.js` (class `FastExporter`، WebCodecs). تدفق الواجهة في `src/ui/topbar.js` داخل `buildTopbar()` (يختار Fast ثم fallback) |
| الرسم على الإطار | `src/engine/renderer.js` (يرسم كل إطار — هنا تُرسم العلامة المائية) |
| AI | `src/ai/providers.js` (`generateScript`, `completeJSON` — تستدعي المزودين مباشرة من المتصفح بمفتاح المستخدم)، `src/ai/builder.js` (يبني المشروع + يولّد TTS: يستدعي `edgeTTS()` ثم OpenAI TTS مباشرة عبر `fetch('https://api.openai.com/v1/audio/speech')`) |
| إعدادات AI في الواجهة | `src/ui/aiPanel.js` — يقرأ/يكتب `localStorage`: `ai_provider`, `ai_apikey`, `ai_model`, `ai_custom_endpoint`, `tts_voice`, `ai_search_enabled`, `ai_target_duration`, `ai_visual_style` |
| TTS الحالي | `src/ai/edgeTTS.js` (WebSocket غير رسمي لـ Edge) + `server/edgeTTSNode.mjs` + endpoint `/api/tts` في `server/standalone.mjs` و vite dev |
| i18n | `src/ui/i18n.js` — قاموس `en/ar/tr` + `t(key)` |
| الاختبارات | `test/*.test.js` عبر vitest + happy-dom |

---

## 3. البنية الجديدة المضافة (لا يتغير مكان أي ملف حالي)

```
server/
  standalone.mjs        # يبقى (وضع محلي) — يُعاد استخدام أجزائه
  edgeTTSNode.mjs       # يبقى (خلف علم ALLOW_EDGE_TTS)
  api.mjs               # 🆕 نقطة دخول خادم الإنتاج: static + كل /api/*
  lib/
    supabase.mjs        # 🆕 عميل service-role + getUserFromRequest(req)
    entitlements.mjs    # 🆕 getEntitlements(userId), assertFeature(), PLANS ثوابت الخطط
    credits.mjs         # 🆕 spendCredits(userId, amount, kind, meta) — ذرّي عبر RPC
    ratelimit.mjs       # 🆕 حد بسيط في الذاكرة: N طلب/دقيقة/مستخدم لكل مسار
  routes/
    ai.mjs              # 🆕 POST /api/ai/complete
    tts.mjs             # 🆕 POST /api/tts  (يستوعب المسار القديم)
    exportToken.mjs     # 🆕 POST /api/export/token
    billing.mjs         # 🆕 POST /api/webhooks/lemonsqueezy + GET /api/billing/portal
    me.mjs              # 🆕 GET /api/me  (خطة + credits + حالة الاشتراك)
supabase/
  schema.sql            # 🆕 كامل الـ DDL + RLS + دوال RPC (قسم 4)
src/saas/               # 🆕 كل كود SaaS في المتصفح معزول هنا
  config.js             # قراءة import.meta.env + isSaasEnabled()
  supabaseClient.js     # إنشاء العميل (lazy) — null إذا env غائبة
  auth.js               # signUp/signIn/signInWithGoogle/signOut/onAuthChange/getUser
  entitlements.js       # جلب /api/me + كاش بالذاكرة + can(feature), limits()
  sync.js               # مزامنة المشاريع (قسم 7)
  billing.js            # فتح Checkout + رابط بوابة الإدارة
  exportGate.js         # طلب توكن التصدير وتمريره للمصدّرين
  ui/
    accountMenu.js      # زر/قائمة الحساب في الشريط العلوي
    authModal.js        # نافذة تسجيل/دخول
    paywallModal.js     # نافذة الترقية (تُستدعى من أي بوابة ميزة)
    creditsBadge.js     # عدّاد credits في لوحة AI
landing/                # 🆕 موقع تسويقي ثابت مستقل (قسم 10)
docs/
  SAAS-PLAN.ar.md               # خطة العمل (موجودة)
  SAAS-IMPLEMENTATION-PLAN.ar.md # هذه الوثيقة
```

---

## 4. قاعدة البيانات — `supabase/schema.sql` (يُنفَّذ في محرر SQL في Supabase)

```sql
-- الخطط والصلاحيات
create type plan_t as enum ('free','pro','studio','ltd');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  plan plan_t not null default 'free',
  plan_expires_at timestamptz,            -- null للمجاني و ltd
  ls_customer_id text,                    -- Lemon Squeezy customer
  ls_subscription_id text,
  created_at timestamptz not null default now()
);

-- رصيد credits (صف واحد لكل مستخدم) + دفتر حركات
create table public.credit_balances (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  balance int not null default 0,
  monthly_grant int not null default 0,   -- ما يُعاد شحنه كل دورة
  granted_at timestamptz
);
create table public.credit_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  delta int not null,                     -- سالب = استهلاك
  kind text not null,                     -- 'ai_script' | 'tts' | 'grant' | 'purchase' | 'refund'
  meta jsonb,
  created_at timestamptz not null default now()
);

-- المشاريع السحابية (مرآة لـ IndexedDB)
create table public.cloud_projects (
  id text not null,                       -- نفس id المشروع المحلي
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  data jsonb not null,                    -- JSON المشروع كاملًا (نفس صيغة التصدير الحالية)
  thumb text,                             -- data URL مصغّرة
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- سجل استخدام (مراقبة الهامش)
create table public.usage_log (
  id bigint generated always as identity primary key,
  user_id uuid,
  action text not null,                   -- 'ai_complete' | 'tts' | 'export_token'
  provider text, model text,
  input_chars int, output_chars int,
  cost_estimate_usd numeric(10,6),
  created_at timestamptz not null default now()
);

-- إنشاء profile + رصيد تلقائيًا عند التسجيل
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email);
  insert into public.credit_balances (user_id, balance, monthly_grant) values (new.id, 15, 0); -- 15 credit تجربة
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- خصم ذرّي: يرجع الرصيد الجديد أو -1 عند عدم الكفاية
create or replace function public.spend_credits(p_user uuid, p_amount int, p_kind text, p_meta jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare new_balance int;
begin
  update credit_balances set balance = balance - p_amount
   where user_id = p_user and balance >= p_amount
   returning balance into new_balance;
  if new_balance is null then return -1; end if;
  insert into credit_ledger (user_id, delta, kind, meta) values (p_user, -p_amount, p_kind, p_meta);
  return new_balance;
end $$;

-- RLS: المستخدم يقرأ/يكتب صفوفه فقط؛ الجداول المالية قراءة فقط له، الكتابة عبر service-role
alter table public.profiles enable row level security;
alter table public.credit_balances enable row level security;
alter table public.credit_ledger enable row level security;
alter table public.cloud_projects enable row level security;
alter table public.usage_log enable row level security;
create policy "own profile read"  on public.profiles for select using (auth.uid() = id);
create policy "own balance read"  on public.credit_balances for select using (auth.uid() = user_id);
create policy "own ledger read"   on public.credit_ledger for select using (auth.uid() = user_id);
create policy "own projects all"  on public.cloud_projects for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- usage_log: بلا سياسات (service-role فقط)
```

**ثوابت الخطط** (تُعرَّف مرة واحدة في `server/lib/entitlements.mjs` وتُنسَخ قيمها إلى `src/saas/entitlements.js` للعرض فقط):

```js
export const PLANS = {
  free:   { maxProjects: 3,  maxExportHeight: 720,  watermark: true,  cloudSync: false, monthlyCredits: 0,   ttsTier: 'browser', seats: 1 },
  pro:    { maxProjects: -1, maxExportHeight: 1080, watermark: false, cloudSync: true,  monthlyCredits: 100, ttsTier: 'hq',      seats: 1 },
  studio: { maxProjects: -1, maxExportHeight: 2160, watermark: false, cloudSync: true,  monthlyCredits: 400, ttsTier: 'premium', seats: 3 },
  ltd:    { maxProjects: -1, maxExportHeight: 1080, watermark: false, cloudSync: true,  monthlyCredits: 60,  ttsTier: 'hq',      seats: 1 },
};
// أسعار الاستهلاك بالـ credits (خادميًا فقط):
export const COSTS = { ai_script: 5, ai_scene_edit: 1, tts_per_1k_chars: 1 };
```

---

## 5. خادم الـ API — مواصفة كل Endpoint

كل المسارات JSON. المصادقة: Header `Authorization: Bearer <supabase access_token>`؛ يتحقق الخادم عبر `supabase.auth.getUser(token)` (في `server/lib/supabase.mjs`). الأخطاء دائمًا بالشكل `{ error: { code, message } }` مع HTTP status مناسب. أضف CORS مثل `standalone.mjs` مقيدًا بـ `CORS_ORIGIN`.

### 5.1 `GET /api/me` — الهوية والصلاحيات
- Response: `{ plan, planExpiresAt, credits: { balance, monthlyGrant }, entitlements: PLANS[plan] }`
- منطق إضافي: إذا `plan_expires_at < now()` → أعِد الخطة `free` (لا تعدّل القاعدة؛ الـ webhook هو من يعدّل).

### 5.2 `POST /api/ai/complete` — وكيل AI بالـ credits
- Body: `{ provider, model, system, user, images?, searchEnabled?, kind }` — `kind` أحد `'ai_script' | 'ai_scene_edit'`.
- منطق: auth → ratelimit (10/دقيقة) → `spend_credits(user, COSTS[kind], kind, {provider,model})` عبر RPC؛ إن أرجعت `-1` → `402 { code: 'INSUFFICIENT_CREDITS' }` → استدعِ المزود بمفتاح الخادم (أعد استخدام منطق البناء في `src/ai/providers.js#completeJSON` — انقل الجزء المشترك لبناء الطلبات إلى ملف `src/ai/providerCore.js` قابل للاستيراد من الخادم والعميل معًا، بلا اعتماد على DOM) → سجّل في `usage_log` → أعد `{ text, creditsLeft }`.
- عند فشل المزود: أعد الـ credits (ledger بـ kind `'refund'`) ثم أعد الخطأ.

### 5.3 `POST /api/tts` — TTS الرسمي بالـ credits
- Body: `{ text, lang, voice?, speed? }` (سقف 5000 حرف كما في الخادم الحالي).
- منطق: مستخدم Pro/Studio/LTD فقط (المجاني → `403 FEATURE_LOCKED`) → خصم `ceil(len/1000) * tts_per_1k_chars` → استدعاء OpenAI `/v1/audio/speech` (model `gpt-4o-mini-tts`، صوت من قائمة ثابتة حسب `ttsTier`) → أعد `audio/mpeg` bytes مباشرة.
- إذا `ALLOW_EDGE_TTS=true` (وضع تطوير/محلي): مرّر إلى `edgeTTSNode.mjs` الحالي بلا خصم — يحافظ على تجربة التطوير الحالية.

### 5.4 `POST /api/export/token` — بوابة التصدير
- Body: `{ width, height, projectId }`.
- منطق: auth (الضيف → 401) → اجلب الخطة → إن كانت `watermark: false` و`height <= maxExportHeight` → وقّع JWT (`jose`, HS256, سر `EXPORT_TOKEN_SECRET`) بالحمولة `{ sub: userId, h: height, w: width, pid: projectId, exp: now+10min }` → `{ token }`. غير ذلك → `403 { code: 'UPGRADE_REQUIRED', maxHeight }`.
- **مهم**: التحقق من التوكن يحدث في العميل (قسم 6) — التوكن آلية "إذن موقّع" وليس سرًا؛ الغرض ربط إزالة العلامة بحساب مدفوع حقيقي.

### 5.5 `POST /api/webhooks/lemonsqueezy`
- تحقق توقيع HMAC-SHA256 من Header `X-Signature` بسر `LS_WEBHOOK_SECRET` على الجسد الخام (اقرأ الجسد قبل JSON.parse).
- الأحداث المعالجة (بـ `event_name` من `meta`):
  - `subscription_created` / `subscription_updated` / `subscription_resumed`: حدّد الخطة من `variant_id` (خريطة env: `LS_VARIANT_PRO`, `LS_VARIANT_STUDIO`) → حدّث `profiles.plan`, `plan_expires_at = renews_at`, `ls_customer_id`, `ls_subscription_id` → اضبط `credit_balances.monthly_grant` حسب الخطة وامنح دفعة الشهر فورًا (ledger kind `'grant'`).
  - `subscription_payment_success`: امنح `monthly_grant` (تجديد شهري).
  - `subscription_cancelled` / `subscription_expired`: عند `expired` → `plan='free'`, `monthly_grant=0` (الرصيد المتبقي لا يُصادر).
  - `order_created` مع `variant_id == LS_VARIANT_LTD` → `plan='ltd'` دائمًا. مع `LS_VARIANT_CREDITS_*` → أضف الرصيد المشترى (ledger `'purchase'`).
- **Idempotency**: خزّن `meta.event_id`؛ أنشئ جدولًا `webhook_events(event_id text primary key)` وتجاهل المكرر.
- Response دائمًا 200 بعد المعالجة الناجحة (LS يعيد المحاولة على غير 2xx).

### 5.6 `GET /api/billing/portal`
- auth → استدعِ LS API (`LS_API_KEY`) لجلب `customer_portal` URL للمشترك → `{ url }`.

### 5.7 بنية `server/api.mjs`
- انسخ نمط `standalone.mjs` (http.createServer, MIME, static من dist) وأضف Router بسيط: خريطة `method+path → handler`. لا Express.
- Health check: `GET /api/health` → `{ ok: true }`.
- أضف `Dockerfile` بسيط (node:22-alpine, `npm ci --omit=dev`, `node server/api.mjs`) و`npm run serve:api`.

---

## 6. العلامة المائية وبوابة التصدير (أهم قفل في المنتج)

### 6.1 رسم العلامة
- ملف جديد `src/engine/watermark.js`: دالة `drawWatermark(ctx, canvasW, canvasH)` ترسم نص "Made with Penolune — penolune.com" بخط semi-transparent (أبيض 55% فوق ظل داكن 25%) في الزاوية السفلية اليسرى (واليمنى في RTL لا يهم — التصدير ثابت LTR)، بحجم `max(14, canvasH * 0.03)px`.
- **نقطتا الالتحام**: داخل حلقة الإطارات في `Exporter` (`src/engine/exporter.js`) وفي `FastExporter` (`src/engine/fastExporter.js`) — بعد رسم الإطار مباشرة وقبل إرساله للترميز. أضف للصنفين خيار constructor: `{ exportAuth }`.

### 6.2 منطق البوابة — `src/saas/exportGate.js`
```js
// getExportAuth({width, height}) →
//  { allowed: true,  watermark: false, token }        // مدفوع + توكن صالح
//  { allowed: true,  watermark: true }                // مجاني/ضيف ضمن 720p
//  { allowed: false, reason: 'UPGRADE_REQUIRED' }     // دقة أعلى من حد الخطة
```
- إذا `!isSaasEnabled()` (لا env) → `{ allowed: true, watermark: false }` — الوضع المحلي الحالي يبقى بلا علامة (نسخة المطوّر).
- إذا SaaS مفعّل: ضيف أو free → علامة مائية إلزامية + سقف 720p (قلّص أبعاد التصدير إن لزم). مدفوع → اطلب `/api/export/token`؛ تحقق من التوكن محليًا (فك JWT والتحقق من `exp` و`h` — استخدم `jose` من npm للعميل أيضًا) ثم مرّر `watermark:false`.
- **تعديل `src/ui/topbar.js`**: في تدفق التصدير داخل `buildTopbar()`، قبل إنشاء المصدّر: `const auth = await getExportAuth(...)`. عند `UPGRADE_REQUIRED` → افتح `paywallModal` بدل التصدير. مرّر `{ exportAuth: auth }` للمصدّرين.
- **تعديل الدقة للمجاني**: إن كانت دقة المشروع أعلى من 720p للمستخدم المجاني، لا تمنع التصدير — صدِّر مصغّرًا إلى 720p (scale موحّد) وأظهر Toast يشرح ذلك مع زر ترقية.

### 6.3 اختبارات المرحلة
- `test/watermark.test.js`: `drawWatermark` ترسم على canvas وهمي (happy-dom) دون رمي أخطاء وبإحداثيات داخل الحدود.
- `test/exportGate.test.js`: منطق القرار الثلاثي أعلاه بكل حالاته (mock fetch).

---

## 7. المزامنة السحابية — `src/saas/sync.js`

- النموذج: **Last-write-wins** بالحقل `updated_at`، مشروعًا-مشروعًا، عبر `supabase-js` مباشرة (RLS يحمي) — بلا مرور على خادم الـ API.
- أضف إلى صف الفهرس المحلي في `projectStore` حقلين: `updatedAt` (حدّثه في `saveProject`) و`syncedAt`.
- الدوال: `syncUp(id)` (upsert إلى `cloud_projects`)، `syncDown()` (اجلب قائمة `id, name, updated_at, thumb` للمستخدم → نزّل ما هو أحدث من المحلي أو غير موجود)، `fullSync()` (down ثم up لكل ما `updatedAt > syncedAt`).
- التشغيل: عند تسجيل الدخول → `fullSync()`. بعد كل `saveProject` ناجح → `syncUp` مؤجل (debounce 10 ثوانٍ). عند `deleteProject` → حذف سحابي.
- الصلاحية: `cloudSync` في entitlements — المجاني لا يزامن (تجاهل صامت + شارة "سحابة مقفلة" في شاشة المشاريع تفتح paywall).
- الواجهة: في `src/ui/projects.js` أضف أيقونة حالة لكل مشروع (متزامن ☁️ / محلي فقط 💻 / جارٍ ⏳) عبر دالة يصدّرها `sync.js`.
- حجم `data`: مشاريع فيها صور data-URL قد تتجاوز حدود jsonb العملية؛ **القرار**: ارفض المزامنة للمشروع > 8MB JSON بإشعار لطيف ("هذا المشروع كبير — يبقى محليًا")، وسجّل TODO لتخزين الأصول في Storage لاحقًا. لا تبنِ R2 الآن.
- اختبار: `test/sync.test.js` — منطق المقارنة `updatedAt/syncedAt` واختيار الاتجاه، بـ mock كامل للشبكة.

---

## 8. تحويل AI و TTS إلى المسار المدفوع

### 8.1 `src/ai/providers.js`
- استخرج بناء طلبات المزودين (URL/Headers/Body لكل مزود) إلى `src/ai/providerCore.js` **بلا أي DOM/localStorage** — يستورده العميل (للوضع BYO-key كما اليوم) والخادم (`server/routes/ai.mjs`).
- أضف في `completeJSON` فرعًا أول: إذا `provider === 'penolune'` → نادِ `POST ${VITE_API_BASE}/api/ai/complete` بتوكن Supabase؛ عند `402 INSUFFICIENT_CREDITS` ارمِ خطأ مميزًا `CreditsError` تلتقطه الواجهة وتعرض شراء credits.

### 8.2 `src/ui/aiPanel.js`
- أضف خيار مزود جديد أول القائمة: **"Penolune AI (مضمّن)"** (`value: 'penolune'`) — يظهر فقط عند `isSaasEnabled()`، ويكون الافتراضي للمسجّلين. عند اختياره: أخفِ حقل API key، وأظهر `creditsBadge` (الرصيد من `/api/me`، يتحدث بعد كل توليد من `creditsLeft`).
- مستخدم مجاني يختار Penolune AI ورصيده التجريبي انتهى → paywall.
- خيارات BYO-key الحالية تبقى بلا أي تغيير.

### 8.3 `src/ai/builder.js` — TTS
- في دالة توليد الصوت (التي تنادي `edgeTTS()` ثم OpenAI مباشرة): أضف فرعًا أول — إذا SaaS مفعّل ومستخدم خطته `ttsTier !== 'browser'` → `POST ${VITE_API_BASE}/api/tts` وأعد data-URL من الـ MP3. الترتيب الجديد: **(1) Penolune TTS (2) BYO OpenAI key (السلوك الحالي) (3) edgeTTS إن كان مفعّلًا (4) speechSynthesis**.
- احذف أي نداء مباشر من المتصفح إلى StreamElements إن وُجد (ابحث في `src/` عن `streamelements`).

---

## 9. الهوية والواجهة (Auth UI)

### 9.1 `src/saas/auth.js` + `src/saas/supabaseClient.js`
- Lazy init؛ `isSaasEnabled()` = وجود `VITE_SUPABASE_URL && VITE_SUPABASE_ANON_KEY`.
- API: `getUser()`, `onAuthChange(cb)`, `signInEmail`, `signUpEmail`, `signInGoogle` (redirect), `signOut`, `getAccessToken()`.

### 9.2 `src/saas/ui/accountMenu.js` — يُركَّب من `buildTopbar()`
- ضيف: زر "تسجيل الدخول" → `authModal`. مسجّل: صورة/حرف أول + قائمة: البريد، الخطة الحالية + زر ترقية (يفتح `billing.js` checkout)، "إدارة الاشتراك" (`/api/billing/portal`)، الرصيد، تسجيل خروج.
- **الضيف يستخدم التطبيق بلا حساب** (كما اليوم) — الحساب يُطلب فقط عند: مزامنة، Penolune AI، إزالة العلامة المائية. لا تحجب الإقلاع بشاشة دخول أبدًا.

### 9.3 `src/saas/ui/paywallModal.js`
- نافذة واحدة معاد استخدامها: عنوان حسب السبب (`WATERMARK` / `RESOLUTION` / `CREDITS` / `CLOUD` / `PROJECT_LIMIT`)، مقارنة Free/Pro/Studio مختصرة، زرّا Checkout (روابط LS من env مع `checkout[custom][user_id]=<uuid>` لربط الطلب بالمستخدم — **إلزامي** ليعمل الـ webhook).
- بعد العودة من الدفع: poll على `/api/me` كل 3 ثوانٍ حتى تتغير الخطة (بحد 60 ثانية) ثم Toast نجاح.

### 9.4 حد المشاريع للمجاني
- في `src/ui/projects.js` عند إنشاء مشروع جديد: إذا SaaS مفعّل والخطة free وعدد المشاريع ≥ 3 → paywall بسبب `PROJECT_LIMIT`. (تحقق UX فقط — القيمة من `/api/me`.)

### 9.5 i18n
- كل المفاتيح الجديدة تُضاف لـ en/ar/tr. قائمة إلزامية (سمِّها بهذه الأسماء): `signIn, signUp, signOut, email, password, account, currentPlan, upgrade, manageSubscription, credits, creditsLeft, buyCredits, watermarkNotice, freeExportLimit, upgradeToRemove, cloudSynced, localOnly, syncing, cloudLocked, projectLimitReached, insufficientCredits, penoluneAI, paywallTitleWatermark, paywallTitleResolution, paywallTitleCredits, paywallTitleCloud, paywallTitleProjects, planFree, planPro, planStudio, perMonth, checkoutSuccess, portalError, authError, checkEmail`.

---

## 10. الموقع التسويقي والصفحات القانونية — `landing/`

- موقع ثابت مستقل (HTML/CSS نقي، بلا build): `index.html` (إنجليزية) و`ar/index.html` (عربية RTL) — Hero بفيديو منتج، الميزات الأربع القاتلة (عربي أولًا، AI Director، في المتصفح، تصدير فوري)، جدول أسعار (Free/Pro 12$/Studio 29$ + سنوي)، FAQ، CTA إلى التطبيق.
- صفحات: `terms.html`, `privacy.html`, `refunds.html` (14 يومًا), `credits.html` (إسناد مجموعات الأيقونات — انقل محتوى `THIRD-PARTY-NOTICES.md` ووسّعه بقائمة مجموعات Iconify المستخدمة في `src/data/online.js` مع رخصها؛ **أزل من `COLOR_PREFIXES`/`LINE_PREFIXES` أي مجموعة رخصتها لا تسمح بالاستخدام التجاري** — راجع كل مجموعة عبر بيانات Iconify collections API واحتفظ بقرارك في تعليق فوق القائمة).
- التطبيق يضيف روابط Terms/Privacy في نافذة التسجيل وفي `help.js`.

---

## 11. مراحل التنفيذ بالترتيب + معايير القبول

> نفّذ بالترتيب. لا تبدأ مرحلة قبل اجتياز قبول سابقتها. خطوات 🔑 يدوية للمالك.

### المرحلة A — الأساس (يوم 1–2)
1. 🔑 إنشاء مشروع Supabase + تفعيل Google OAuth + تنفيذ `schema.sql`.
2. أنشئ `supabase/schema.sql`, `src/saas/config.js`, `supabaseClient.js`, `auth.js`.
3. أضف deps: `@supabase/supabase-js`, `jose`. أنشئ `.env.example` بكل المتغيرات (قسم 12).
4. `accountMenu` + `authModal` + i18n keys.
- **قبول**: بلا env → التطبيق مطابق لليوم بالبكسل. مع env → تسجيل/دخول/خروج يعمل (بريد + Google)، وقائمة الحساب تعرض البريد. `npm test` أخضر.

### المرحلة B — الخادم والصلاحيات (يوم 3–5)
1. `server/api.mjs` + `lib/*` + `routes/me.mjs` + Dockerfile + `serve:api`.
2. `src/saas/entitlements.js` (كاش 60 ثانية، إعادة جلب عند auth change).
- **قبول**: `curl /api/health` يعمل؛ `/api/me` بتوكن صالح يعيد الخطة free والرصيد 15؛ بلا توكن → 401.

### المرحلة C — بوابة التصدير والعلامة المائية (يوم 6–8)
- كما في القسم 6 كاملًا.
- **قبول**: ضيف يصدّر MP4 720p بعلامة مائية ظاهرة؛ مستخدم عُدّلت خطته يدويًا في القاعدة إلى pro يصدّر 1080p نظيفًا؛ مشروع 1080p لمجاني يخرج 720p مع Toast. اختبارا القسم 6.3 خضراوان.

### المرحلة D — AI Proxy + Credits + TTS (يوم 9–12)
- الأقسام 5.2، 5.3، 8 كاملة + `creditsBadge`.
- **قبول**: مستخدم جديد يولّد فيديو AI كاملًا (سكربت + TTS) عبر "Penolune AI" بلا أي مفتاح، ورصيده ينقص بالقيم الصحيحة؛ عند نفاده تظهر paywall؛ BYO-key يعمل كما قبل؛ `usage_log` يمتلئ.

### المرحلة E — المزامنة السحابية (يوم 13–15)
- القسم 7 كاملًا.
- **قبول**: سجّل دخولًا على متصفحين، عدّل مشروعًا في الأول → يظهر محدثًا في الثاني بعد `fullSync`؛ الحذف ينعكس؛ المجاني يرى القفل.

### المرحلة F — الدفع (يوم 16–19)
1. 🔑 إنشاء متجر Lemon Squeezy + منتجات/variants (Pro شهري/سنوي، Studio شهري/سنوي، LTD، حزمتا credits) + webhook URL + الأسرار في env.
2. `routes/billing.mjs` (القسم 5.5–5.6) + `src/saas/billing.js` + `paywallModal` النهائية + ربط كل البوابات بها.
- **قبول**: شراء تجريبي (LS test mode) يقلب الخطة إلى pro خلال ثوانٍ ويمنح 100 credit؛ الإلغاء ثم انتهاء المدة يعيد free؛ إعادة إرسال نفس الـ webhook لا تكرر المنح (idempotency)؛ شراء credits يضيف الرصيد.

### المرحلة G — الصقل والإطلاق (يوم 20–25)
1. `landing/` كاملة + الصفحات القانونية + صفحة الإسناد + تنقية قوائم Iconify (قسم 10).
2. PostHog (أحداث: `signup, first_export, export_free_watermarked, paywall_shown, checkout_started, subscribed, ai_generate, credits_out`) + Sentry — كلاهما خلف env.
3. مراجعة أمنية ذاتية: rate limits على كل POST، تحقق أحجام الأجساد، CORS مقيد، لا سر في bundle العميل (`grep -r "sk-" dist/ = فارغ`، تحقق يدويًا من dist).
4. حدّث `README.md` (قسم SaaS للتطوير المحلي: `npm run dev` بلا env = وضع محلي كامل).
- **قبول النهائي (E2E يدوي)**: مستخدم غريب على نشرة الإنتاج: يسجل → يولّد فيديو AI → يصطدم بالعلامة → يدفع (test mode) → يصدّر نظيفًا → مشاريعه تتزامن. كل `npm test` أخضر.

---

## 12. مرجع متغيرات البيئة (`.env.example` — أنشئه حرفيًا)

```bash
# ── Client (Vite) ──────────────────────────────
VITE_SUPABASE_URL=            # https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=
VITE_API_BASE=                # https://api.penolune.com (فارغ = نفس الأصل)
VITE_LS_CHECKOUT_URL_PRO=     # رابط checkout لخطة Pro (شهري)
VITE_LS_CHECKOUT_URL_PRO_Y=
VITE_LS_CHECKOUT_URL_STUDIO=
VITE_LS_CHECKOUT_URL_STUDIO_Y=
VITE_LS_CHECKOUT_URL_CREDITS_S=   # حزمة credits صغيرة
VITE_LS_CHECKOUT_URL_CREDITS_L=
VITE_POSTHOG_KEY=
VITE_SENTRY_DSN=

# ── Server ─────────────────────────────────────
PORT=3939
CORS_ORIGIN=                  # https://app.penolune.com
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
EXPORT_TOKEN_SECRET=          # 64+ حرف عشوائي
OPENAI_API_KEY=               # TTS + AI
GEMINI_API_KEY=
ANTHROPIC_API_KEY=
LS_API_KEY=
LS_WEBHOOK_SECRET=
LS_VARIANT_PRO=               # variant IDs أرقام
LS_VARIANT_PRO_Y=
LS_VARIANT_STUDIO=
LS_VARIANT_STUDIO_Y=
LS_VARIANT_LTD=
LS_VARIANT_CREDITS_S=         # + عدد credits لكل حزمة:
LS_CREDITS_S_AMOUNT=100
LS_VARIANT_CREDITS_L=
LS_CREDITS_L_AMOUNT=500
ALLOW_EDGE_TTS=false
```

---

## 13. خارج النطاق — ممنوع على المنفّذ بناؤه الآن

- فرق/مقاعد متعددة (seats في PLANS للعرض فقط)، تعاون لحظي/CRDT، سوق قوالب، API عام، White-label، تخزين أصول في R2/Storage، تطبيق سطح مكتب، تسعير إقليمي (يُدار من لوحة LS لاحقًا بلا كود)، أي إعادة هيكلة لملفات المحرك الحالية غير المذكورة هنا، أي تغيير في تنسيق JSON للمشروع.

## 14. ملاحظات تسليم أخيرة للمنفّذ

- ابدأ بقراءة: `src/main.js`, `src/ui/app.js`, `src/ui/topbar.js`, `src/data/projectStore.js`, `src/engine/exporter.js`, `src/ai/builder.js`, `src/ai/providers.js`, `src/ui/i18n.js`, `server/standalone.mjs` — بهذا الترتيب.
- يوجد عمل غير مكتمل غير مرتبط بالخطة في شجرة العمل (ميزة مساعدة `src/ui/help.js` وتعديلات مرافقة) — إن كان غير مُودَع عند بدئك، أودعه أولًا في commit مستقل `feat(help): ...` قبل أول commit لك من هذه الخطة.
- عند اكتمال كل مرحلة اكتب سطرًا في `docs/SAAS-PROGRESS.md`: التاريخ، المرحلة، حالة القبول، أي انحراف عن الخطة وسببه.

*آخر تحديث: 2026-07-10.*
