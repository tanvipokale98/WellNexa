const explanations = {
  face: 'The face model estimates visible facial-expression classes from captured frames. It cannot establish how you feel or measure stress.',
  text: 'The text model estimates emotion classes from the written reflection. It can miss context, nuance, or meaning in unusual phrasing.',
  voice: 'The voice model estimates vocal-expression classes from overlapping audio windows. Its results may vary with language, accent, speaking style, and recording conditions. It does not measure stress or mental health.',
}

function reportInput({ faceAnalysis, textAnalysis, voiceAnalysis }) {
  return [
    ['face', 'Facial expression model', faceAnalysis?.model, faceAnalysis?.expressionDistribution],
    ['text', 'Written reflection emotion model', textAnalysis?.model, textAnalysis?.predictions],
    ['voice', 'Spoken reflection emotion model', voiceAnalysis?.model, voiceAnalysis?.predictions],
  ].flatMap(([key, name, model, predictions]) => {
    if (!Array.isArray(predictions) || predictions.length === 0) return []
    const safePredictions = predictions.map((item) => ({
      label: String(item.label).replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 50),
      score: item.score,
    }))
    const safeModel = typeof model === 'string'
      ? model.replace(/[^A-Za-z0-9_./:-]/g, '').slice(0, 100)
      : ''
    return [{ key, name, model: safeModel || 'Model identifier unavailable', predictions: safePredictions }]
  })
}

function formatScore(score) {
  return Number.isFinite(score) ? `${Math.round(score * 100)}%` : 'unavailable'
}

function explainVoiceModel(voiceAnalysis) {
  if (voiceAnalysis?.supportedLanguages?.length === 1) {
    return `The voice model is intended for ${voiceAnalysis.supportedLanguages.join(', ')} speech and estimates vocal-expression classes from audio. It does not transcribe words; accent, speaking style, and recording conditions can affect its estimates. It does not measure stress or mental health.`
  }
  if (voiceAnalysis?.supportedLanguages?.length > 1) {
    return `This saved multilingual voice model was trained with speech from ${voiceAnalysis.supportedLanguages.join(', ')}. Its vocal-expression estimates may vary across language, accents, speaking styles, and recording conditions. It does not measure stress or mental health.`
  }
  return explanations.voice
}

function buildReport({ signals, modelReport, context, voiceAnalysis }) {
  const overview = signals.length
    ? `This report explains ${signals.length} available model signal${signals.length === 1 ? '' : 's'}. ${signals.map((signal) => {
      const top = signal.predictions.reduce((best, item) => item.score > best.score ? item : best)
      return `${signal.name} ranked "${top.label}" highest (model score ${formatScore(top.score)})`
    }).join('; ')}. These are classifications of separate inputs, not a measure or diagnosis of how you feel.`
    : 'No face, text, or voice model results were saved for this assessment, so there are no model outputs to explain.'
  const workload = Number.isFinite(context?.workload) ? context.workload : 'not provided'
  const sleepQuality = typeof context?.sleepQuality === 'string' ? context.sleepQuality : 'not provided'

  return {
    provider: 'rules',
    overview,
    signalExplanations: {
      face: signals.some((signal) => signal.key === 'face') ? explanations.face : 'Face analysis was not included in this assessment.',
      text: signals.some((signal) => signal.key === 'text') ? explanations.text : 'Text analysis was not included in this assessment.',
      voice: signals.some((signal) => signal.key === 'voice') ? explainVoiceModel(voiceAnalysis) : 'Voice analysis was not included in this assessment.',
    },
    comparison: modelReport.summary,
    contextNote: `Self-reported context: workload ${workload}/10; sleep quality ${sleepQuality}. This context is shown separately and is not a model prediction.`,
    reflectionQuestions: [
      'Which result feels most or least consistent with your own experience?',
      'What recent situation might help explain how you have been feeling?',
    ],
    nextSteps: [
      'Use the results as a prompt for reflection, and focus on changes you have noticed yourself.',
      'If you would like support, consider talking with someone you trust or a qualified professional.',
    ],
    limitations: "Emotion classification scores are not calibrated measures of a person's feelings, stress, or health. The models analyze different inputs and may disagree. This report is for general wellness reflection only.",
  }
}

function reportPromptData(signals, comparison) {
  return {
    availableModelOutputs: signals.map(({ key, name, predictions }) => ({
      key,
      name,
      predictions: predictions.map(({ label, score }) => ({ label, score })),
    })),
    crossModelComparison: comparison,
  }
}

async function generateGeminiOverview(signals, comparison) {
  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey || signals.length === 0) return null

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash'
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    signal: AbortSignal.timeout(20_000),
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: [
          'Write a clear, compassionate report about the supplied model outputs in 3 to 5 short sentences.',
          'Use only the supplied model outputs and comparison. Do not mention reflections, conversations, sleep, workload, or other unsupplied context.',
          'Do not invent a person\'s experiences, results, or causes.',
          'Explain that face and voice classify expression while text classifies written emotion.',
          'Model scores are uncalibrated classifier scores, not probabilities or proof of a person\'s feelings.',
          'Do not diagnose, assess health, or infer stress from emotion labels.',
          'Describe patterns as model estimates and invite the reader to decide whether they fit their own experience.',
          'Return plain text only, with no heading or markdown.',
        ].join(' ') }],
      },
      contents: [{
        role: 'user',
        parts: [{ text: JSON.stringify(reportPromptData(signals, comparison)) }],
      }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 400,
        responseMimeType: 'text/plain',
        thinkingConfig: { thinkingLevel: 'low' },
      },
    }),
  })

  if (!response.ok) throw new Error(`Gemini report request failed with status ${response.status}.`)
  const payload = await response.json()
  const candidate = payload.candidates?.[0]
  const overview = candidate?.content?.parts
    ?.map((part) => part.text || '')
    .join(' ')
    .trim()
  const sentenceCount = overview?.match(/[.!?](?=\s|$)/g)?.length || 0
  if (candidate?.finishReason === 'MAX_TOKENS' || !overview || overview.length > 1800 || sentenceCount < 2) {
    throw new Error('Gemini returned an incomplete report overview.')
  }
  return overview
}

export async function generateExplainabilityReport({ faceAnalysis, textAnalysis, voiceAnalysis, modelReport, context }) {
  const signals = reportInput({ faceAnalysis, textAnalysis, voiceAnalysis })
  const baseReport = buildReport({ signals, modelReport, context, voiceAnalysis })
  const generatedAt = new Date().toISOString()

  if (!process.env.GEMINI_API_KEY || signals.length === 0) {
    return { ...baseReport, generatedAt }
  }

  try {
    const overview = await generateGeminiOverview(signals, modelReport.summary)
    if (!overview) return { ...baseReport, generatedAt }
    return { ...baseReport, provider: 'gemini', overview, generatedAt }
  } catch (error) {
    console.warn(`Gemini report generation failed; using the score-based report (${error.message})`)
    return {
      ...baseReport,
      generatedAt,
      generationNote: 'AI report generation was unavailable, so this saved report uses the score-based explanation.',
    }
  }
}

