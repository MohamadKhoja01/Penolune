// Renders the optional AI Director modal panel with script editor and builder controls.
import { h, toast } from './components.js';
import { t } from './i18n.js';
import { generateScript, completeJSON } from '../ai/providers.js';
import { buildProject } from '../ai/builder.js';
import { VOICE_CATALOG, voiceId } from '../ai/voices.js';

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

  let phase = 'input'; // 'input' | 'preview' | 'loading'
  let script = null;   // Generated script JSON
  let progress = 0;
  let progressMsg = '';

  const saveSettings = () => {
    localStorage.setItem('ai_provider', provider);
    localStorage.setItem('ai_apikey', apiKey);
    localStorage.setItem('ai_model', model);
    localStorage.setItem('ai_custom_endpoint', customEndpoint);
    localStorage.setItem('ai_voice_enabled', String(isVoiceEnabled));
    localStorage.setItem('tts_voice', ttsVoice);
    localStorage.setItem('ai_search_enabled', String(isSearchEnabled));
    localStorage.setItem('ai_target_duration', targetDuration);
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
    if (!ns || !Array.isArray(ns.elements)) throw new Error('bad scene');
    return { name: ns.name || scene.name, layout: ns.layout || scene.layout || 'split', narration: ns.narration || '', elements: ns.elements };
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
        style: { background: 'transparent', border: 'none', fontSize: '18px', cursor: 'pointer', padding: '0 4px' },
        onClick: () => { if (modalEl) modalEl.remove(); modalEl = null; } 
      }, '✕')
    );
    container.appendChild(header);

    // --- Phase 1: Input Settings & Prompt ---
    if (phase === 'input') {
      const form = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto', flex: '1', paddingRight: '4px' } });
      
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
      form.appendChild(h('div', { class: 'field' }, h('label', {}, t('provider') || 'Provider'), provSel));

      // API Key input
      const keyInput = h('input', { 
        type: 'password', 
        value: apiKey, 
        placeholder: 'sk-...',
        style: { width: '100%', padding: '8px', borderRadius: '6px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)' },
        onInput: (e) => { apiKey = e.target.value; saveSettings(); }
      });
      form.appendChild(h('div', { class: 'field' }, h('label', {}, t('apiKey') || 'API Key'), keyInput));

      // Custom endpoint (only for custom provider)
      if (provider === 'custom') {
        const endInput = h('input', { 
          type: 'text', 
          value: customEndpoint, 
          placeholder: 'http://localhost:11434/v1/chat/completions',
          style: { width: '100%', padding: '8px', borderRadius: '6px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)' },
          onInput: (e) => { customEndpoint = e.target.value; saveSettings(); }
        });
        form.appendChild(h('div', { class: 'field' }, h('label', {}, t('endpointUrl') || 'Endpoint URL'), endInput));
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

      form.appendChild(h('div', { class: 'field' }, h('label', {}, t('modelName') || 'Model'), modelSelect));

      // Show custom model text input if 'other' is selected or custom provider is selected
      if (selectedModelOpt === 'other' || provider === 'custom') {
        const customModelInput = h('input', {
          type: 'text',
          value: model,
          placeholder: provider === 'gemini' ? 'gemini-3.5-flash' : provider === 'openai' ? 'gpt-5.6-sol' : provider === 'claude' ? 'claude-fable-5' : provider === 'deepseek' ? 'deepseek-chat' : 'llama3',
          style: { width: '100%', padding: '8px', borderRadius: '6px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)', marginTop: '6px' },
          onInput: (e) => { model = e.target.value; saveSettings(); }
        });
        form.appendChild(h('div', { class: 'field', style: { marginTop: '-4px' } }, h('label', { style: { fontSize: '11px', color: 'var(--text-dim)' } }, t('customModelLabel')), customModelInput));
      }

      // Voiceover toggle
      const voiceCheck = h('input', { 
        type: 'checkbox', 
        checked: isVoiceEnabled,
        onChange: (e) => { isVoiceEnabled = e.target.checked; saveSettings(); }
      });
      form.appendChild(h('label', { style: { display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: '8px 0' } },
        voiceCheck,
        h('span', {}, t('voiceover') || 'Enable Audio Narration (Voiceover)')
      ));

      // Narrator voice selector — free Edge neural voices, male & female, grouped by language.
      // 'random' (default) lets the AI pick a fitting voice for the video's language; a specific
      // pick is honored whenever the generated video is in that voice's language.
      const langGroupNames = { ar: 'العربية', en: 'English', tr: 'Türkçe' };
      const genderMark = (g) => (g === 'f' ? '👩' : '👨');
      // Standout voices lead each group with a ⭐ as a quality hint; the automatic option picks
      // a random voice from the WHOLE group (natural randomness across every dialect).
      const voiceOption = (v) => h('option', { value: voiceId(v), selected: ttsVoice === voiceId(v) },
        `${v.top ? '⭐ ' : ''}${genderMark(v.gender)} ${v.label}`);
      const voiceSelect = h('select', {
        style: { width: '100%', padding: '8px', borderRadius: '6px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)' },
        onChange: (e) => { ttsVoice = e.target.value; saveSettings(); }
      },
        h('option', { value: 'random', selected: ttsVoice === 'random' }, t('voiceRandom') || '🎲 Automatic — a random voice for the language'),
        ...Object.entries(VOICE_CATALOG).map(([lg, voices]) =>
          h('optgroup', { label: langGroupNames[lg] || lg },
            ...[...voices].sort((a, b) => (b.top ? 1 : 0) - (a.top ? 1 : 0)).map(voiceOption)
          )
        )
      );
      form.appendChild(h('div', { class: 'field' }, h('label', {}, t('narratorVoice') || 'Narrator voice'), voiceSelect));

      // Smart search toggle
      const searchCheck = h('input', {
        type: 'checkbox',
        checked: isSearchEnabled,
        onChange: (e) => { isSearchEnabled = e.target.checked; saveSettings(); }
      });
      form.appendChild(h('label', { style: { display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: '8px 0' } },
        searchCheck,
        h('span', {}, t('smartSearch') || 'Search the internet & summarize books/articles')
      ));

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
      form.appendChild(h('div', { class: 'field', style: { marginTop: '8px' } }, h('label', {}, t('targetVideoLength') || 'Target Video Length:'), durationSelect));

      // Prompt textarea
      const promptText = h('textarea', { 
        rows: 5, 
        placeholder: rtl ? 'مثال: اشرح عملية البناء الضوئي في النباتات بشكل مبسط...' : 'Example: Explain photosynthesis in plants in a simple way...',
        style: { width: '100%', padding: '8px', borderRadius: '6px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)', resize: 'vertical' },
        onInput: (e) => { prompt = e.target.value; }
      }, prompt);
      form.appendChild(h('div', { class: 'field' }, h('label', {}, t('promptLabel') || 'Describe your video concept'), promptText));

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
            try {
              phase = 'loading';
              progressMsg = t('connectingAi');
              progress = 20;
              render();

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

              phase = 'preview';
              render();
            } catch (err) {
              toast(t('aiGenerateFailed', { msg: err.message }) || `Error: ${err.message}`, 'danger');
              phase = 'input';
              render();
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
                  render();
                  toast(t('sceneRegenerated', { n: sIdx + 1 }), 'good');
                } catch (err) {
                  b.disabled = false; b.textContent = old;
                  toast(t('sceneRegenFailed', { msg: err.message }), 'danger');
                }
              }
            }, '🔄'),
            // Delete scene
            h('button', {
              class: 'btn small',
              style: { color: '#ef4444' },
              onClick: () => { script.scenes.splice(sIdx, 1); render(); }
            }, t('delete') || 'Delete')
          )
        );
        sceneCard.appendChild(cardHeader);

        // Narration text area
        const narrInput = h('textarea', {
          rows: 2,
          style: { width: '100%', padding: '6px', borderRadius: '4px', background: 'var(--bg-3)', color: 'var(--text)', border: '1px solid var(--border)', fontSize: '13px' },
          onInput: (e) => { scene.narration = e.target.value; }
        }, scene.narration || '');
        sceneCard.appendChild(h('div', { class: 'field' }, h('label', { style: { fontSize: '12px', color: 'var(--text-dim)' } }, t('narrationLabel') || 'Voice Narration Speech'), narrInput));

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
              style: { padding: '4px 6px', background: 'transparent', border: 'none', color: '#ff6b6b' },
              onClick: () => { scene.elements.splice(eIdx, 1); render(); }
            }, '✕')
          );
          elementsWrap.appendChild(elRow);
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
        h('div', { style: { fontSize: '15px', fontWeight: 'bold', color: 'var(--text)' } }, progressMsg),
        h('div', { style: { width: '100%', height: '8px', background: 'var(--bg-3)', borderRadius: '4px', overflow: 'hidden' } },
          h('div', { style: { width: `${progress}%`, height: '100%', background: 'var(--accent)', transition: 'width 0.3s ease' } })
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
