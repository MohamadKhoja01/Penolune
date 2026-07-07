// API providers handler for LLM script generation.
import { getSystemPrompt } from './prompt.js';

export async function generateScript({ provider, apiKey, model, prompt, customEndpoint, searchEnabled, durationMode, signal }) {
  const systemPrompt = getSystemPrompt(durationMode, searchEnabled);

  if (provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model || 'gemini-2.5-flash'}:generateContent?key=${apiKey}`;
    
    const requestBody = {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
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

    const body = {
      model: model || (provider === 'openai' ? 'gpt-5.6-sol' : provider === 'deepseek' ? 'deepseek-chat' : 'llama3'),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt }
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
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'dangerously-allow-html': 'true' // Claude version header reqs
      },
      body: JSON.stringify({
        model: model || 'claude-fable-5',
        max_tokens: 4000,
        system: systemPrompt,
        messages: [{ role: 'user', content: prompt }]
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
