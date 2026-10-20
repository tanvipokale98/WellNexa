const labelAliases = new Map([
  ['ang', 'anger'], ['angry', 'anger'], ['anger', 'anger'],
  ['fearful', 'fear'], ['fear', 'fear'],
  ['sad', 'sadness'], ['sadness', 'sadness'],
  ['hap', 'joy'], ['happy', 'joy'], ['joy', 'joy'],
  ['surprised', 'surprise'], ['surprise', 'surprise'],
  ['neu', 'neutral'], ['neutral', 'neutral'],
])

const titleCase = (value) => value
  .replaceAll('_', ' ')
  .replace(/\b\w/g, (letter) => letter.toUpperCase())

function topPrediction(predictions) {
  if (!Array.isArray(predictions) || predictions.length === 0) return null
  return predictions.reduce((top, item) => item.score > top.score ? item : top)
}

export function generateModelReport({ faceAnalysis, textAnalysis, voiceAnalysis } = {}) {
  const sources = [
    ['face', 'Facial expression', faceAnalysis?.expressionDistribution],
    ['text', 'Written reflection', textAnalysis?.predictions],
    ['voice', 'Vocal expression', voiceAnalysis?.predictions],
  ]
  const signals = sources.flatMap(([key, name, predictions]) => {
    const top = topPrediction(predictions)
    if (!top) return []
    const label = String(top.label).trim().toLowerCase()
    return [{
      key,
      name,
      label: titleCase(label),
      score: top.score,
      comparableLabel: labelAliases.get(label) ?? label,
    }]
  })

  const counts = new Map()
  signals.forEach((signal) => counts.set(
    signal.comparableLabel,
    (counts.get(signal.comparableLabel) ?? 0) + 1,
  ))
  const mostCommon = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]
  const matchingSignals = mostCommon && mostCommon[1] >= 2
    ? signals.filter((signal) => signal.comparableLabel === mostCommon[0]).map((signal) => signal.key)
    : []
  const agreement = signals.length < 2
    ? 'insufficient'
    : matchingSignals.length >= 2
      ? 'agreement'
      : 'mixed'

  let summary
  if (agreement === 'agreement') {
    summary = `The available models share ${titleCase(mostCommon[0])} as their top label in ${matchingSignals.length} of ${signals.length} signals.`
  } else if (agreement === 'mixed') {
    summary = 'The models returned different top labels. Review each signal separately; they measure different forms of expression.'
  } else if (signals.length === 1) {
    summary = 'Only one model result is available, so cross-model agreement cannot be assessed.'
  } else {
    summary = 'No face, text, or voice model results are available for comparison.'
  }

  return {
    method: 'top_prediction_comparison',
    summary,
    agreement,
    availableSignals: signals.length,
    matchingSignals,
    signals: signals.map(({ comparableLabel, ...signal }) => signal),
    scoreNote: "Scores are model-reported classification scores for the listed label. They are not calibrated probabilities of a person's emotional state, stress, or health.",
    limitation: 'Face and voice models estimate visible or vocal expression; the text model estimates emotion in written language. These models are not validated to measure stress or diagnose a health condition.',
  }
}

export function getReportEmotionSummary(report) {
  const primarySignal = report.matchingSignals.length >= 2
    ? report.signals.find((signal) => signal.key === report.matchingSignals[0])
    : report.signals.length === 1 ? report.signals[0] : null
  const primaryEmotion = primarySignal?.label ?? (report.signals.length ? 'Mixed signals' : 'Unavailable')
  const secondaryEmotion = 'Not available'
  return { primaryEmotion, secondaryEmotion }
}
