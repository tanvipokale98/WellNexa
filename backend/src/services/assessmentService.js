const concernTerms = [
  'anxious', 'anxiety', 'afraid', 'fear', 'worried', 'worry', 'panic',
  'overwhelmed', 'stressed', 'stress', 'exhausted', 'pressure', 'sad',
  'lonely', 'frustrated', 'angry', 'cannot cope', "can't cope", 'hopeless',
]

const positiveTerms = [
  'calm', 'relaxed', 'hopeful', 'confident', 'good', 'grateful', 'supported',
  'excited', 'peaceful', 'happy', 'manageable',
]

const emotionTerms = [
  ['Anxiety', ['anxious', 'anxiety', 'panic', 'worried', 'worry']],
  ['Fear', ['afraid', 'fear', 'scared']],
  ['Sadness', ['sad', 'lonely', 'hopeless']],
  ['Frustration', ['frustrated', 'angry', 'irritated']],
]

const countMatches = (text, terms) =>
  terms.reduce((total, term) => (text.includes(term) ? total + 1 : total), 0)

export function analyzeReflection(reflection) {
  const normalized = reflection.toLowerCase()
  const concernCount = countMatches(normalized, concernTerms)
  const positiveCount = countMatches(normalized, positiveTerms)
  const emotion = emotionTerms.find(([, terms]) =>
    terms.some((term) => normalized.includes(term)),
  )?.[0] || (positiveCount ? 'Calm' : 'Neutral')
  const indicators = []

  if (concernCount) indicators.push('Stress-related language')
  if (emotion === 'Anxiety' || emotion === 'Fear') indicators.push('Anxiety-related wording')
  if (normalized.includes('overwhelmed') || normalized.includes('pressure')) {
    indicators.push('Reported pressure')
  }
  if (positiveCount) indicators.push('Positive coping language')
  if (!indicators.length) indicators.push('No strong stress terms detected')

  return {
    emotion,
    indicators,
    score: Math.max(10, Math.min(95, 28 + concernCount * 11 - positiveCount * 7)),
    concernCount,
    positiveCount,
  }
}

export function buildAssessment({ reflection, context, textAnalysis }) {
  const analysis = analyzeReflection(reflection)
  const workload = Math.max(0, Math.min(10, Number(context.workload) || 0))
  const sleepImpact = { Poor: 18, Average: 8, Good: 0 }[context.sleepQuality] ?? 8
  const contextScore = 20 + workload * 5 + sleepImpact
  const stressScore = Math.round(Math.max(0, Math.min(100, analysis.score * 0.65 + contextScore * 0.35)))
  const stressLevel = stressScore >= 65 ? 'High' : stressScore >= 35 ? 'Moderate' : 'Low'
  const primaryEmotion = textAnalysis?.emotion ?? analysis.emotion
  const secondaryEmotion = primaryEmotion === 'Neutral' ? 'Calm' : 'Neutral'
  const primaryShare = Math.max(35, Math.min(80, 50 + (analysis.concernCount - analysis.positiveCount) * 8))
  const secondaryShare = Math.round((100 - primaryShare) * 0.65)
  const emotions = [
    { name: primaryEmotion, value: primaryShare },
    { name: secondaryEmotion, value: secondaryShare },
    { name: 'Other', value: 100 - primaryShare - secondaryShare },
  ]
  const createdAt = new Date()

  return {
    stressScore,
    stressLevel,
    primaryEmotion,
    secondaryEmotion,
    emotions,
    text: textAnalysis ?? { indicators: analysis.indicators },
    context,
    contributions: [
      { name: 'Reported workload', amount: workload * 10, level: 'Based on your response' },
      { name: 'Written reflection', amount: Math.min(100, analysis.score), level: 'Rule-based estimate' },
      { name: 'Sleep quality', amount: sleepImpact * 4, level: 'Based on your response' },
    ],
    createdAt,
    completedAt: createdAt.toLocaleString(),
    shortDate: createdAt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
  }
}