import { generateModelReport, getReportEmotionSummary } from './reportService.js'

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
export function buildAssessment({ reflection, context, textAnalysis, faceAnalysis, voiceAnalysis }) {
  const hasReflection = typeof reflection === 'string' && reflection.trim().length > 0
  const analysis = analyzeReflection(hasReflection ? reflection : '')
  const hasContext = Boolean(context)
  const workload = hasContext ? Math.max(0, Math.min(10, Number(context.workload) || 0)) : null
  const sleepImpact = hasContext ? ({ Poor: 18, Average: 8, Good: 0 }[context.sleepQuality] ?? 8) : null
  const contextScore = hasContext ? 20 + workload * 5 + sleepImpact : null
  const scoreInputs = [
    ...(hasReflection ? [{ score: analysis.score, weight: 0.65 }] : []),
    ...(hasContext ? [{ score: contextScore, weight: 0.35 }] : []),
  ]
  const totalWeight = scoreInputs.reduce((sum, item) => sum + item.weight, 0)
  const stressScore = Math.round(totalWeight
    ? scoreInputs.reduce((sum, item) => sum + item.score * item.weight, 0) / totalWeight
    : 50)
  const stressLevel = stressScore >= 65 ? 'High' : stressScore >= 35 ? 'Moderate' : 'Low'
  const report = generateModelReport({ faceAnalysis, textAnalysis, voiceAnalysis })
  const { primaryEmotion, secondaryEmotion } = getReportEmotionSummary(report)
  const createdAt = new Date()

  return {
    stressScore,
    stressLevel,
    primaryEmotion,
    secondaryEmotion,
    emotions: [],
    report,
    text: textAnalysis ?? { indicators: hasReflection ? analysis.indicators : [] },
    context,
    contributions: [
      ...(hasContext ? [
        { name: 'Reported workload', amount: workload * 10, level: 'Based on your response' },
      ] : []),
      ...(hasReflection ? [
        { name: 'Written reflection', amount: Math.min(100, analysis.score), level: 'Rule-based estimate' },
      ] : []),
      ...(hasContext ? [
        { name: 'Sleep quality', amount: sleepImpact * 4, level: 'Based on your response' },
      ] : []),
    ],
    createdAt,
    // Send a timezone-explicit instant; the browser formats it in the user's
    // local timezone for display.
    completedAt: createdAt.toISOString(),
    shortDate: createdAt.toISOString(),
  }
}
