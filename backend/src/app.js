import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import { errorHandler } from './middleware/errorHandler.js'
import apiRoutes from './routes/apiRoutes.js'

const app = express()

app.use(cors({
  origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  credentials: true,
}))
app.use(express.json({ limit: '32kb' }))
app.use(cookieParser())
app.use('/api', apiRoutes)
app.use(errorHandler)

export default app