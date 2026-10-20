import { findSessionProfile, sessionCookieName } from '../services/authService.js'

export async function requireAuth(request, response, next) {
  try {
    const user = await findSessionProfile(request.cookies?.[sessionCookieName])
    if (!user) return response.status(401).json({ error: 'Please log in to continue.' })
    request.user = user
    next()
  } catch (error) {
    next(error)
  }
}