import 'dotenv/config'
import app from './app.js'
import { initializeDatabase } from './db.js'

const port = Number(process.env.PORT || 3001)

try {
  await initializeDatabase()
  app.listen(port, () => console.log(`WellNexa API listening on http://localhost:${port}`))
} catch (error) {
  console.error('WellNexa API could not start:', error)
  process.exitCode = 1
}