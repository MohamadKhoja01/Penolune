// Renders the optional AI Director modal panel with script editor and builder controls.
import { h, icon, toast } from './components.js';
import { t } from './i18n.js';
import { generateScript, completeJSON, normalizeScene } from '../ai/providers.js';
import { buildProject, estimateSpeechDuration, generateVoiceoverAudio } from '../ai/builder.js';
import { VOICE_CATALOG, voiceId, resolveVoice } from '../ai/voices.js';
import { searchIcons, iconUrl } from '../data/online.js';
import { narrationWindows, naturalDrawTime } from '../ai/timing.js';

let modalEl = null;

export function showAiPanel(app) {
  if (modalEl) {
    modalEl.remove();
    modalEl = null;
  }

  // Recommended models list
  const modelsList = {
    gemini: [
      { id: 'gemini-2.5-flash', name: t('modelGemini25Flash') || 'Gemini 2.5 Flash (Recommended)' },
      { id: 'gemini-2.5-pro', name: t('modelGemini25Pro') || 'Gemini 2.5 Pro (Reasoning)' },
      { id: 'gemini-1.5-flash', name: t('modelGemini15Flash') || 'Gemini 1.5 Flash (Legacy)' },
      { id: 'gemini-1.5-pro', name: t('modelGemini15Pro') || 'Gemini 1.5 Pro (Legacy)' }
    ],
    openai: [
      { id: 'gpt-5.6-sol', name: t('modelOpenAi56Sol') || 'GPT-5.6 Sol (Recommended)' },
      { id: 'gpt-4o-mini', name: t('modelOpenAiMini') || 'GPT-4o Mini (Legacy)' },
      { id: 'gpt-4o', name: t('modelOpenAiPro') || 'GPT-4o (Legacy)' },
      { id: 'o3-mini', name: t('modelOpenAiO3Mini') || 'o3-mini (Reasoning)' }
    ],
    claude: [
      { id: 'claude-fable-5', name: t('modelClaudeFable5') || 'Claude Fable 5 (Recommended)' },
      { id: 'claude-opus-4-8', name: t('modelClaudeOpus48') || 'Claude Opus 4.8 (Reasoning Flagship)' },
      { id: 'claude-sonnet-5', name: t('modelClaudeSonnet5') || 'Claude Sonnet 5' },
      { id: 'claude-haiku-4-5', name: t('modelClaudeHaiku45') || 'Claude Haiku 4.5' }
    ],
    deepseek: [
      { id: 'deepseek-chat', name: t('modelDeepSeekV3') || 'DeepSeek V3 (Chat)' },
      { id: 'deepseek-reasoner', name: t('modelDeepSeekR1') || 'DeepSeek R1 (Reasoner)' }
    ],
    custom: [
      { id: 'llama3', name: 'Llama 3' },
      { id: 'mistral', name: 'Mistral' },
      { id: 'qwen2.5', name: 'Qwen 2.5' },
      { id: 'deepseek-r1', name: 'DeepSeek R1 (Local)' }
    ]
  };

  // Load saved configuration from localStorage
  let provider = localStorage.getItem('ai_provider') || 'gemini';
  let apiKey = localStorage.getItem('ai_apikey') || '';
  let model = localStorage.getItem('ai_model') || '';
  let customEndpoint = localStorage.getItem('ai_custom_endpoint') || '';
  let isVoiceEnabled = localStorage.getItem('ai_voice_enabled') !== 'false';
  let ttsVoice = localStorage.getItem('tts_voice') || 'random';
  let isSearchEnabled = localStorage.getItem('ai_search_enabled') === 'true';
  let targetDuration = localStorage.getItem('ai_target_duration') || 'simple';
  if (!['shorts', 'simple', 'standard', 'youtube'].includes(targetDuration)) {
    if (targetDuration === 'extended') targetDuration = 'standard';
    else targetDuration = 'simple';
  }
  let prompt = '';

  // Validate model matches the provider on startup to prevent "Other" input box showing
  const providerModels = modelsList[provider] || [];
  if (provider !== 'custom' && model && !providerModels.some(m => m.id === model)) {
    model = providerModels[0]?.id || '';
    localStorage.setItem('ai_model', model);
  }
  // Default to the provider's recommended model up front so the collapsed settings summary
  // (provider + model on the accordion header) is accurate on the very first open.
  if (!model && provider !== 'custom' && providerModels[0]) {
    model = providerModels[0].id;
    localStorage.setItem('ai_model', model);
  }

  let phase = 'input'; // 'input' | 'preview' | 'loading'
  let script = null;   // Generated script JSON
  let progress = 0;
  let progressMsg = '';

  let visualStyle = localStorage.getItem('ai_visual_style') || 'mixed';

  const saveSettings = () => {
    localStorage.setItem('ai_provider', provider);
    localStorage.setItem('ai_apikey', apiKey);
    localStorage.setItem('ai_model', model);
    localStorage.setItem('ai_custom_endpoint', customEndpoint);
    localStorage.setItem('ai_voice_enabled', String(isVoiceEnabled));
    localStorage.setItem('tts_voice', ttsVoice);
    localStorage.setItem('ai_search_enabled', String(isSearchEnabled));
    localStorage.setItem('ai_target_duration', targetDuration);
    localStorage.setItem('ai_visual_style', visualStyle);
  };

  // Ask the model to rewrite ONE scene in place, keeping the language and topic but making it fresh
  // and avoiding icons already used by the other scenes. Returns a normalized scene object.
  const regenerateScene = async (sIdx) => {
    const scene = script.scenes[sIdx];
    const lang = script.lang || 'en';
    const otherIcons = [];
    script.scenes.forEach((s, i) => {
      if (i === sIdx) return;
      (s.elements || []).forEach((el) => { if (el.kind === 'icon' && el.icon) otherIcons.push(el.icon); });
    });
    const system =
      'You are the AI Director for a whiteboard explainer video. Rewrite ONE scene of an existing '
      + 'script, keeping the same language and overall topic but making it fresh and clearly distinct '
      + 'from the other scenes. Return ONLY JSON (no markdown) for a SINGLE scene with this schema: '
      + '{"name":"...","layout":"split|comparison|steps|central","narration":"...","elements":['
      + '{"kind":"title|icon|bullet|text","text":"...","icon":"single_english_keyword","label":"..."}]}. '
      + 'Use 1 title + 3-5 icon elements (each icon a single concrete English keyword) + at most 2 short '
      + 'text/bullet elements. Do NOT reuse any of these icons already used elsewhere: '
      + (otherIcons.join(', ') || 'none') + '.';
    const user = JSON.stringify({
      title: script.title, lang,
      otherScenes: script.scenes.filter((_, i) => i !== sIdx).map((s) => ({ name: s.name, narration: s.narration })),
      sceneToRewrite: { name: scene.name, layout: scene.layout, narration: scene.narration },
    });
    const out = await completeJSON({
      provider, apiKey, model: model || undefined,
      customEndpoint: provider === 'custom' ? customEndpoint : undefined,
      system, user,
    });
    const ns = out && (Array.isArray(out.elements) ? out : out.scene || (Array.isArray(out.scenes) && out.scenes[0]));
    if (!ns) throw new Error('bad scene');
    return normalizeScene(ns, scene.name);
  };

  const render = () => {
    const rtl = t('dir') === 'rtl';
    const backdrop = h('div', { class: 'modal-backdrop', style: { direction: t('dir') } });
    
    const container = h('div', { 
      class: 'modal', 
      style: { 
        width: phase === 'preview' ? '760px' : '480px', 
        maxWidth: '95vw',
        maxHeight: '90vh',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
        padding: '24px'
      } 
    });
    backdrop.appendChild(container);

    // --- Header ---
    const header = h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
      h('h2', { style: { margin: 0, fontSize: '20px', fontWeight: '900', color: 'var(--accent)' } }, t('aiDirector')),
      h('button', {
        class: 'btn small',
        title: t('close'),
        style: { background: 'transparent', border: 'none', cursor: 'pointer', padding: '0 4px' },
        onClick: () => { if (modalEl) modalEl.remove(); modalEl = null; }
      }, icon('x', 16))
    );
    container.appendChild(header);

    // --- Phase 1: Prompt first, settings in a collapsed accordion ---
    if (phase === 'input') {
      const form = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto', flex: '1', paddingInlineEnd: '4px' } });

      // The prompt comes FIRST — it is the one thing every generation needs. All provider/voice
      // settings live in a collapsed accordion below, so the Generate button is visible without
      // scrolling even at 800px viewport height.
      const promptText = h('textarea', {
        rows: 5,
        placeholder: rtl ? 'مثال: اشرح عملية البناء الضوئي في النباتات بشكل مبسط...' : 'Example: Explain photosynthesis in plants in a simple way...',
        style: { width: '100%', padding: '8px', borderRadius: '6px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)', resize: 'vertical' },
        onInput: (e) => { prompt = e.target.value; }
      }, prompt);
      form.appendChild(h('div', { class: 'field' }, h('label', {}, t('promptLabel') || 'Describe your video concept'), promptText));

      // Settings accordion (provider / key / model / voice / search / style / length). Open state
      // persists across sessions; when collapsed the header shows the current provider + model.
      const settingsOpen = localStorage.getItem('ai_settings_open') === '1';
      const provDisplay = { gemini: 'Google Gemini', openai: 'OpenAI ChatGPT', claude: 'Anthropic Claude', deepseek: 'DeepSeek AI', custom: t('customEndpoint') }[provider] || provider;
      const settingsBody = h('div', { style: { display: settingsOpen ? 'flex' : 'none', flexDirection: 'column', gap: '12px', padding: '2px 12px 12px' } });
      const settingsHead = h('button', {
        type: 'button', class: 'acc-head', style: { padding: '10px 12px' },
        onClick: () => { localStorage.setItem('ai_settings_open', settingsOpen ? '0' : '1'); render(); },
      },
        h('span', { style: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '2px', minWidth: '0' } },
          h('span', { class: 'acc-title' }, t('aiSettings')),
          settingsOpen ? null : h('span', { style: { fontSize: '11px', color: 'var(--text-dim)', fontWeight: '400' } },
            t('aiSettingsSummary', { provider: provDisplay, model: model || '—' })),
        ),
        h('span', { class: 'acc-chevron' }, '▾'),
      );
      form.appendChild(h('div', { class: 'acc' + (settingsOpen ? '' : ' collapsed'), style: { border: '1px solid var(--border)', borderRadius: '8px' } }, settingsHead, settingsBody));

      // Provider selector
      const provSel = h('select', { 
        style: { width: '100%', padding: '8px', borderRadius: '6px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)' },
        onChange: (e) => { 
          provider = e.target.value; 
          // Automatically reset to the new provider's default model to prevent "Other" input box popping up
          model = modelsList[provider]?.[0]?.id || '';
          saveSettings(); 
          render(); 
        }
      },
        h('option', { value: 'gemini', selected: provider === 'gemini' }, 'Google Gemini'),
        h('option', { value: 'openai', selected: provider === 'openai' }, 'OpenAI ChatGPT'),
        h('option', { value: 'claude', selected: provider === 'claude' }, 'Anthropic Claude'),
        h('option', { value: 'deepseek', selected: provider === 'deepseek' }, 'DeepSeek AI'),
        h('option', { value: 'custom', selected: provider === 'custom' }, t('customEndpoint') || 'Custom OpenAI Endpoint')
      );
      settingsBody.appendChild(h('div', { class: 'field' }, h('label', {}, t('provider') || 'Provider'), provSel));

      // API Key input
      const keyInput = h('input', { 
        type: 'password', 
        value: apiKey, 
        placeholder: 'sk-...',
        style: { width: '100%', padding: '8px', borderRadius: '6px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)' },
        onInput: (e) => { apiKey = e.target.value; saveSettings(); }
      });
      settingsBody.appendChild(h('div', { class: 'field' }, h('label', {}, t('apiKey') || 'API Key'), keyInput));

      // Custom endpoint (only for custom provider)
      if (provider === 'custom') {
        const endInput = h('input', { 
          type: 'text', 
          value: customEndpoint, 
          placeholder: 'http://localhost:11434/v1/chat/completions',
          style: { width: '100%', padding: '8px', borderRadius: '6px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)' },
          onInput: (e) => { customEndpoint = e.target.value; saveSettings(); }
        });
        settingsBody.appendChild(h('div', { class: 'field' }, h('label', {}, t('endpointUrl') || 'Endpoint URL'), endInput));
      }

      // Recommended models are already defined in modelsList at the parent function scope

      const providerModels = modelsList[provider] || [];
      const isCustomModel = model && !providerModels.some(m => m.id === model);
      let selectedModelOpt = isCustomModel ? 'other' : (model || (providerModels[0]?.id || ''));

      // Auto initialize default recommended model if empty
      if (!model && providerModels[0]) {
        model = providerModels[0].id;
        saveSettings();
      }

      const modelSelect = h('select', {
        style: { width: '100%', padding: '8px', borderRadius: '6px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)' },
        onChange: (e) => {
          const val = e.target.value;
          if (val === 'other') {
            model = '';
          } else {
            model = val;
          }
          saveSettings();
          render();
        }
      },
        ...providerModels.map(m => h('option', { value: m.id, selected: selectedModelOpt === m.id }, m.name)),
        h('option', { value: 'other', selected: selectedModelOpt === 'other' }, t('otherModelOption'))
      );

      settingsBody.appendChild(h('div', { class: 'field' }, h('label', {}, t('modelName') || 'Model'), modelSelect));

      // Show custom model text input if 'other' is selected or custom provider is selected
      if (selectedModelOpt === 'other' || provider === 'custom') {
        const customModelInput = h('input', {
          type: 'text',
          value: model,
          placeholder: provider === 'gemini' ? 'gemini-3.5-flash' : provider === 'openai' ? 'gpt-5.6-sol' : provider === 'claude' ? 'claude-fable-5' : provider === 'deepseek' ? 'deepseek-chat' : 'llama3',
          style: { width: '100%', padding: '8px', borderRadius: '6px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)', marginTop: '6px' },
          onInput: (e) => { model = e.target.value; saveSettings(); }
        });
        settingsBody.appendChild(h('div', { class: 'field', style: { marginTop: '-4px' } }, h('label', { style: { fontSize: '11px', color: 'var(--text-dim)' } }, t('customModelLabel')), customModelInput));
      }

      // Voiceover toggle
      const voiceCheck = h('input', { 
        type: 'checkbox', 
        checked: isVoiceEnabled,
        onChange: (e) => { isVoiceEnabled = e.target.checked; saveSettings(); }
      });
      settingsBody.appendChild(h('label', { style: { display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: '8px 0' } },
        voiceCheck,
        h('span', {}, t('voiceover') || 'Enable Audio Narration (Voiceover)')
      ));

      // Narrator voice selector — free Edge neural voices, male & female, grouped by language.
      // 'random' (default) lets the AI pick a fitting voice for the video's language; a specific
      // pick is honored whenever the generated video is in that voice's language.
      const langGroupNames = { ar: 'العربية', en: 'English', tr: 'Türkçe' };
      const genderMark = (g) => (g === 'f' ? (rtl ? '(أنثى)' : '(Female)') : (rtl ? '(ذكر)' : '(Male)'));
      // Standout voices lead each group with a "[Best]" word marker as a quality hint; the automatic
      // option picks a random voice from the WHOLE group (natural randomness across every dialect).
      const voiceOption = (v) => h('option', { value: voiceId(v), selected: ttsVoice === voiceId(v) },
        `${v.top ? (rtl ? '[مميز] ' : '[Best] ') : ''}${v.label} ${genderMark(v.gender)}`);
      const voiceSelect = h('select', {
        style: { width: '100%', padding: '8px', borderRadius: '6px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)' },
        onChange: (e) => { ttsVoice = e.target.value; saveSettings(); }
      },
        h('option', { value: 'random', selected: ttsVoice === 'random' }, t('voiceRandom') || 'Automatic — a random voice for the language'),
        ...Object.entries(VOICE_CATALOG).map(([lg, voices]) =>
          h('optgroup', { label: langGroupNames[lg] || lg },
            ...[...voices].sort((a, b) => (b.top ? 1 : 0) - (a.top ? 1 : 0)).map(voiceOption)
          )
        )
      );
      settingsBody.appendChild(h('div', { class: 'field' }, h('label', {}, t('narratorVoice') || 'Narrator voice'), voiceSelect));

      // Smart search toggle
      const searchCheck = h('input', {
        type: 'checkbox',
        checked: isSearchEnabled,
        onChange: (e) => { isSearchEnabled = e.target.checked; saveSettings(); }
      });
      settingsBody.appendChild(h('label', { style: { display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: '8px 0' } },
        searchCheck,
        h('span', {}, t('smartSearch') || 'Search the internet & summarize books/articles')
      ));

      // Visual Style selector
      const styleSelect = h('select', {
        style: { width: '100%', padding: '8px', borderRadius: '6px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)' },
        onChange: (e) => {
          visualStyle = e.target.value;
          saveSettings();
        }
      },
        h('option', { value: 'mixed', selected: visualStyle === 'mixed' }, rtl ? 'مزيج تلقائي (ملون للأشياء وخطوط للأفكار)' : 'Mixed Auto (Color for objects, lines for concepts)'),
        h('option', { value: 'color', selected: visualStyle === 'color' }, rtl ? 'ملون بالكامل (رسوم ملونة زاهية)' : 'Vivid Color Only (Flat illustrations)'),
        h('option', { value: 'line', selected: visualStyle === 'line' }, rtl ? 'خطي بالكامل (أبيض وأسود مبسط)' : 'Monochrome Line Art Only (Black & White)')
      );
      settingsBody.appendChild(h('div', { class: 'field', style: { marginTop: '8px' } }, h('label', {}, rtl ? 'النمط البصري للرسومات:' : 'Visual Drawing Style:'), styleSelect));

      // Duration selector
      const durationSelect = h('select', {
        style: { width: '100%', padding: '8px', borderRadius: '6px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)' },
        onChange: (e) => {
          targetDuration = e.target.value;
          saveSettings();
        }
      },
        h('option', { value: 'shorts', selected: targetDuration === 'shorts' }, t('durationShorts') || 'Very Short Video (Shorts/Reels)'),
        h('option', { value: 'simple', selected: targetDuration === 'simple' }, t('durationSimple') || 'Simple Video (up to 2 mins)'),
        h('option', { value: 'standard', selected: targetDuration === 'standard' }, t('durationStandard') || 'Standard Video (3 to 5 mins)'),
        h('option', { value: 'youtube', selected: targetDuration === 'youtube' }, t('durationYoutube') || 'YouTube Long Video (8 to 15 mins)')
      );
      settingsBody.appendChild(h('div', { class: 'field', style: { marginTop: '8px' } }, h('label', {}, t('targetVideoLength') || 'Target Video Length:'), durationSelect));

      container.appendChild(form);

      // Actions
      const actions = h('div', { class: 'actions' },
        h('button', { class: 'btn', onClick: () => { if (modalEl) modalEl.remove(); modalEl = null; } }, t('cancel')),
        h('button', { 
          class: 'btn primary', 
          onClick: async () => {
            if (!apiKey && provider !== 'custom') {
              toast(t('apiKeyRequired') || 'Please enter an API Key first.', 'danger');
              return;
            }
            if (!prompt.trim()) {
              toast(t('promptRequired') || 'Please enter a description first.', 'danger');
              return;
            }
            let stepsTimer = null;
            try {
              phase = 'loading';
              progressMsg = t('connectingAi');
              progress = 20;
              render();

              // Dynamic step-by-step progress messages during AI script generation
              let stepIdx = 0;
              const steps = [
                { prg: 25, msg: t('connectingAi') },
                { prg: 40, msg: t('dir') === 'rtl' ? 'جاري تحليل الفكرة وبناء الهيكل العام للمشاهد...' : 'Analyzing concept and structuring scenes...' },
                { prg: 55, msg: t('dir') === 'rtl' ? 'جاري كتابة التعليق الصوتي وصياغة السرد...' : 'Drafting voiceover narration and dialog...' },
                { prg: 70, msg: t('dir') === 'rtl' ? 'جاري تصميم وتوزيع العناصر المرئية والأيقونات...' : 'Designing visual layouts and selecting icons...' },
                { prg: 85, msg: t('dir') === 'rtl' ? 'جاري استكمال كتابة السيناريو وتهيئة المزامنة...' : 'Compiling script and matching timings...' }
              ];
              stepsTimer = setInterval(() => {
                if (phase !== 'loading' || stepIdx >= steps.length - 1) {
                  clearInterval(stepsTimer);
                  return;
                }
                stepIdx++;
                progress = steps[stepIdx].prg;
                progressMsg = steps[stepIdx].msg;
                render();
              }, 4500);

              script = await generateScript({
                provider,
                apiKey,
                model: model || undefined,
                prompt,
                customEndpoint: provider === 'custom' ? customEndpoint : undefined,
                searchEnabled: isSearchEnabled,
                durationMode: targetDuration
              });

              // Force voice setting matches user override
              script.voice = { enabled: isVoiceEnabled, lang: script.lang || 'en' };
              precalculateScriptTimings(script);

              phase = 'preview';
              render();
            } catch (err) {
              toast(t('aiGenerateFailed', { msg: err.message }) || `Error: ${err.message}`, 'danger');
              phase = 'input';
              render();
            } finally {
              if (stepsTimer) clearInterval(stepsTimer);
            }
          }
        }, t('generateScript') || 'Generate Script')
      );
      container.appendChild(actions);

    } else if (phase === 'preview') {
      // --- Phase 2: Interactive Script Preview & Edit ---
      const preview = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '14px', overflowY: 'auto', flex: '1', paddingRight: '4px' } });

      // Title input
      const titleInput = h('input', {
        type: 'text',
        value: script.title || '',
        style: { width: '100%', padding: '10px', fontSize: '16px', fontWeight: 'bold', borderRadius: '6px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)' },
        onInput: (e) => { script.title = e.target.value; }
      });
      preview.appendChild(h('div', { class: 'field' }, h('label', {}, t('videoTitle') || 'Video Title'), titleInput));

      // Friendly guide box to explain preview capabilities
      const guideBox = h('div', {
        style: {
          background: 'rgba(59, 130, 246, 0.1)',
          border: '1px solid rgba(59, 130, 246, 0.2)',
          borderRadius: '8px',
          padding: '10px 12px',
          fontSize: '12px',
          color: 'var(--text)',
          lineHeight: '1.5',
          marginBottom: '14px',
          display: 'flex',
          gap: '8px',
          alignItems: 'flex-start'
        }
      },
        h('span', { style: { fontSize: '12px', fontWeight: 'bold', color: 'var(--accent)' } }, rtl ? '[توضيح]' : '[Guide]'),
        h('div', {},
          rtl 
            ? 'هنا يمكنك مراجعة وتعديل السيناريو قبل تحويله لفيديو. اضغط على زر "تجربة وتوليد الصوت" لتجربة نطق كل مشهد، واضغط على الرسوم المقترحة بالأسفل لاستبدالها فوراً، أو اضبط أزمنة الرسم والتوقف بالثواني كما تشاء!'
            : 'Here you can review and edit your script before building the video. Click the "Generate & Listen" button to preview scene narration, click any suggested icons to swap them, or adjust delays and drawing speeds in seconds as you wish!'
        )
      );
      preview.appendChild(guideBox);

      // Global Narrator voice selector inside Phase 2 (Preview Phase)
      const langGroupNames = { ar: 'العربية', en: 'English', tr: 'Türkçe' };
      const genderMark = (g) => (g === 'f' ? (rtl ? '(أنثى)' : '(Female)') : (rtl ? '(ذكر)' : '(Male)'));
      const voiceOption = (v) => h('option', { value: voiceId(v), selected: ttsVoice === voiceId(v) },
        `${v.top ? (rtl ? '[مميز] ' : '[Best] ') : ''}${v.label} ${genderMark(v.gender)}`);
      
      const previewVoiceSelect = h('select', {
        style: { width: '100%', padding: '8px', borderRadius: '6px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)', fontSize: '13px' },
        onChange: (e) => {
          ttsVoice = e.target.value;
          localStorage.setItem('tts_voice', ttsVoice);
          saveSettings();
          toast(rtl ? `تم تغيير الصوت. يمكنك الضغط على "تجربة وتوليد الصوت" بالأسفل لسماع النبرة الجديدة!` : `Voice updated. Click "Generate & Listen" on any scene below to hear it!`, 'info');
          render();
        }
      },
        h('option', { value: 'random', selected: ttsVoice === 'random' }, t('voiceRandom') || 'Automatic — random voice'),
        ...Object.entries(VOICE_CATALOG).map(([lg, voices]) =>
          h('optgroup', { label: langGroupNames[lg] || lg },
            ...[...voices].sort((a, b) => (b.top ? 1 : 0) - (a.top ? 1 : 0)).map(voiceOption)
          )
        )
      );
      
      preview.appendChild(h('div', { class: 'field', style: { marginBottom: '14px' } }, h('label', {}, rtl ? 'صوت المعلق الصوتي للفيديو:' : 'Narrator voice for this video:'), previewVoiceSelect));

      // Scenes container
      const scenesList = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px' } });
      script.scenes.forEach((scene, sIdx) => {
        const sceneCard = h('div', { 
          style: { 
            background: 'var(--bg-2)', 
            border: '1px solid var(--border)', 
            borderRadius: '10px', 
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px'
          } 
        });

        // Scene header row
        const cardHeader = h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: '8px' } },
          h('input', {
            type: 'text',
            value: scene.name || '',
            style: { background: 'transparent', border: 'none', color: 'var(--accent)', fontWeight: 'bold', fontSize: '14px', width: '200px' },
            onInput: (e) => { scene.name = e.target.value; }
          }),
          h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
            // Layout selector
            h('span', { style: { fontSize: '11px', color: 'var(--text-dim)' } }, t('layoutLabel') || 'Layout:'),
            h('select', {
              style: { padding: '4px 8px', borderRadius: '4px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)', fontSize: '12px' },
              onChange: (e) => { scene.layout = e.target.value; }
            },
              h('option', { value: 'split', selected: scene.layout === 'split' }, t('layoutSplit') || 'Split'),
              h('option', { value: 'comparison', selected: scene.layout === 'comparison' }, t('layoutComparison') || 'Comparison'),
              h('option', { value: 'steps', selected: scene.layout === 'steps' }, t('layoutSteps') || 'Steps/Flow'),
              h('option', { value: 'central', selected: scene.layout === 'central' }, t('layoutCentral') || 'Central Focal')
            ),
            // Regenerate just this scene
            h('button', {
              class: 'btn small',
              title: t('regenerateScene'),
              onClick: async (e) => {
                if (!apiKey && provider !== 'custom') { toast(t('apiKeyRequired'), 'danger'); return; }
                const b = e.currentTarget; b.disabled = true; const old = b.textContent; b.textContent = '…';
                try {
                  const ns = await regenerateScene(sIdx);
                  script.scenes[sIdx] = ns;
                  precalculateScriptTimings(script);
                  render();
                  toast(t('sceneRegenerated', { n: sIdx + 1 }), 'good');
                } catch (err) {
                  b.disabled = false; b.textContent = old;
                  toast(t('sceneRegenFailed', { msg: err.message }), 'danger');
                }
              }
            }, rtl ? 'تحديث المشهد' : 'Update Scene'),
            // Delete scene
            h('button', {
              class: 'btn small',
              style: { color: '#ef4444' },
              onClick: () => { script.scenes.splice(sIdx, 1); render(); }
            }, t('delete') || 'Delete')
          )
        );
        sceneCard.appendChild(cardHeader);

        // Narration text area with preview audio options
        const audioPlayerContainer = h('div', { style: { marginTop: '4px' } });
        
        const updatePlayer = () => {
          audioPlayerContainer.innerHTML = '';
          if (scene._previewAudioUrl) {
            audioPlayerContainer.appendChild(h('audio', {
              src: scene._previewAudioUrl,
              controls: true,
              style: { height: '32px', width: '100%', borderRadius: '4px' }
            }));
          }
        };
        updatePlayer();
        
        const previewBtn = h('button', {
          class: 'btn small',
          style: { padding: '2px 8px', fontSize: '11px', background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' },
          onClick: async (e) => {
            const btn = e.currentTarget;
            btn.disabled = true;
            const oldTxt = btn.textContent;
            btn.textContent = rtl ? 'جاري توليد الصوت...' : 'Generating audio...';
            
            try {
              const activeVoice = resolveVoice(script.lang || 'en', ttsVoice);
              const url = await generateVoiceoverAudio(scene.narration, script.lang || 'en', activeVoice);
              if (url) {
                scene._previewAudioUrl = url;
                updatePlayer();
                toast(rtl ? 'تم توليد المعاينة الصوتية بنجاح!' : 'Audio preview generated successfully!', 'good');
              } else {
                toast(rtl ? 'فشل توليد الصوت.' : 'Failed to generate audio.', 'danger');
              }
            } catch (err) {
              toast(err.message, 'danger');
            } finally {
              btn.disabled = false;
              btn.textContent = oldTxt;
            }
          }
        }, rtl ? 'تجربة وتوليد الصوت' : 'Generate & Listen');

        const narrInput = h('textarea', {
          rows: 2,
          style: { width: '100%', padding: '6px', borderRadius: '4px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)', fontSize: '13px' },
          onInput: (e) => {
            scene.narration = e.target.value;
            precalculateScriptTimings(script);
          }
        }, scene.narration || '');

        const narrLabelRow = h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' } },
          h('label', { style: { fontSize: '12px', color: 'var(--text-dim)', fontWeight: 'bold' } }, t('narrationLabel') || 'Voice Narration Speech'),
          previewBtn
        );
        
        sceneCard.appendChild(h('div', { class: 'field' },
          narrLabelRow,
          narrInput,
          audioPlayerContainer
        ));

        // Elements header
        sceneCard.appendChild(h('div', { style: { fontSize: '12px', fontWeight: 'bold', margin: '4px 0 0' } }, t('visualsList') || 'Whiteboard Elements:'));

        // Elements list
        const elementsWrap = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } });
        scene.elements.forEach((el, eIdx) => {
          const elRow = h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
            // Label showing element kind
            h('span', { 
              style: { 
                fontSize: '10px', 
                padding: '2px 6px', 
                borderRadius: '4px', 
                background: el.kind === 'title' ? 'rgba(59, 130, 246, 0.15)' : el.kind === 'icon' ? 'rgba(245, 158, 11, 0.15)' : 'rgba(255, 255, 255, 0.08)',
                color: el.kind === 'title' ? '#60a5fa' : el.kind === 'icon' ? '#fbbf24' : 'var(--text-dim)',
                width: '50px',
                textAlign: 'center',
                textTransform: 'uppercase'
              } 
            }, el.kind || 'text'),
            // Input field
            h('input', {
              type: 'text',
              value: el.kind === 'icon' ? el.icon : el.text,
              style: { flex: '1', padding: '6px', borderRadius: '4px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)', fontSize: '13px' },
              onInput: (e) => {
                if (el.kind === 'icon') {
                  el.icon = e.target.value;
                } else {
                  el.text = e.target.value;
                }
              }
            }),
            // Optional Icon Label (only for icons)
            el.kind === 'icon' ? h('input', {
              type: 'text',
              value: el.label || '',
              placeholder: t('labelPlaceholder') || 'Caption...',
              style: { width: '100px', padding: '6px', borderRadius: '4px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)', fontSize: '13px' },
              onInput: (e) => { el.label = e.target.value; }
            }) : null,
            // Delete element
            h('button', {
              class: 'btn small',
              title: t('delete'),
              style: { padding: '4px 6px', background: 'transparent', border: 'none', color: '#ff6b6b' },
              onClick: () => { scene.elements.splice(eIdx, 1); render(); }
            }, icon('x', 14))
          );

          const group = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } }, elRow);

          if (el.kind === 'icon' && el.icon) {
            const pickerDiv = h('div', { 
              style: { 
                display: 'flex', 
                gap: '6px', 
                flexWrap: 'wrap', 
                marginTop: '2px', 
                marginLeft: '58px',
                marginRight: rtl ? '58px' : '0',
                padding: '4px 8px',
                borderRadius: '6px',
                background: 'var(--bg-3)',
                border: '1px dashed var(--border)',
                alignItems: 'center',
                minHeight: '34px'
              } 
            }, h('span', { style: { fontSize: '10px', color: 'var(--text-dim)', marginRight: '4px' } }, rtl ? 'البدائل:' : 'Alts:'));

            const query = el.icon.split(':').pop();
            const kind = visualStyle === 'line' ? 'line' : 'color';

            searchIcons(query, kind, 8)
              .then(icons => {
                if (icons && icons.length > 0) {
                  icons.forEach(id => {
                    const img = h('img', {
                      src: iconUrl(id, kind),
                      title: id,
                      style: {
                        width: '24px',
                        height: '24px',
                        padding: '2px',
                        borderRadius: '4px',
                        background: '#ffffff',
                        border: el.icon === id ? '2px solid var(--accent)' : '1px solid var(--border)',
                        cursor: 'pointer',
                        objectFit: 'contain'
                      },
                      onClick: () => {
                        el.icon = id;
                        render();
                      }
                    });
                    pickerDiv.appendChild(img);
                  });
                } else {
                  pickerDiv.appendChild(h('span', { style: { fontSize: '11px', color: 'var(--text-dim)' } }, '—'));
                }
              })
              .catch(() => {});

            group.appendChild(pickerDiv);
          }

          // Add timing settings row below each element
          const timingRow = h('div', {
            style: {
              display: 'flex',
              gap: '14px',
              alignItems: 'center',
              marginLeft: '58px',
              marginRight: rtl ? '58px' : '0',
              marginTop: '4px',
              fontSize: '11px',
              color: 'var(--text-dim)',
              background: 'rgba(255, 255, 255, 0.02)',
              padding: '6px 10px',
              borderRadius: '6px',
              border: '1px solid var(--border)',
              width: 'fit-content',
              flexWrap: 'wrap'
            }
          },
            h('span', { style: { fontWeight: '600', color: 'var(--accent)' } }, rtl ? 'توقيت الحركة (بالثواني):' : 'Animation Timing (sec):'),
            // Delay input
            h('label', { 
              title: rtl ? 'الوقت المستغرق بالثواني قبل بدء رسم هذا العنصر' : 'Time in seconds to wait before starting to draw this element',
              style: { display: 'flex', alignItems: 'center', gap: '4px', cursor: 'help' } 
            },
              h('span', {}, rtl ? 'تأخير:' : 'Delay:'),
              h('input', {
                type: 'number',
                step: '0.1',
                min: '0',
                value: el.delay !== undefined ? el.delay : 0,
                style: { width: '48px', padding: '2px 4px', borderRadius: '4px', background: 'var(--bg-2)', color: 'var(--text)', border: '1px solid var(--border)', fontSize: '11px', fontWeight: 'bold', textAlign: 'center' },
                onInput: (e) => { el.delay = parseFloat(e.target.value) || 0; }
              })
            ),
            // Draw time input
            h('label', { 
              title: rtl ? 'الوقت المستغرق بالثواني لرسم العنصر بالكامل (رقم أكبر يعني رسم أبطأ)' : 'Time in seconds to draw the element (larger number = slower drawing speed)',
              style: { display: 'flex', alignItems: 'center', gap: '4px', cursor: 'help' } 
            },
              h('span', {}, rtl ? 'رسم:' : 'Draw:'),
              h('input', {
                type: 'number',
                step: '0.1',
                min: '0.1',
                value: el.drawTime !== undefined ? el.drawTime : 1.5,
                style: { width: '48px', padding: '2px 4px', borderRadius: '4px', background: 'var(--bg-2)', color: 'var(--text)', border: '1px solid var(--border)', fontSize: '11px', fontWeight: 'bold', textAlign: 'center' },
                onInput: (e) => { el.drawTime = parseFloat(e.target.value) || 0.1; }
              })
            ),
            // Pause input
            h('label', { 
              title: rtl ? 'الوقت المستغرق بالثواني بعد انتهاء الرسم وقبل الانتقال للتالي' : 'Time in seconds to hold/pause after drawing finishes before starting the next element',
              style: { display: 'flex', alignItems: 'center', gap: '4px', cursor: 'help' } 
            },
              h('span', {}, rtl ? 'توقف:' : 'Pause:'),
              h('input', {
                type: 'number',
                step: '0.1',
                min: '0',
                value: el.pause !== undefined ? el.pause : 1.0,
                style: { width: '48px', padding: '2px 4px', borderRadius: '4px', background: 'var(--bg-2)', color: 'var(--text)', border: '1px solid var(--border)', fontSize: '11px', fontWeight: 'bold', textAlign: 'center' },
                onInput: (e) => { el.pause = parseFloat(e.target.value) || 0; }
              })
            ),
            // Reset to Auto button
            h('button', {
              class: 'btn small',
              style: { padding: '2px 6px', fontSize: '10px', background: 'rgba(255,255,255,0.06)', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '2px', borderRadius: '4px' },
              title: rtl ? 'إعادة حساب التوقيت تلقائياً بناءً على سرعة نطق المعلق' : 'Reset to auto-calculated timing based on narration pace',
              onClick: () => {
                delete el.delay;
                delete el.drawTime;
                delete el.pause;
                precalculateScriptTimings(script);
                render();
              }
            }, 
              h('span', { style: { fontSize: '9px', color: 'var(--text-dim)' } }, rtl ? 'إعادة ضبط تلقائي' : 'Reset Auto')
            )
          );
          group.appendChild(timingRow);

          elementsWrap.appendChild(group);
        });
        sceneCard.appendChild(elementsWrap);

        // Add new element row
        const newElKind = h('select', { style: { padding: '4px', borderRadius: '4px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)', fontSize: '12px' } },
          h('option', { value: 'title' }, t('kindTitle') || 'Title'),
          h('option', { value: 'icon' }, t('kindIcon') || 'Icon'),
          h('option', { value: 'bullet' }, t('kindBullet') || 'Bullet Point'),
          h('option', { value: 'text' }, t('kindText') || 'Full Text')
        );
        const addElBtn = h('button', { 
          class: 'btn small primary',
          onClick: () => {
            const k = newElKind.value;
            const newEl = k === 'icon' ? { kind: k, icon: 'star', label: '' } : { kind: k, text: t('newItem') };
            scene.elements.push(newEl);
            precalculateScriptTimings(script);
            render();
          }
        }, '+ ' + (t('addElement') || 'Add'));
        sceneCard.appendChild(h('div', { style: { display: 'flex', gap: '6px', justifyContent: 'flex-end', marginTop: '4px' } }, newElKind, addElBtn));

        scenesList.appendChild(sceneCard);
      });
      preview.appendChild(scenesList);

      // Add Scene Button
      const addSceneBtn = h('button', {
        class: 'btn',
        style: { width: '100%', padding: '10px', border: '1px dashed var(--accent)', background: 'transparent', color: 'var(--accent)', cursor: 'pointer', borderRadius: '8px' },
        onClick: () => {
          script.scenes.push({
            name: t('sceneLabel', { n: script.scenes.length + 1 }),
            layout: 'split',
            narration: '',
            elements: [{ kind: 'title', text: t('newSceneTitle') }]
          });
          precalculateScriptTimings(script);
          render();
        }
      }, '+ ' + (t('addScene') || 'Add New Scene'));
      preview.appendChild(addSceneBtn);

      container.appendChild(preview);

      // Actions
      const actions = h('div', { class: 'actions' },
        h('button', { class: 'btn', onClick: () => { phase = 'input'; render(); } }, t('back') || 'Back'),
        h('button', { 
          class: 'btn primary', 
          onClick: async () => {
            try {
              phase = 'loading';
              progress = 10;
              progressMsg = t('buildingProject');
              render();

              const project = await buildProject(script, (pct, msg) => {
                progress = pct;
                progressMsg = msg;
                render();
              });

              // Load project into editor
              app.loadProject(project);

              if (modalEl) modalEl.remove();
              modalEl = null;
              // Some scenes may have built without narration (no TTS server reachable and no
              // OpenAI key) — tell the user instead of leaving them to wonder why it's quiet.
              if (project._silentScenes > 0) {
                toast(t('someScenesSilent', { n: project._silentScenes }), 'warn');
              } else {
                toast(t('projectGeneratedSuccess') || 'Video generated successfully!', 'good');
              }
            } catch (err) {
              toast(t('aiBuildFailed', { msg: err.message }) || `Generation Failed: ${err.message}`, 'danger');
              phase = 'preview';
              render();
            }
          }
        }, t('buildVideo') || 'Build Video')
      );
      container.appendChild(actions);

    } else if (phase === 'loading') {
      // --- Phase 3: Loading / Progress ---
      const loader = h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '16px', padding: '40px 0', flex: '1' } },
        h('div', { class: 'ico', style: { width: '50px', height: '50px', border: '4px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 1s linear infinite' } }),
        h('div', { style: { fontSize: '15px', fontWeight: 'bold', color: 'var(--text)', textAlign: 'center', padding: '0 20px' } }, progressMsg),
        h('div', { style: { width: '100%', height: '8px', background: 'var(--bg-3)', borderRadius: '4px', overflow: 'hidden' } },
          h('div', { class: 'animated-progress-bar', style: { width: `${progress}%`, height: '100%', background: 'var(--accent)', transition: 'width 0.3s ease', borderRadius: '4px' } })
        )
      );
      container.appendChild(loader);
    }

    if (modalEl) {
      modalEl.innerHTML = '';
      modalEl.appendChild(container);
    } else {
      modalEl = backdrop;
      document.body.appendChild(backdrop);
    }
  };

  render();
}

export function precalculateScriptTimings(script) {
  if (!script || !script.scenes) return;
  const zoomOverhead = 0.2;
  const lang = script.lang || 'en';
  
  script.scenes.forEach((sc) => {
    const voiceDuration = estimateSpeechDuration(sc.narration, lang);
    const usableEnd = Math.max(zoomOverhead + 1.2, voiceDuration - 0.15);
    
    const elements = sc.elements || [];
    elements.forEach(el => {
      if (el.kind === 'title' || el.kind === 'bullet' || el.kind === 'text') {
        el.type = 'text';
      } else {
        el.type = 'shape';
      }
    });

    const windows = narrationWindows(elements, sc.narration || '', zoomOverhead, usableEnd);
    
    let cursor = 0;
    elements.forEach((el, idx) => {
      const [wStart, wEnd] = windows[idx] || [zoomOverhead, usableEnd];
      const lead = idx === 0 ? zoomOverhead : 0;
      const delay = el.delay !== undefined ? el.delay : Math.max(idx === 0 ? 0 : 0.05, wStart - cursor - lead);
      const drawStart = cursor + delay + lead;
      const slot = Math.max(0.6, wEnd - drawStart);
      
      const isLast = idx === elements.length - 1;
      const natural = naturalDrawTime(el);
      
      const hold = isLast ? (el.type === 'text' ? 1.5 : 1.2)
                          : (el.type === 'text' ? 1.0 : 0.8);
      
      const targetDraw = slot - hold;
      const maxDraw = Math.max(natural * 2.5, 5.0);
      const minDraw = 0.4;
      
      const draw = el.drawTime !== undefined ? el.drawTime : Math.min(maxDraw, Math.max(minDraw, targetDraw));
      const finalHold = el.pause !== undefined ? el.pause : Math.max(0.1, slot - draw);
      
      el.drawTime = el.drawTime !== undefined ? el.drawTime : +draw.toFixed(2);
      el.pause = el.pause !== undefined ? el.pause : +finalHold.toFixed(2);
      el.delay = el.delay !== undefined ? el.delay : +delay.toFixed(2);
      
      cursor = drawStart + el.drawTime + el.pause;
    });
  });
}
