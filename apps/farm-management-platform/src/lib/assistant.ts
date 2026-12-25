import type { TFn } from '../i18n';
import type { Assessment } from './types';

// Transparent rule-based demo assistant. To integrate Gemini later, replace `answer`
// with a call to a secure backend endpoint — never call the AI API from the browser.
const RULES: { id: 'a1' | 'a2' | 'a3' | 'a4' | 'a5'; words: string[] }[] = [
  { id: 'a3', words: ['ph', 'acid', 'alkal', 'அமில', 'கார', 'अम्ल', 'क्षार'] },
  { id: 'a4', words: ['drain', 'waterlog', 'water log', 'வடிகால்', 'தேங்', 'जल निकासी', 'जलभराव'] },
  { id: 'a5', words: ['test', 'lab', 'sample', 'பரிசோதனை', 'ஆய்வக', 'जाँच', 'जांच', 'प्रयोगशाला'] },
  { id: 'a2', words: ['improve', 'better', 'fertil', 'manure', 'organic', 'மேம்படுத்', 'எரு', 'सुधार', 'खाद'] },
  { id: 'a1', words: ['suitable', 'suit', 'my soil', 'ஏற்றதா', 'பொருத்த', 'उपयुक्त'] },
];

export function answer(q: string, t: TFn, latest?: Assessment): string {
  const s = q.toLowerCase();
  const rule = RULES.find((r) => r.words.some((w) => s.includes(w)));
  if (!rule) return t('ai.fallback');
  if (rule.id === 'a1') {
    if (!latest) return t('ai.a1none');
    const status = t(`soil.st.${latest.result.status}`);
    const lim = latest.result.limitations[0];
    return lim ? t('ai.a1', { farm: latest.input.farmName, status, lim: t(lim) }) : t('ai.a1nolim', { farm: latest.input.farmName, status });
  }
  return t(`ai.${rule.id}`);
}
