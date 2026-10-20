import { pool } from '../db.js'
import { generateModelReport, getReportEmotionSummary } from '../services/reportService.js'
import { generateExplainabilityReport } from '../services/explainabilityReportService.js'

const parseJson = (value) => typeof value === 'string' ? JSON.parse(value) : value

export function formatAssessment(row) {
  const date = row.created_at instanceof Date ? row.created_at : new Date(row.created_at)
  const createdAt = Number.isNaN(date.getTime()) ? null : date.toISOString()
  const face = row.face_analysis ? parseJson(row.face_analysis) : null
  const text = row.text_analysis ? parseJson(row.text_analysis) : { indicators: parseJson(row.text_indicators) }
  const voice = row.voice_analysis ? parseJson(row.voice_analysis) : null
  const report = generateModelReport({ faceAnalysis: face, textAnalysis: text, voiceAnalysis: voice })
  const { primaryEmotion, secondaryEmotion } = getReportEmotionSummary(report)
  return {
    id: row.id,
    stressScore: row.stress_score,
    stressLevel: row.stress_level,
    primaryEmotion,
    secondaryEmotion,
    reflection: row.reflection,
    context: parseJson(row.context),
    emotions: parseJson(row.emotions),
    text,
    face,
    voice,
    report,
    explainabilityReport: row.ai_report ? parseJson(row.ai_report) : null,
    contributions: parseJson(row.contributions),
    createdAt,
    completedAt: createdAt,
    shortDate: createdAt,
  }
}

export async function findByProfileId(profileId) {
  const [rows] = await pool.execute(
    'SELECT * FROM assessments WHERE profile_id = ? ORDER BY created_at DESC',
    [profileId],
  )
  return rows.map(formatAssessment)
}

export async function findReportById(profileId, assessmentId) {
  const [rows] = await pool.execute(
    'SELECT * FROM assessments WHERE id = ? AND profile_id = ? LIMIT 1',
    [assessmentId, profileId],
  )
  if (!rows.length) return null

  const row = rows[0]
  const existingReport = row.ai_report ? parseJson(row.ai_report) : null
  const shouldGenerate = !existingReport || existingReport.provider === 'template' ||
    (existingReport.provider === 'rules' && Boolean(process.env.GEMINI_API_KEY?.trim()) && !existingReport.generationNote)
  if (shouldGenerate) {
    const face = row.face_analysis ? parseJson(row.face_analysis) : null
    const text = row.text_analysis ? parseJson(row.text_analysis) : null
    const voice = row.voice_analysis ? parseJson(row.voice_analysis) : null
    const context = parseJson(row.context)
    const modelReport = generateModelReport({ faceAnalysis: face, textAnalysis: text, voiceAnalysis: voice })
    row.ai_report = await generateExplainabilityReport({
      faceAnalysis: face,
      textAnalysis: text,
      voiceAnalysis: voice,
      modelReport,
      context,
    })
    await pool.execute(
      'UPDATE assessments SET ai_report = ? WHERE id = ? AND profile_id = ?',
      [JSON.stringify(row.ai_report), assessmentId, profileId],
    )
  }

  return formatAssessment(row)
}

export async function create({ id, profileId, reflection, result, faceAnalysis, textAnalysis, voiceAnalysis }) {
  await pool.execute(
    `INSERT INTO assessments
      (id, profile_id, stress_score, stress_level, primary_emotion, secondary_emotion,
       reflection, context, emotions, text_indicators, contributions, face_analysis, text_analysis, voice_analysis, ai_report)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, profileId, result.stressScore, result.stressLevel, result.primaryEmotion,
      result.secondaryEmotion, reflection, JSON.stringify(result.context),
      JSON.stringify(result.emotions), JSON.stringify(result.text.indicators),
      JSON.stringify(result.contributions), faceAnalysis ? JSON.stringify(faceAnalysis) : null,
      textAnalysis ? JSON.stringify(textAnalysis) : null,
      voiceAnalysis ? JSON.stringify(voiceAnalysis) : null,
      result.explainabilityReport ? JSON.stringify(result.explainabilityReport) : null],
  )
}
