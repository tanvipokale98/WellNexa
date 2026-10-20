import {
  createAccount,
  createSession,
  destroySession,
  findAccountByEmail,
  publicProfile,
  sessionCookieName,
  sessionCookieOptions,
  sessionDurationMs,
  validateCredentials,
  verifyPassword,
} from '../services/authService.js'

export async function signup(request, response, next) {
  const validationError = validateCredentials(request.body ?? {}, true)
  if (validationError) return response.status(400).json({ error: validationError })

  try {
    const account = await createAccount(request.body)
    if (!account) return response.status(409).json({ error: 'An account with this email already exists.' })
    response.cookie(sessionCookieName, account.sessionToken, { ...sessionCookieOptions, maxAge: sessionDurationMs })
    response.status(201).json({
      user: publicProfile(account),
    })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return response.status(409).json({ error: 'An account with this email already exists.' })
    }
    next(error)
  }
}

export async function login(request, response, next) {
  const validationError = validateCredentials(request.body ?? {})
  if (validationError) return response.status(400).json({ error: validationError })

  try {
    const account = await findAccountByEmail(request.body.email)
    if (!account?.password_hash || !await verifyPassword(request.body.password, account.password_hash)) {
      return response.status(401).json({ error: 'Email or password is incorrect.' })
    }
    const token = await createSession(account.id)
    response.cookie(sessionCookieName, token, { ...sessionCookieOptions, maxAge: sessionDurationMs })
    response.json({ user: publicProfile(account) })
  } catch (error) {
    next(error)
  }
}

export async function logout(request, response, next) {
  try {
    await destroySession(request.cookies?.[sessionCookieName])
    response.clearCookie(sessionCookieName, sessionCookieOptions)
    response.status(204).end()
  } catch (error) {
    next(error)
  }
}

export function currentUser(request, response) {
  response.json({ user: publicProfile(request.user) })
}
