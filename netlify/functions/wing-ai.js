/**
 * Netlify Serverless Function: AI Wing Assistant (Gemini Free Tier Proxy)
 * Keeps GEMINI_API_KEY strictly on the server (process.env.GEMINI_API_KEY).
 * Supports modes: 'report', 'notice', 'parse-list'.
 */

const MAX_INPUT_LENGTH = 4000;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

function getCorsHeaders(origin) {
  const allowedExact = new Set([
    'https://musf-wafy-union.web.app',
    'https://musf-wafy-union.firebaseapp.com'
  ]);
  const isLocal =
    typeof origin === 'string' &&
    (/^http:\/\/localhost(:\d+)?$/.test(origin) || /^http:\/\/127\.0\.0\.1(:\d+)?$/.test(origin));

  const allowOrigin =
    origin && (allowedExact.has(origin) || isLocal) ? origin : 'https://musf-wafy-union.web.app';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
    'Content-Type': 'application/json; charset=utf-8'
  };
}

function buildPrompt(mode, input, language, wingName) {
  const langLabel = language === 'ml' ? 'Malayalam' : 'English';
  const wingLabel = wingName ? ` for "${wingName}"` : '';

  if (mode === 'report') {
    return (
      `You are an official documentation assistant for MUSF Wafy Union (Majlis Umariyya Wafy College)${wingLabel}. ` +
      `Convert the following rough notes (which may be in Malayalam, Manglish, or English) into a clean, formal wing activity report written in ${langLabel}. ` +
      `Include these clear sections:\n` +
      `1. Title\n2. Date & Venue (only if mentioned in the notes; omit or write "Not specified" if absent — never invent)\n3. Summary\n4. Key Highlights (bullet points)\n\n` +
      `Rough notes:\n${input}`
    );
  }

  if (mode === 'notice') {
    return (
      `You are a union communications assistant for MUSF Wafy Union (Majlis Umariyya Wafy College)${wingLabel}. ` +
      `Convert the following brief instruction into a polished, ready-to-share official union announcement / circular / WhatsApp caption written in ${langLabel}. ` +
      `Keep it concise, respectful, and clearly structured with a Title, Body, and Call to Action.\n\n` +
      `Instruction:\n${input}`
    );
  }

  return (
    `Extract structured participant/member rows from the following messy WhatsApp or text list. ` +
    `Return ONLY a valid JSON array of objects. Each object must have keys: ` +
    `"name" (string), "class" (string, empty if not present), "chestNo" (string, empty if not present), "id" (string, CIC/admission ID if present else empty). ` +
    `Do not invent missing values.\n\n` +
    `Text:\n${input}`
  );
}

export async function handler(event) {
  const origin = event?.headers?.origin || event?.headers?.Origin || '';
  const headers = getCorsHeaders(origin);

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ ok: false, error: 'Method not allowed. Use POST.' })
    };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 503,
      headers,
      body: JSON.stringify({
        ok: false,
        error: 'GEMINI_API_KEY is not configured on the Netlify server.'
      })
    };
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ ok: false, error: 'Invalid JSON request body.' })
    };
  }

  const mode = String(body.mode || '').trim();
  const language = body.language === 'en' ? 'en' : 'ml';
  const wingName = String(body.wingName || '').trim().slice(0, 80);
  const input = String(body.input || '').trim();

  if (!['report', 'notice', 'parse-list'].includes(mode)) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ ok: false, error: 'Invalid mode. Use report, notice, or parse-list.' })
    };
  }

  if (!input) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ ok: false, error: 'Please enter some text first.' })
    };
  }

  if (input.length > MAX_INPUT_LENGTH) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({
        ok: false,
        error: `Input exceeds ${MAX_INPUT_LENGTH} characters limit to protect free-tier quota.`
      })
    };
  }

  const prompt = buildPrompt(mode, input, language, wingName);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const geminiRes = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig:
          mode === 'parse-list'
            ? { responseMimeType: 'application/json', temperature: 0.1 }
            : { temperature: 0.4 }
      })
    });

    if (geminiRes.status === 429) {
      return {
        statusCode: 429,
        headers,
        body: JSON.stringify({
          ok: false,
          error: 'Free-tier AI rate limit reached (429). Please wait a minute and try again.'
        })
      };
    }

    const geminiJson = await geminiRes.json().catch(() => ({}));
    if (!geminiRes.ok) {
      const apiErrMsg = geminiJson?.error?.message || `Gemini API error (${geminiRes.status}).`;
      const isModelRejected =
        geminiRes.status === 404 ||
        /model|not found|not supported/i.test(apiErrMsg);
      return {
        statusCode: geminiRes.status || 502,
        headers,
        body: JSON.stringify({
          ok: false,
          model: GEMINI_MODEL,
          error: isModelRejected
            ? `Gemini model "${GEMINI_MODEL}" was rejected by the API (${geminiRes.status}): ${apiErrMsg}`
            : apiErrMsg
        })
      };
    }

    const rawText =
      geminiJson?.candidates?.[0]?.content?.parts
        ?.map((p) => p?.text || '')
        .join('')
        .trim() || '';

    if (mode === 'parse-list') {
      let parsedRows = [];
      try {
        const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
        const parsed = JSON.parse(cleaned);
        parsedRows = Array.isArray(parsed) ? parsed : [];
      } catch {
        return {
          statusCode: 502,
          headers,
          body: JSON.stringify({
            ok: false,
            error: 'Could not parse structured list JSON from AI response.'
          })
        };
      }
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ ok: true, mode, rows: parsedRows })
      };
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ ok: true, mode, text: rawText })
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        ok: false,
        error: err?.message || 'Unexpected error contacting Gemini API.'
      })
    };
  }
}
