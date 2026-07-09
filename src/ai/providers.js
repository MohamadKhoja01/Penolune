// API providers handler for LLM script generation.
import { getSystemPrompt } from './prompt.js';

export async function generateScript({ provider, apiKey, model, prompt, customEndpoint, searchEnabled, durationMode, signal }) {
  const systemPrompt = getSystemPrompt(durationMode, searchEnabled);
  const rawScript = await completeJSON({ provider, apiKey, model, customEndpoint, signal, searchEnabled, system: systemPrompt, user: prompt });
  return normalizeScript(rawScript);
}

// Which providers can actually SEE attached images (multimodal chat models).
export const VISION_PROVIDERS = new Set(['gemini', 'openai', 'claude']);

// Generic "ask the configured LLM, get JSON back" call — the same provider/key/model the user set
// up for script generation, reusable for any structured task (e.g. picking the best drawing for
// each narration sentence in builder.js). `searchEnabled` wires Gemini's googleSearch tool and is
// only meaningful for script generation. `images` = [{ label, dataUrl }] attaches labelled PNGs
// (each label text precedes its image so the model knows which candidate it is looking at);
// they are sent on vision-capable providers and silently dropped elsewhere.
export async function completeJSON({ provider, apiKey, model, customEndpoint, signal, searchEnabled = false, system, user, images = [] }) {
  const systemPrompt = system;
  const prompt = user;
  const imgB64 = (dataUrl) => dataUrl.split(',')[1];
  const imgMime = (dataUrl) => (dataUrl.match(/^data:([^;]+)/) || [])[1] || 'image/png';

  if (provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model || 'gemini-2.5-flash'}:generateContent?key=${apiKey}`;

    const parts = [{ text: prompt }];
    for (const im of images) {
      parts.push({ text: im.label });
      parts.push({ inline_data: { mime_type: imgMime(im.dataUrl), data: imgB64(im.dataUrl) } });
    }
    const requestBody = {
      contents: [{ role: 'user', parts }],
      systemInstruction: { parts: [{ text: systemPrompt }] },
      generationConfig: searchEnabled ? {} : { responseMimeType: 'application/json' }
    };

    if (searchEnabled) {
      requestBody.tools = [{ googleSearch: {} }];
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
      signal
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || `Gemini error: ${res.statusText}`);
    }
    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('No content returned from Gemini');
    return JSON.parse(cleanJsonString(text));

  } else if (provider === 'openai' || provider === 'deepseek' || provider === 'custom') {
    let url = provider === 'openai' 
      ? 'https://api.openai.com/v1/chat/completions' 
      : provider === 'deepseek'
        ? 'https://api.deepseek.com/v1/chat/completions'
        : (customEndpoint || 'http://localhost:11434/v1/chat/completions');

    // Auto fix custom endpoint path if missing /chat/completions
    if (provider === 'custom' && url) {
      url = url.trim();
      if (!url.endsWith('/chat/completions')) {
        if (url.endsWith('/')) {
          url = url + 'chat/completions';
        } else if (url.endsWith('/v1')) {
          url = url + '/chat/completions';
        } else {
          url = url + (url.includes('/v1') ? '' : '/v1') + '/chat/completions';
        }
      }
    }
    
    const headers = { 'Content-Type': 'application/json' };
    if (provider === 'openai' || provider === 'deepseek') {
      headers['Authorization'] = `Bearer ${apiKey}`;
    }

    // Images ride only on OpenAI (multimodal); DeepSeek/custom chat endpoints are text-only.
    let userContent = prompt;
    if (provider === 'openai' && images.length) {
      userContent = [{ type: 'text', text: prompt }];
      for (const im of images) {
        userContent.push({ type: 'text', text: im.label });
        userContent.push({ type: 'image_url', image_url: { url: im.dataUrl } });
      }
    }
    const body = {
      model: model || (provider === 'openai' ? 'gpt-5.6-sol' : provider === 'deepseek' ? 'deepseek-chat' : 'llama3'),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent }
      ]
    };

    // OpenAI and DeepSeek (chat V3) support structured JSON format
    if (provider === 'openai' || (provider === 'deepseek' && model !== 'deepseek-reasoner')) {
      body.response_format = { type: 'json_object' };
    }

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || `${provider} error: ${res.statusText}`);
    }
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content;
    if (!text) throw new Error(`No content returned from ${provider}`);
    return JSON.parse(cleanJsonString(text));

  } else if (provider === 'claude') {
    // Anthropic Claude client-side fetch (supports custom proxies if configured)
    const url = 'https://api.anthropic.com/v1/messages';
    let content = prompt;
    if (images.length) {
      content = [{ type: 'text', text: prompt }];
      for (const im of images) {
        content.push({ type: 'text', text: im.label });
        content.push({ type: 'image', source: { type: 'base64', media_type: imgMime(im.dataUrl), data: imgB64(im.dataUrl) } });
      }
    }
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        // Required for calling the Anthropic API straight from a browser: without it the
        // preflight is rejected by CORS and every Claude request fails. (The old
        // 'dangerously-allow-html' header did not exist and had no effect.)
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: model || 'claude-fable-5',
        max_tokens: 4000,
        system: systemPrompt,
        messages: [{ role: 'user', content }]
      }),
      signal
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.message || `Claude error: ${res.statusText}`);
    }
    const data = await res.json();
    const text = data.content?.[0]?.text;
    if (!text) throw new Error('No content returned from Claude');
    return JSON.parse(cleanJsonString(text));

  } else {
    throw new Error(`Unsupported LLM provider: ${provider}`);
  }
}

// Helper to strip markdown block wrap if returned by the LLM
function cleanJsonString(str) {
  let cleaned = str.trim();
  
  // Find JSON block if wrapped in markdown ```json or ```
  const match = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (match) {
    cleaned = match[1].trim();
  }
  
  // If still not parsing, try to extract from the first '{' to the last '}'
  if (!cleaned.startsWith('{')) {
    const startIdx = cleaned.indexOf('{');
    const endIdx = cleaned.lastIndexOf('}');
    if (startIdx >= 0 && endIdx > startIdx) {
      cleaned = cleaned.substring(startIdx, endIdx + 1).trim();
    }
  }
  
  return cleaned;
}

export function normalizeScene(scene, defaultName = 'Scene') {
  if (!scene || typeof scene !== 'object') return { name: defaultName, layout: 'split', narration: '', elements: [] };

  const normalizedScene = {};
  const sceneKeyMap = {
    'name': 'name', 'الاسم': 'name', 'اسم': 'name', 'sahne adı': 'name', 'ad': 'name',
    'layout': 'layout', 'التخطيط': 'layout', 'تخطيط': 'layout', 'düzen': 'layout',
    'narration': 'narration', 'السرد': 'narration', 'التعليق': 'narration', 'تعليق': 'narration', 'anlatım': 'narration',
    'elements': 'elements', 'العناصر': 'elements', 'عناصر': 'elements', 'öğeler': 'elements', 'elemanlar': 'elements'
  };

  for (const [key, val] of Object.entries(scene)) {
    const k = key.toLowerCase().trim();
    if (sceneKeyMap[k]) {
      normalizedScene[sceneKeyMap[k]] = val;
    }
  }

  normalizedScene.name = normalizedScene.name || defaultName;
  normalizedScene.layout = normalizedScene.layout || 'split';
  normalizedScene.narration = normalizedScene.narration || '';
  normalizedScene.renderMode = 'whiteboard'; // Always enforce whiteboard mode for AI scenes to keep progressive pen drawings
  normalizedScene.elements = Array.isArray(normalizedScene.elements) ? normalizedScene.elements : [];

  // Normalize layout value
  let layout = String(normalizedScene.layout).toLowerCase().trim();
  const layoutMap = {
    'split': 'split', 'انقسام': 'split', 'مقسم': 'split',
    'comparison': 'comparison', 'مقارنة': 'comparison', 'مقارنه': 'comparison', 'karşılaştırma': 'comparison',
    'steps': 'steps', 'خطوات': 'steps', 'مراحل': 'steps', 'adım': 'steps', 'adımlar': 'steps',
    'central': 'central', 'مركزي': 'central', 'تركيز': 'central', 'merkez': 'central'
  };
  normalizedScene.layout = layoutMap[layout] || 'split';

  // Normalize elements
  normalizedScene.elements = normalizedScene.elements.map(item => {
    if (!item || typeof item !== 'object') return null;

    const normalizedItem = { ...item };

    // Normalize element keys
    const itemKeyMap = {
      'kind': 'kind', 'نوع': 'kind', 'النوع': 'kind', 'tip': 'kind',
      'text': 'text', 'نص': 'text', 'النص': 'text', 'metin': 'text',
      'icon': 'icon', 'رمز': 'icon', 'الرمز': 'icon', 'أيقونة': 'icon', 'أيقونه': 'icon', 'ikon': 'icon', 'simge': 'icon',
      'label': 'label', 'ملصق': 'label', 'الملصق': 'label', 'etiket': 'label'
    };

    for (const [key, val] of Object.entries(item)) {
      const k = key.toLowerCase().trim();
      if (itemKeyMap[k]) {
        normalizedItem[itemKeyMap[k]] = val;
      }
    }

    // Normalize kind value
    let kind = String(normalizedItem.kind || '').toLowerCase().trim();
    if (['title', 'عنوان', 'العنوان', 'başlık', 'baslik'].includes(kind)) {
      normalizedItem.kind = 'title';
    } else if (['icon', 'أيقونة', 'أيقونه', 'رمز', 'الرمز', 'صورة', 'صوره', 'ikon', 'simge', 'image', 'svg', 'shape'].includes(kind)) {
      normalizedItem.kind = 'icon';
    } else if (['bullet', 'نقطة', 'نقاط', 'تعداد', 'تعداد نقطي', 'madde', 'nokta'].includes(kind)) {
      normalizedItem.kind = 'bullet';
    } else if (['text', 'نص', 'النص', 'كتابة', 'metin', 'yazı', 'yazi'].includes(kind)) {
      normalizedItem.kind = 'text';
    } else {
      // Guess kind based on properties
      if (normalizedItem.icon) normalizedItem.kind = 'icon';
      else if (normalizedItem.text) normalizedItem.kind = 'text';
      else normalizedItem.kind = 'text';
    }

    // Populate properties correctly
    if (normalizedItem.kind === 'icon') {
      normalizedItem.icon = normalizedItem.icon || normalizedItem.text || '';
      normalizedItem.label = normalizedItem.label || '';
      delete normalizedItem.text;
    } else {
      normalizedItem.text = normalizedItem.text || normalizedItem.icon || normalizedItem.label || '';
      delete normalizedItem.icon;
      delete normalizedItem.label;
    }

    normalizedItem.anim = normalizedItem.kind === 'icon' ? 'draw' : 'write'; // Enforce draw/write to prevent instantaneous loading
    return normalizedItem;
  }).filter(Boolean);

  return normalizedScene;
}

export function normalizeScript(script) {
  if (!script || typeof script !== 'object') return { title: 'New Video', lang: 'en', scenes: [] };

  const normalized = {};

  // Normalize top-level keys
  const topKeyMap = {
    'title': 'title', 'عنوان': 'title', 'العنوان': 'title', 'başlık': 'title',
    'lang': 'lang', 'اللغة': 'lang', 'اللغه': 'lang', 'dil': 'lang',
    'scenes': 'scenes', 'المشاهد': 'scenes', 'مشاهد': 'scenes', 'sahneler': 'scenes', 'sahne': 'scenes'
  };

  for (const [key, val] of Object.entries(script)) {
    const k = key.toLowerCase().trim();
    if (topKeyMap[k]) {
      normalized[topKeyMap[k]] = val;
    }
  }

  normalized.title = normalized.title || 'New Video';
  normalized.lang = normalized.lang || 'en';
  normalized.scenes = Array.isArray(normalized.scenes) ? normalized.scenes : [];

  normalized.scenes = normalized.scenes.map((scene, sIdx) => {
    return normalizeScene(scene, `Scene ${sIdx + 1}`);
  }).filter(Boolean);

  return normalized;
}
