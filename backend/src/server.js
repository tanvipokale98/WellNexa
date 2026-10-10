import 'dotenv/config'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import rateLimit from 'express-rate-limit'
import { randomUUID } from 'node:crypto'
import { analyzeReflection, buildAssessment } from './assessment.js'
import {
  createSession,
  destroySession,
  hashPassword,
  normalizeEmail,
  publicProfile,
  requireAuth,
  validateCredentials,
  verifyPassword,
} from './auth.js'
import { initializeDatabase, pool } from './db.js'

const app = express()
const port = Number(process.env.PORT || 3001)
app.use(cors({
  origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  credentials: true,
}))
app.use(express.json({ limit: '32kb' }))
app.use(cookieParser())

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again later.' },
})

const parseJson = (value) => typeof value === 'string' ? JSON.parse(value) : value

const formatAssessment = (row) => ({
  id: row.id,
  stressScore: row.stress_score,
  stressLevel: row.stress_level,
  primaryEmotion: row.primary_emotion,
  secondaryEmotion: row.secondary_emotion,
  reflection: row.reflection,
  context: parseJson(row.context),
  emotions: parseJson(row.emotions),
  text: { indicators: parseJson(row.text_indicators) },
  contributions: parseJson(row.contributions),
  createdAt: row.created_at,
  completedAt: new Date(row.created_at).toLocaleString(),
  shortDate: new Date(row.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
})

app.get('/api/health', async (_request, response) => {
  try {
    await pool.query('SELECT 1')
    response.json({ status: 'ok', database: 'connected' })
  } catch {
    response.status(503).json({ status: 'error', database: 'unavailable' })
  }
})

app.post('/api/auth/signup', authLimiter, async (request, response, next) => {
  const validationError = validateCredentials(request.body ?? {}, true)
  if (validationError) return response.status(400).json({ error: validationError })

  const name = request.body.name.trim()
  const email = normalizeEmail(request.body.email)
  let connection

  try {
    const passwordHash = await hashPassword(request.body.password)
    connection = await pool.getConnection()
    await connection.beginTransaction()
    const [existing] = await connection.execute(
      'SELECT id, password_hash FROM profiles WHERE email = ? FOR UPDATE',
      [email],
    )

    let profileId
    if (existing.length) {
      if (existing[0].password_hash) {
        await connection.rollback()
        return response.status(409).json({ error: 'An account with this email already exists.' })
      }

      profileId = existing[0].id
      await connection.execute(
        'UPDATE profiles SET display_name = ?, password_hash = ?, user_type = ? WHERE id = ?',
        [name, passwordHash, 'Student', profileId],
      )
    } else {
      const [inserted] = await connection.execute(
        'INSERT INTO profiles (display_name, email, password_hash, user_type) VALUES (?, ?, ?, ?)',
        [name, email, passwordHash, 'Student'],
      )
      profileId = inserted.insertId
    }

    await connection.execute(
      'INSERT IGNORE INTO preferences (profile_id) VALUES (?)',
      [profileId],
    )
    await connection.commit()

    const user = { id: profileId, displayName: name, email, userType: 'Student' }
    await createSession(profileId, response)
    response.status(201).json({ user })
  } catch (error) {
    if (connection) await connection.rollback()
    if (error.code === 'ER_DUP_ENTRY') {
      return response.status(409).json({ error: 'An account with this email already exists.' })
    }
    next(error)
  } finally {
    connection?.release()
  }
})

app.post('/api/auth/login', authLimiter, async (request, response, next) => {
  const validationError = validateCredentials(request.body ?? {})
  if (validationError) return response.status(400).json({ error: validationError })

  try {
    const email = normalizeEmail(request.body.email)
    const [rows] = await pool.execute(
      `SELECT id, display_name AS displayName, email, user_type AS userType, password_hash
       FROM profiles WHERE email = ?`,
      [email],
    )
    const account = rows[0]
    if (!account?.password_hash || !await verifyPassword(request.body.password, account.password_hash)) {
      return response.status(401).json({ error: 'Email or password is incorrect.' })
    }

    await createSession(account.id, response)
    response.json({ user: publicProfile(account) })
  } catch (error) {
    next(error)
  }
})

app.post('/api/auth/logout', async (request, response, next) => {
  try {
    await destroySession(request, response)
    response.status(204).end()
  } catch (error) {
    next(error)
  }
})

app.get('/api/auth/me', requireAuth, (request, response) => {
  response.json({ user: publicProfile(request.user) })
})

app.use('/api/profile', requireAuth)
app.use('/api/preferences', requireAuth)
app.use('/api/analyze', requireAuth)
app.use('/api/assessments', requireAuth)

app.get('/api/profile', (request, response) => {
  response.json(publicProfile(request.user))
})

app.get('/api/preferences', async (request, response, next) => {
  try {
    const [rows] = await pool.execute(
      'SELECT face, voice, text, context FROM preferences WHERE profile_id = ?',
      [request.user.id],
    )
    response.json(rows[0])
  } catch (error) {
    next(error)
  }
})

app.put('/api/preferences', async (request, response, next) => {
  const fields = ['face', 'voice', 'text', 'context']
  if (!fields.every((field) => typeof request.body?.[field] === 'boolean')) {
    return response.status(400).json({ error: 'All preference values must be boolean.' })
  }

  try {
    await pool.execute(
      'UPDATE preferences SET face = ?, voice = ?, text = ?, context = ? WHERE profile_id = ?',
      [...fields.map((field) => request.body[field]), request.user.id],
    )
    response.json(request.body)
  } catch (error) {
    next(error)
  }
})

app.post('/api/analyze/text', (request, response) => {
  const reflection = request.body?.reflection
  if (typeof reflection !== 'string' || reflection.trim().length < 12 || reflection.length > 500) {
    return response.status(400).json({ error: 'Reflection must contain 12 to 500 characters.' })
  }
  response.json(analyzeReflection(reflection.trim()))
})

app.get('/api/assessments', async (request, response, next) => {
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM assessments WHERE profile_id = ? ORDER BY created_at DESC',
      [request.user.id],
    )
    response.json(rows.map(formatAssessment))
  } catch (error) {
    next(error)
  }
})

app.post('/api/assessments', async (request, response, next) => {
  const reflection = request.body?.reflection
  const context = request.body?.context
  const workload = Number(context?.workload)
  const sleepQuality = context?.sleepQuality
  if (typeof reflection !== 'string' || reflection.trim().length < 12 || reflection.length > 500) {
    return response.status(400).json({ error: 'Reflection must contain 12 to 500 characters.' })
  }
  if (!context || typeof context.userType !== 'string' || typeof context.situation !== 'string' ||
      !Number.isInteger(workload) || workload < 0 || workload > 10 ||
      !['Poor', 'Average', 'Good'].includes(sleepQuality)) {
    return response.status(400).json({ error: 'Context values are invalid.' })
  }

  try {
    const result = buildAssessment({ reflection: reflection.trim(), context: { ...context, workload } })
    const id = randomUUID()
    await pool.execute(
      `INSERT INTO assessments
        (id, profile_id, stress_score, stress_level, primary_emotion, secondary_emotion,
         reflection, context, emotions, text_indicators, contributions)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, request.user.id, result.stressScore, result.stressLevel, result.primaryEmotion,
        result.secondaryEmotion, reflection.trim(), JSON.stringify(result.context),
        JSON.stringify(result.emotions), JSON.stringify(result.text.indicators),
        JSON.stringify(result.contributions)],
    )
    response.status(201).json({ id, ...result })
  } catch (error) {
    next(error)
  }
})

app.use((error, _request, response, _next) => {
  console.error(error)
  response.status(500).json({ error: 'The server could not complete the request.' })
})

await initializeDatabase()
app.listen(port, () => console.log(`WellNexa API listening on http://localhost:${port}`))