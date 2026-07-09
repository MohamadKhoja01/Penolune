// API providers handler for LLM script generation.
import { getSystemPrompt } from './prompt.js';

export async function generateScript({ provider, apiKey, model, prompt, customEndpoint, searchEnabled, durationMode, signal }) {
  const systemPrompt = getSystemPrompt(durationMode, searchEnabled);
  return completeJSON({ provider, apiKey, model, customEndpoint, signal, searchEnabled, system: systemPrompt, user: prompt });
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
