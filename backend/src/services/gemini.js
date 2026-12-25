import { GoogleGenAI } from '@google/genai';
import fs from 'fs';
import path from 'path';

const MODEL = () => {
  const m = (process.env.GEMINI_MODEL || '').trim();
  return !m || m === 'gemini-3.8-flash' || m === 'gemini-3.5-flash' ? 'gemini-3-flash-preview' : m;
};
const GEMINI_FALLBACK_MODELS = ['gemini-3-flash-preview', 'gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-3.6-flash'];

async function callGemini(paramsBuilder, timeoutMs = 18000) {
  const ai = getClient();
  const candidates = Array.from(new Set([MODEL(), ...GEMINI_FALLBACK_MODELS]));
  let lastErr;
  for (const model of candidates) {
    try {
      const params = paramsBuilder(model);
      const res = await Promise.race([
        ai.models.generateContent(params),
        new Promise((_, reject) => setTimeout(() => reject(new Error(`Timeout on ${model}`)), timeoutMs)),
      ]);
      return { res, model };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

async function ocrExtractText(filePath, mimeType) {
  if (mimeType === 'application/pdf') return '';
  try {
    const { createWorker } = await import('tesseract.js');
    const worker = await createWorker('eng');
    try {
      const { data } = await worker.recognize(filePath);
      return (data?.text || '').trim();
    } finally {
      await worker.terminate().catch(() => {});
    }
  } catch {
    return '';
  }
}

function formatAiError(err) {
  const raw = String(err?.message || err || '');
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return 'AI rate limit reached temporarily. Please wait 30 seconds or review/enter values manually below.';
  }
  if (raw.includes('503') || raw.includes('UNAVAILABLE')) {
    return 'AI service is temporarily busy. Please try again in a moment or enter values manually below.';
  }
  if (raw.includes('Timeout')) {
    return 'AI took too long to respond. Please enter or verify values manually below.';
  }
  return 'Could not read certificate automatically. Please enter or verify the lab values below.';
}

const LANG_NAME = {
  en: 'English',
  ta: 'Tamil (தமிழ் script, simple everyday farmer-friendly Tamil)',
  hi: 'Hindi (हिन्दी Devanagari script, simple everyday farmer-friendly Hindi)',
  th: 'Thanglish (spoken Tamil written in English/Latin letters, e.g., "Unga mannoda pH level konjam kuraiva irukku. Sunnambu serkka vendiyathu irukkalam.")',
};

export function isGeminiConfigured() {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  const groq = (process.env.GROQ_API_KEY || '').trim();
  return Boolean((key && key !== 'your_gemini_api_key_here') || groq);
}

async function callGroq(messages, { json = false, model = 'openai/gpt-oss-20b' } = {}) {
  const key = (process.env.GROQ_API_KEY || '').trim();
  if (!key) throw new Error('GROQ_API_KEY is not configured');
  const body = { model, messages, temperature: 0.3 };
  if (json) body.response_format = { type: 'json_object' };
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `Groq error (${res.status})`);
  return data?.choices?.[0]?.message?.content || '';
}

function getClient() {
  if (!isGeminiConfigured()) {
    const err = new Error('GEMINI_API_KEY is not configured in backend/.env');
    err.code = 'AI_NOT_CONFIGURED';
    throw err;
  }
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY.trim() });
}

function extractJson(text) {
  if (!text) return null;
  const cleaned = text.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        return null;
      }
    }
    return null;
  }
}

function resolveMime(filePath, mimeType) {
  if (mimeType && mimeType !== 'application/octet-stream') return mimeType;
  const ext = path.extname(filePath || '').toLowerCase();
  if (ext === '.pdf') return 'application/pdf';
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

function filePart(filePath, mimeType) {
  const buf = fs.readFileSync(filePath);
  return {
    inlineData: {
      data: buf.toString('base64'),
      mimeType: resolveMime(filePath, mimeType),
    },
  };
}

/**
 * Extracts soil values ONLY if explicitly present in the uploaded JPG/PNG/PDF certificate.
 * Never invents missing values. Returns structured AI guidance in the requested language.
 */
export async function analyzeSoilCertificate({ filePath, mimeType, lang = 'en' }) {
  const prompt = `You are an expert Indian agricultural soil scientist helping turmeric farmers.
Analyze this uploaded soil test report (image or PDF).
STRICT RULES:
1. Extract ONLY parameters that are explicitly written in the document. If a parameter is NOT clearly readable or NOT present, set its value to null. NEVER invent, guess, or fabricate laboratory values.
2. Clearly distinguish extracted lab numbers from your AI recommendations.
3. Write all human-readable explanations in ${LANG_NAME[lang] || LANG_NAME.en}.
4. Optimal turmeric soil pH is roughly 5.5 to 7.5. If pH is outside this range, include a clear warning such as "Your soil pH level needs attention." (translated appropriately for ${lang}) and explain what it means, why it matters, improvement options, and which agricultural expert to consult.
5. Return ONLY valid JSON matching this exact structure:
{
  "extracted": {
    "labName": string | null,
    "sampleDate": string | null,
    "soilType": "red" | "black" | "alluvial" | "sandy" | "clay" | "loamy" | "laterite" | "other" | null,
    "ph": number | null,
    "nitrogen": number | null,
    "phosphorus": number | null,
    "potassium": number | null,
    "organicCarbon": number | null,
    "electricalConductivity": number | null,
    "moisture": number | null,
    "otherParameters": [{ "name": string, "value": string, "unit": string | null }]
  },
  "analysis": {
    "suitableForTurmeric": "suitable" | "needsImprovement" | "notRecommended" | "insufficientData",
    "summary": string,
    "parametersNeedingAttention": [
      {
        "parameter": string,
        "observedValue": string,
        "headline": string,
        "whatItMeans": string,
        "whyItMatters": string,
        "improvementOptions": string[],
        "expertToConsult": string
      }
    ],
    "soilImprovementMethods": string[],
    "nutrientAndFertilizerGuidance": string,
    "irrigationConsiderations": string,
    "disclaimer": string
  }
}`;

  const resolvedMime = resolveMime(filePath, mimeType);
  const fp = filePart(filePath, resolvedMime);

  try {
    const { res, model } = await callGemini((model) => ({
      model,
      contents: [fp, prompt],
      config: { responseMimeType: 'application/json', temperature: 0.2 },
    }));
    const parsed = extractJson(res.text);
    if (!parsed) throw new Error('Could not parse structured soil report output.');
    return { ...parsed, aiModel: model };
  } catch (err) {
    if (process.env.GROQ_API_KEY) {
      const ocrText = await ocrExtractText(filePath, resolvedMime);
      if (ocrText && ocrText.length > 10) {
        const text = await callGroq([{
          role: 'user',
          content: `${prompt}\n\nOCR TEXT EXTRACTED FROM SOIL CERTIFICATE:\n"""\n${ocrText}\n"""`,
        }], { json: true });
        const parsed = extractJson(text);
        if (parsed) return { ...parsed, aiModel: 'tesseract+groq/gpt-oss-20b' };
      }
    }
    throw new Error(formatAiError(err));
  }
}

/**
 * Generates localized AI soil explanation from user-entered + extracted values without inventing missing metrics.
 */
export async function analyzeSoilValues({ input, deterministic, lang = 'en' }) {
  const prompt = `You are an expert Indian turmeric agronomy advisor.
Review these farmer-provided and/or verified soil inputs (empty strings mean NOT tested / NOT provided — NEVER invent missing values):
${JSON.stringify(input)}
Preliminary deterministic score summary: ${JSON.stringify(deterministic)}

Write a clear, practical explanation in ${LANG_NAME[lang] || LANG_NAME.en} suitable for an Indian turmeric farmer with simple wording.
If soil is suitable for turmeric, confirm it clearly and mention best next steps for land preparation.
If any parameter needs improvement or soil is not suitable yet, list clear soil preparation & amendment methods step by step (what to add/do to prepare the soil before planting).
If pH is provided and outside 5.5-7.5, highlight "Your soil pH level needs attention." (in ${lang}).
Return ONLY valid JSON:
{
  "summary": string,
  "parametersNeedingAttention": [
    {
      "parameter": string,
      "observedValue": string,
      "headline": string,
      "whatItMeans": string,
      "whyItMatters": string,
      "improvementOptions": string[],
      "expertToConsult": string
    }
  ],
  "soilImprovementMethods": string[],
  "nutrientAndFertilizerGuidance": string,
  "irrigationConsiderations": string,
  "disclaimer": string
}`;

  try {
    const { res, model } = await callGemini((model) => ({
      model,
      contents: prompt,
      config: { responseMimeType: 'application/json', temperature: 0.3, tools: [{ googleSearch: {} }] },
    }));
    const parsed = extractJson(res.text);
    if (!parsed) throw new Error('Could not parse AI soil analysis.');
    return { ...parsed, aiModel: model };
  } catch (err) {
    if (process.env.GROQ_API_KEY) {
      const text = await callGroq([{ role: 'user', content: prompt }], { json: true });
      const parsed = extractJson(text);
      if (parsed) return { ...parsed, aiModel: 'groq/gpt-oss-20b' };
    }
    throw new Error(formatAiError(err));
  }
}

/**
 * Analyzes uploaded field images: weed, crop growth, leaf disease, or turmeric grade estimation.
 */
export async function analyzeCropImage({ filePath, mimeType, kind, context = {}, lang = 'en' }) {
  const instructions = {
    weed: `Identify any visible weeds in this turmeric field photo. Suggest safe, practical weed management methods (mulching, hand weeding, inter-cultivation, and advising consultation with an Agriculture Officer before chemical herbicides). If image is unclear, state that honestly.`,
    growth: `Assess visible turmeric crop growth condition from this photo (canopy vigor, leaf greenness, spacing/density, visible stress). Provide practical suggestions to improve crop growth.`,
    leaf_disease: `Inspect this turmeric leaf/plant photo for possible disease symptoms (such as leaf spot, leaf blotch, blight, rhizome rot clues, or yellowing/nutrient stress). Explain possible causes, preventive measures, and clearly state when to consult an Agriculture Department expert.`,
    turmeric_grade: `Inspect this cured/raw turmeric photo and provide an indicative visual grade estimate (A, B, or C) based on color, finger size/uniformity, and cleanliness, plus drying/polishing guidance. MUST include a clear disclaimer that image analysis is only an estimate and NOT a laboratory-grade quality certification.`,
  };

  const prompt = `You are a turmeric agriculture specialist assisting an Indian farmer.
Task: ${instructions[kind] || instructions.growth}
Context: ${JSON.stringify(context)}
Language: ${LANG_NAME[lang] || LANG_NAME.en}
Do NOT invent facts not visible in the image. Return ONLY valid JSON:
{
  "title": string,
  "identifiedCondition": string,
  "confidenceNote": string,
  "possibleCauses": string[],
  "recommendedActions": string[],
  "preventiveMeasures": string[],
  "estimatedGrade": "A" | "B" | "C" | null,
  "expertConsultationRecommended": boolean,
  "disclaimer": string
}`;

  const fp = filePart(filePath, mimeType);
  try {
    const { res, model } = await callGemini((model) => ({
      model,
      contents: [fp, prompt],
      config: { responseMimeType: 'application/json', temperature: 0.25 },
    }));
    const parsed = extractJson(res.text);
    if (!parsed) throw new Error('Could not parse AI image analysis.');
    return { ...parsed, aiModel: model };
  } catch (err) {
    throw new Error(formatAiError(err));
  }
}

/**
 * Context-aware TurmericFlow Chatbot supporting English, Tamil, Hindi, and Thanglish.
 */
export async function chatWithFarmer({ message, history = [], context = {}, lang = 'en', role = 'farmer' }) {
  const systemInstruction = `You are TurmericFlow AI, a helpful, honest agricultural & supply-chain assistant for Indian turmeric stakeholders (current user role: ${role}).
ALWAYS respond in ${LANG_NAME[lang] || LANG_NAME.en}.
Use simple, clear, practical language that a farmer with basic smartphone experience can understand.
You have the user's actual farm & platform context below.
STRICT HONESTY RULES:
- Use ONLY the context provided below. If soil data, planting date, or market prices are missing from context, clearly say you don't have that record yet and suggest adding/checking it — NEVER invent numbers or pretend data exists.
- Never give medical, financial, or guaranteed yield/price promises.
- Remind users to verify critical treatments or market prices with local Agriculture Department officers or regulated markets.

USER CONTEXT:
${JSON.stringify(context)}`;

  const contents = [
    ...history.slice(-10).map((m) => ({
      role: m.sender === 'user' ? 'user' : 'model',
      parts: [{ text: m.message_text }],
    })),
    { role: 'user', parts: [{ text: message }] },
  ];

  try {
    const { res, model } = await callGemini((model) => ({
      model,
      contents,
      config: { systemInstruction, temperature: 0.4, tools: [{ googleSearch: {} }] },
    }));
    return { reply: res.text?.trim() || 'I could not generate a response right now.', aiModel: model };
  } catch (err) {
    if (process.env.GROQ_API_KEY) {
      const groqMsgs = [
        { role: 'system', content: systemInstruction },
        ...history.slice(-10).map((m) => ({ role: m.sender === 'user' ? 'user' : 'assistant', content: m.message_text })),
        { role: 'user', content: message },
      ];
      const reply = await callGroq(groqMsgs);
      return { reply: reply.trim() || 'I could not generate a response right now.', aiModel: 'groq/gpt-oss-20b' };
    }
    throw new Error(formatAiError(err));
  }
}

/**
 * Context-aware Intelligent Farming Assistant summary across all farm modules.
 */
export async function generateAssistantBrief({ context, lang = 'en' }) {
  const prompt = `You are the TurmericFlow Intelligent Farming Assistant.
Review ONLY the available farmer records below (never invent missing records):
${JSON.stringify(context)}

Generate concise, actionable suggestions in ${LANG_NAME[lang] || LANG_NAME.en} covering ONLY areas relevant to available data (soil improvement, seed treatment, irrigation, fertilizer, weed management, crop health, harvest readiness). If data for a section is missing, suggest recording it first rather than guessing.
Return ONLY valid JSON:
{
  "headline": string,
  "cards": [
    { "area": string, "status": "good" | "attention" | "missing_data", "advice": string }
  ],
  "nextBestAction": string,
  "disclaimer": string
}`;

  try {
    const { res, model } = await callGemini((model) => ({
      model,
      contents: prompt,
      config: { responseMimeType: 'application/json', temperature: 0.3, tools: [{ googleSearch: {} }] },
    }));
    const parsed = extractJson(res.text);
    if (!parsed) throw new Error('Could not parse farming assistant brief.');
    return { ...parsed, aiModel: model };
  } catch (err) {
    if (process.env.GROQ_API_KEY) {
      const text = await callGroq([{ role: 'user', content: prompt }], { json: true });
      const parsed = extractJson(text);
      if (parsed) return { ...parsed, aiModel: 'groq/gpt-oss-20b' };
    }
    throw new Error(formatAiError(err));
  }
}

/**
 * Converts a farmer's natural chat/voice diary note into a categorized activity.
 */
export async function parseDiaryNote({ note, lang = 'en' }) {
  const prompt = `Convert this Indian turmeric farmer's daily note into a structured farming activity.
Note: "${note}"
Language for summary: ${LANG_NAME[lang] || LANG_NAME.en}
Return ONLY valid JSON:
{
  "activityType": "irrigation" | "fertilizer" | "weeding" | "seed_treatment" | "planting" | "pest_control" | "harvest" | "processing" | "general",
  "cleanDescription": string
}`;
  try {
    const { res } = await callGemini((model) => ({
      model,
      contents: prompt,
      config: { responseMimeType: 'application/json', temperature: 0.1 },
    }));
    return extractJson(res.text) || { activityType: 'general', cleanDescription: note };
  } catch {
    if (process.env.GROQ_API_KEY) {
      try {
        const text = await callGroq([{ role: 'user', content: prompt }], { json: true });
        return extractJson(text) || { activityType: 'general', cleanDescription: note };
      } catch { /* fall through */ }
    }
    return { activityType: 'general', cleanDescription: note };
  }
}

/**
 * Processing & Drying condition guidance + Market Outlook AI.
 */
export async function generateProcessingAdvice({ stage, variety, rawQtyKg, dryingDetails, lang = 'en' }) {
  const prompt = `Give concise, practical post-harvest turmeric processing guidance in ${LANG_NAME[lang] || LANG_NAME.en}.
Stage: ${stage}, Variety: ${variety}, Raw Quantity: ${rawQtyKg} kg, Details: ${dryingDetails || 'none'}.
Focus on hygienic boiling, safe drying moisture (~8-10%), polishing, grading, and dry storage. Keep under 120 words.`;
  try {
    const { res, model } = await callGemini((model) => ({
      model,
      contents: prompt,
      config: { temperature: 0.3 },
    }));
    return { advice: res.text?.trim() || '', aiModel: model };
  } catch (err) {
    if (process.env.GROQ_API_KEY) {
      const reply = await callGroq([{ role: 'user', content: prompt }]);
      return { advice: reply.trim() || '', aiModel: 'groq/gpt-oss-20b' };
    }
    throw new Error(formatAiError(err));
  }
}

export async function generateMarketOutlook({ marketName, varietyName, recentPrices, lang = 'en' }) {
  const prompt = `Analyze these recent turmeric market prices (₹ per quintal) for ${marketName} (${varietyName}):
${JSON.stringify(recentPrices)}
Respond in ${LANG_NAME[lang] || LANG_NAME.en} with valid JSON:
{
  "direction": "rising" | "falling" | "steady",
  "predictedModal": number,
  "rationale": string
}
Keep rationale brief, honest, and clearly state it is an estimate based on recorded price history, not a guaranteed future market price.`;
  try {
    const { res, model } = await callGemini((model) => ({
      model,
      contents: prompt,
      config: { responseMimeType: 'application/json', temperature: 0.25 },
    }));
    const parsed = extractJson(res.text);
    if (!parsed) throw new Error('Could not parse market outlook.');
    return { ...parsed, aiModel: model };
  } catch (err) {
    if (process.env.GROQ_API_KEY) {
      const text = await callGroq([{ role: 'user', content: prompt }], { json: true });
      const parsed = extractJson(text);
      if (parsed) return { ...parsed, aiModel: 'groq/gpt-oss-20b' };
    }
    throw new Error(formatAiError(err));
  }
}
