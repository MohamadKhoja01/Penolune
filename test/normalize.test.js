// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { normalizeScript, normalizeScene } from '../src/ai/providers.js';
import { normalizeIconQuery } from '../src/ai/builder.js';

describe('normalizeScene', () => {
  it('correctly maps Arabic keys and values to English counterparts', () => {
    const rawScene = {
      'الاسم': 'مقدمة',
      'التخطيط': 'انقسام',
      'السرد': 'هذا هو السرد الصوتي الخاص بالمشهد.',
      'العناصر': [
        {
          'نوع': 'عنوان',
          'نص': 'العنوان الرئيسي'
        },
        {
          'النوع': 'أيقونة',
          'رمز': 'مصباح',
          'ملصق': 'فكرة ذكية'
        },
        {
          'نوع': 'نقاط',
          'نص': 'نقطة فرعية أولى'
        }
      ]
    };

    const normalized = normalizeScene(rawScene);

    expect(normalized.name).toBe('مقدمة');
    expect(normalized.layout).toBe('split');
    expect(normalized.narration).toBe('هذا هو السرد الصوتي الخاص بالمشهد.');
    expect(normalized.elements).toHaveLength(3);

    // First element: title
    expect(normalized.elements[0].kind).toBe('title');
    expect(normalized.elements[0].text).toBe('العنوان الرئيسي');
    expect(normalized.elements[0].icon).toBeUndefined();

    // Second element: icon
    expect(normalized.elements[1].kind).toBe('icon');
    expect(normalized.elements[1].icon).toBe('مصباح');
    expect(normalized.elements[1].label).toBe('فكرة ذكية');
    expect(normalized.elements[1].text).toBeUndefined();

    // Third element: bullet
    expect(normalized.elements[2].kind).toBe('bullet');
    expect(normalized.elements[2].text).toBe('نقطة فرعية أولى');
  });

  it('correctly maps Turkish keys and values to English counterparts', () => {
    const rawScene = {
      'ad': 'Giriş',
      'düzen': 'karşılaştırma',
      'anlatım': 'Bu sahnenin sesli anlatımıdır.',
      'öğeler': [
        {
          'tip': 'başlık',
          'metin': 'Ana Başlık'
        },
        {
          'tip': 'ikon',
          'simge': 'rocket',
          'etiket': 'Girişim'
        }
      ]
    };

    const normalized = normalizeScene(rawScene);

    expect(normalized.name).toBe('Giriş');
    expect(normalized.layout).toBe('comparison');
    expect(normalized.narration).toBe('Bu sahnenin sesli anlatımıdır.');
    expect(normalized.elements).toHaveLength(2);

    expect(normalized.elements[0].kind).toBe('title');
    expect(normalized.elements[0].text).toBe('Ana Başlık');

    expect(normalized.elements[1].kind).toBe('icon');
    expect(normalized.elements[1].icon).toBe('rocket');
    expect(normalized.elements[1].label).toBe('Girişim');
  });
});

describe('normalizeScript', () => {
  it('correctly maps a full script with Arabic structure', () => {
    const rawScript = {
      'العنوان': 'فيديو تعريفي',
      'اللغة': 'ar',
      'المشاهد': [
        {
          'الاسم': 'المشهد الأول',
          'التخطيط': 'تركيز',
          'العناصر': [
            {
              'نوع': 'عنوان',
              'نص': 'مرحبا بك'
            }
          ]
        }
      ]
    };

    const normalized = normalizeScript(rawScript);

    expect(normalized.title).toBe('فيديو تعريفي');
    expect(normalized.lang).toBe('ar');
    expect(normalized.scenes).toHaveLength(1);
    expect(normalized.scenes[0].name).toBe('المشهد الأول');
    expect(normalized.scenes[0].layout).toBe('central');
    expect(normalized.scenes[0].elements[0].kind).toBe('title');
    expect(normalized.scenes[0].elements[0].text).toBe('مرحبا بك');
  });
});

describe('normalizeIconQuery', () => {
  it('correctly maps common multi-word phrases to single keywords', () => {
    expect(normalizeIconQuery('growth chart')).toBe('chart');
    expect(normalizeIconQuery('light bulb')).toBe('lightbulb');
    expect(normalizeIconQuery('saving money')).toBe('piggy');
    expect(normalizeIconQuery('artificial intelligence')).toBe('robot');
  });

  it('extracts the last word as the noun for other multi-word phrases', () => {
    expect(normalizeIconQuery('red sports car')).toBe('car');
    expect(normalizeIconQuery('modern glass building')).toBe('building');
    expect(normalizeIconQuery('happy smiling doctor')).toBe('doctor');
  });

  it('keeps single keywords and converts spaces to hyphens otherwise', () => {
    expect(normalizeIconQuery('rocket')).toBe('rocket');
    expect(normalizeIconQuery('money-bag')).toBe('money-bag');
  });
});

