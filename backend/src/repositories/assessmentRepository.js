import { pool } from '../db.js'

const parseJson = (value) => typeof value === 'string' ? JSON.parse(value) : value

export function formatAssessment(row) {
  return {
    id: row.id,
    stressScore: row.stress_score,
    stressLevel: row.stress_level,
    primaryEmotion: row.primary_emotion,
    secondaryEmotion: row.secondary_emotion,
    reflection: row.reflection,
    context: parseJson(row.context),
    emotions: parseJson(row.emotions),
    text: row.text_analysis ? parseJson(row.text_analysis) : { indicators: parseJson(row.text_indicators) },
    face: row.face_analysis ? parseJson(row.face_analysis) : null,
    voice: row.voice_analysis ? parseJson(row.voice_analysis) : null,
    contributions: parseJson(row.contributions),
    createdAt: row.created_at,
    completedAt: new Date(row.created_at).toLocaleString(),
    shortDate: new Date(row.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
  }
}

export async function findByProfileId(profileId) {
  const [rows] = await pool.execute(
    'SELECT * FROM assessments WHERE profile_id = ? ORDER BY created_at DESC',
    [profileId],
  )
  return rows.map(formatAssessment)
}

export async function create({ id, profileId, reflection, result, faceAnalysis, textAnalysis, voiceAnalysis }) {
  await pool.execute(
    `INSERT INTO assessments
      (id, profile_id, stress_score, stress_level, primary_emotion, secondary_emotion,
       reflection, context, emotions, text_indicators, contributions, face_analysis, text_analysis, voice_analysis)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, profileId, result.stressScore, result.stressLevel, result.primaryEmotion,
      result.secondaryEmotion, reflection, JSON.stringify(result.context),
      JSON.stringify(result.emotions), JSON.stringify(result.text.indicators),
      JSON.stringify(result.contributions), faceAnalysis ? JSON.stringify(faceAnalysis) : null,
      textAnalysis ? JSON.stringify(textAnalysis) : null,
      voiceAnalysis ? JSON.stringify(voiceAnalysis) : null],
  )
}