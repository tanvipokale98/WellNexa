
import {
  Activity,
  ArrowUpRight,
  Brain,
  CalendarDays,
  Camera,
  ChevronRight,
  Coffee,
  Mic,
  Sparkles,
  Wind,
} from 'lucide-react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useNavigate } from 'react-router-dom'
import { recommendations } from '../data/mockData'
import { useWellness } from '../state/wellnessContext'
import { Button, Card, Pill, ScoreRing } from '../components/ui'

const signalIcons = [Camera, Mic, Brain, CalendarDays]
const signalLabels = ['Face', 'Voice', 'Text', 'Context']
const recIcons = [Wind, Sparkles, Coffee, Activity]

export default function Dashboard() {
  const navigate = useNavigate()
  const { profile, latestAssessment: assessment, history, loading, error } = useWellness()
  const trendData = history.slice(0, 7).reverse().map((item) => ({
    day: item.shortDate,
    score: item.stressScore,
  }))
  const stressScore = assessment?.stressScore ?? 0
  const stressLevel = assessment?.stressLevel ?? 'No data'
  const previousAssessment = history[1]
  const scoreChange = previousAssessment
    ? assessment.stressScore - previousAssessment.stressScore
    : null

  return (
    <>
      <section className="page-hero page-hero--dashboard">
        <div>
          <p className="overline">YOUR WELLNESS SPACE</p>
          <h1>
            Welcome{profile?.displayName ? `, ${profile.displayName}` : ''}
          </h1>
          <p>Here’s an overview of your recent well-being assessments.</p>
        </div>

        <Button onClick={() => navigate('/assessment')}>
          Start new assessment
        </Button>
      </section>

      {error && <p role="alert">{error}</p>}

      <div className="dashboard-grid">
        <Card className="stress-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">CURRENT STRESS</p>
              <h2>How you’re doing</h2>
            </div>

            <Pill tone={stressLevel === 'High' ? 'rose' : 'amber'}>{stressLevel}</Pill>
          </div>

          <div className="stress-card__content">
            {assessment ? <ScoreRing score={stressScore} /> : <strong>--</strong>}

            <div className="stress-card__copy">
              <p className="stress-level">{stressLevel}</p>

              {scoreChange !== null && (
                <p className="delta">
                  {scoreChange > 0 ? <ArrowUpRight size={16} /> : null}
                  <span>{Math.abs(scoreChange)} points {scoreChange > 0 ? 'above' : scoreChange < 0 ? 'below' : 'equal to'} your previous assessment</span>
                </p>
              )}

              <div className="assessed-at">
                <CalendarDays size={15} />
                <span>
                  <b>Last assessed</b>
                  {assessment?.completedAt ?? (loading ? 'Loading...' : 'No assessments yet')}
                </span>
              </div>
            </div>
          </div>

          <p className="disclaimer">
            <Sparkles size={13} /> Rule-based reflection and context estimate
          </p>
        </Card>

        <Card className="emotion-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">EMOTIONAL STATE</p>
              <h2>Primary emotion</h2>
            </div>

            <span className="emotion-orb">◒</span>
          </div>

          <div className="emotion-head">
            <strong>{assessment?.primaryEmotion ?? 'No assessment yet'}</strong>
            <span>
              Secondary&nbsp; <b>{assessment?.secondaryEmotion ?? 'Not available'}</b>
            </span>
          </div>

          <div className="emotion-bars">
            {(assessment?.emotions ?? []).map((item) => (
              <div className="meter-row" key={item.name}>
                <span>{item.name}</span>

                <div>
                  <i style={{ width: `${item.value}%` }}></i>
                </div>

                <b>{item.value}%</b>
              </div>
            ))}
          </div>
        </Card>

        <Card className="signals-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">MULTIMODAL VIEW</p>
              <h2>Assessment signals</h2>
            </div>

            <Pill tone="green">{assessment ? '2 of 2' : '0 of 2'}</Pill>
          </div>

          <div className="signal-list">
            {signalLabels.slice(2).map((label, index) => {
              const Icon = signalIcons[index + 2]

              return (
                <div className="signal" key={label}>
                  <span className={`signal__icon signal__icon--${index}`}>
                    <Icon size={18} />
                  </span>

                  <span>{label}</span>

                  <small>
                    {assessment ? 'Included' : 'Waiting'} <b>{assessment ? '✓' : '·'}</b>
                  </small>
                </div>
              )
            })}
          </div>

          <p className="signals-footer">
            Estimates use written reflection and context only.
          </p>
        </Card>

        <Card className="chart-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">YOUR RECORD</p>
              <h2>Stress trend</h2>
              <p className="muted">Your saved assessment scores</p>
            </div>

            <button
              className="text-link"
              onClick={() => navigate('/history')}
            >
              View history <ChevronRight size={16} />
            </button>
          </div>

          {trendData.length ? <div className="trend-chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={trendData}
                margin={{
                  top: 14,
                  right: 8,
                  left: -24,
                  bottom: 0,
                }}
              >
                <CartesianGrid
                  strokeDasharray="3 5"
                  vertical={false}
                  stroke="#E9ECF4"
                />

                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{
                    fill: '#8B93A7',
                    fontSize: 12,
                  }}
                  dy={8}
                />

                <YAxis
                  domain={[20, 100]}
                  axisLine={false}
                  tickLine={false}
                  tick={{
                    fill: '#8B93A7',
                    fontSize: 11,
                  }}
                />

                <Tooltip
                  cursor={{
                    stroke: '#C9D2FF',
                    strokeWidth: 2,
                  }}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #E4E8F2',
                    boxShadow:
                      '0 12px 28px rgba(24, 33, 70, .1)',
                  }}
                />

                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="#5266D8"
                  strokeWidth={3}
                  dot={{
                    r: 4,
                    fill: '#fff',
                    stroke: '#5266D8',
                    strokeWidth: 2,
                  }}
                  activeDot={{
                    r: 6,
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div> : <p className="muted">{loading ? 'Loading your history...' : 'Your saved assessments will appear here.'}</p>}
        </Card>

        <Card className="insights-card">
          <div className="insights-icon">
            <Brain size={20} />
          </div>

          <div>
            <p className="eyebrow">LATEST CHECK-IN</p>
            <h2>{assessment ? 'A small moment of support' : 'Your check-in starts here'}</h2>

            <p>
              {assessment
                ? `Your estimate was ${assessment.stressLevel.toLowerCase()} (${assessment.stressScore}/100), based on your reflection and reported context. ${assessment.text.indicators.join(', ')}.`
                : 'Complete a check-in to see your score and the factors it used.'}
            </p>

            <button
              className="text-link"
              onClick={() => navigate('/results')}
            >
              View detailed explanation <ChevronRight size={16} />
            </button>
          </div>
        </Card>

        <section className="recommendations">
          <div className="section-title">
            <div>
              <p className="overline">SMALL STEPS, REAL MOMENTUM</p>
              <h2>Recommended for you</h2>
            </div>

            <p>Wellness suggestions, not medical treatment.</p>
          </div>

          <div className="recommendation-grid">
            {recommendations.slice(0, 3).map((recommendation, index) => {
              const Icon = recIcons[index] ?? Sparkles

              return (
                <Card
                  className="recommendation"
                  key={recommendation.id}
                >
                  <span
                    className={`rec-icon rec-icon--${recommendation.accent}`}
                  >
                    <Icon size={20} />
                  </span>

                  <h3>{recommendation.title}</h3>
                  <p>{recommendation.body}</p>

                  <button className="text-link">
                    {recommendation.action}{' '}
                    <ChevronRight size={16} />
                  </button>
                </Card>
              )
            })}
          </div>
        </section>
      </div>
    </>
  )
}

