// APSRTC Mitra - Multilingual Text-to-Speech
// Provider: Sarvam AI

const LANGUAGES = {
  en: 'en-IN',
  te: 'te-IN',
  hi: 'hi-IN'
};

// Verified female speakers for Sarvam AI bulbul:v3 (docs.sarvam.ai).
const SPEAKERS = {
  en: 'neha',
  te: 'priya',
  hi: 'neha'
};

export const TTS_CONFIG = {
  model: 'bulbul:v3',
  languages: LANGUAGES,
  speakers: SPEAKERS,
  pace: 1.0,
  output_audio_codec: 'mp3'
};

export function isSensitiveSpeechText(text) {
  return /\bDM\d{8}\b/i.test(text) || /\p{Nd}{10,}/u.test(text);
}

export function buildSarvamPayload(text, lang) {
  return {
    text,
    language_code: LANGUAGES[lang],
    model: TTS_CONFIG.model,
    speaker: SPEAKERS[lang] || 'neha',
    pace: TTS_CONFIG.pace,
    output_audio_codec: TTS_CONFIG.output_audio_codec
  };
}

export async function mitraTTS(req, res) {

  const text =
    typeof req.body?.text === 'string'
      ? req.body.text.trim()
      : '';

  const lang = String(
    req.body?.lang || 'en'
  ).toLowerCase();

  if (!text || text.length > 2000) {
    return res.status(400).json({
      error: 'Invalid speech text'
    });
  }

  if (!Object.hasOwn(LANGUAGES, lang)) {
    return res.status(400).json({
      error: 'Unsupported language'
    });
  }

  // Basic protection for sensitive identifiers.

  if (isSensitiveSpeechText(text)) {
    return res.status(400).json({
      error: 'Sensitive identifiers are not supported'
    });
  }

  const key = process.env.SARVAM_API_KEY;

  if (!key) {
    return res.status(503).json({
      error: 'Sarvam speech service is not configured'
    });
  }

  const controller = new AbortController();

  const timer = setTimeout(
    () => controller.abort(),
    20000
  );

  try {

    const response = await fetch(
      'https://api.sarvam.ai/text-to-speech',
      {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
          'api-subscription-key': key
        },

        body: JSON.stringify(buildSarvamPayload(text, lang)),

        signal: controller.signal
      }
    );

    if (!response.ok) {

      console.error(
        'Sarvam TTS error:',
        response.status
      );

      return res.status(502).json({
        error: 'Speech generation failed'
      });
    }

    const result = await response.json();

    const audio = result.audios?.[0];

    if (typeof audio !== 'string' || !audio) {
      return res.status(502).json({
        error: 'No audio received'
      });
    }

    return res.json({
      audio,
      mimeType: 'audio/mpeg',
      lang
    });

  } catch (error) {

    console.error(
      'Mitra TTS error:',
      error.message
    );

    return res.status(502).json({
      error: 'Speech service unavailable'
    });

  } finally {

    clearTimeout(timer);

  }
}