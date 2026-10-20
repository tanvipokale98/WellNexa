
import {
  Activity,
  ArrowUpRight,
  Brain,
  CalendarDays,
  Camera,
  ChevronRight,
  Mic,
  ListChecks,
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
import { formatAssessmentDate } from '../utils/dateFormat'
import { Button, Card, Pill, ScoreRing } from '../components/ui'

const recIcons = [Wind, ListChecks, Activity]

export default function Dashboard() {
  const navigate = useNavigate()
  const { profile, preferences, latestAssessment: assessment, history, loading, error } = useWellness()
  const trendData = history.slice(0, 7).reverse().map((item) => ({
    day: formatAssessmentDate(item.createdAt || item.completedAt, 'short'),
    score: item.stressScore,
  }))
  const stressScore = assessment?.stressScore ?? 0
  const stressLevel = assessment?.stressLevel ?? 'No data'
  const previousAssessment = history[1]
  const scoreChange = previousAssessment
    ? assessment.stressScore - previousAssessment.stressScore
    : null
  const signalStatuses = [
    { key: 'face', label: 'Face model', icon: Camera, enabled: Boolean(preferences.face) },
    { key: 'voice', label: 'Voice model', icon: Mic, enabled: Boolean(preferences.voice) },
    { key: 'text', label: 'Text model', icon: Brain, enabled: Boolean(preferences.text) },
    { key: 'context', label: 'Context', icon: CalendarDays, enabled: Boolean(preferences.context) },
  ]
  const enabledSignals = signalStatuses.filter((signal) => signal.enabled).length
  const scoreFactors = assessment?.contributions?.map((factor) => factor.name) ?? []
  const stressTone = stressLevel === 'High' ? 'rose' : stressLevel === 'Low' ? 'green' : 'amber'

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
              <p className="eyebrow">CURRENT WELLNESS ESTIMATE</p>
              <h2>How you’re doing</h2>
            </div>

            <Pill tone={assessment ? stressTone : 'neutral'}>{stressLevel}</Pill>
          </div>

          <div className="stress-card__content">
            {assessment
              ? <ScoreRing score={stressScore} />
              : <div className="score-empty"><span>--</span><small>No score yet</small></div>}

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
                  {assessment ? formatAssessmentDate(assessment.createdAt || assessment.completedAt) : (loading ? 'Loading...' : 'No assessments yet')}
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
              <p className="eyebrow">MODEL REPORT</p>
              <h2>Model signal summary</h2>
            </div>

            <span className="emotion-orb"><Sparkles size={18} /></span>
          </div>

          <div className="emotion-head">
            <strong>{assessment?.primaryEmotion ?? 'No assessment yet'}</strong>
            <span>{assessment?.report?.summary ?? 'Model predictions will appear after an assessment.'}</span>
          </div>

          <div className="emotion-bars model-signal-list">
            {(assessment?.report?.signals ?? []).map((signal) => (
              <div className="meter-row" key={signal.key}>
                <span>{signal.name}</span>
                <b>{signal.label} · {Math.round(signal.score * 100)}%</b>
              </div>
            ))}
          </div>
          <p className="model-score-note">Model scores are classifier outputs, not calibrated probabilities or measures of stress.</p>
        </Card>

        <Card className="signals-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">MULTIMODAL VIEW</p>
              <h2>Assessment signals</h2>
            </div>

            <Pill tone="indigo">{enabledSignals} of 4 enabled</Pill>
          </div>

          <div className="signal-list">
            {signalStatuses.map(({ key, label, icon: Icon, enabled }, index) => {
              return (
                <div className="signal" key={key}>
                  <span className={`signal__icon signal__icon--${index}`}>
                    <Icon size={18} />
                  </span>

                  <span>{label}</span>

                  <Pill tone={enabled ? 'green' : 'neutral'}>{enabled ? 'Enabled' : 'Disabled'}</Pill>
                </div>
              )
            })}
          </div>

          <p className="signals-footer">
            These statuses follow your Profile preferences for future assessments.
          </p>
        </Card>

        <Card className="chart-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">YOUR RECORD</p>
              <h2>Wellness estimate trend</h2>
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
                  domain={[0, 100]}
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
                ? `Your estimate was ${assessment.stressLevel.toLowerCase()} (${assessment.stressScore}/100). Score inputs: ${scoreFactors.length ? scoreFactors.join(' and ').toLowerCase() : 'no self-reported factors; a neutral baseline was used'}.`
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
              <h2>Practical steps to try</h2>
            </div>

            <p>Practical options; choose what fits your situation.</p>
          </div>

          <div className="recommendation-grid">
            {recommendations.slice(0, 3).map((recommendation, index) => {
              const Icon = recIcons[index] ?? Sparkles

              return (
                <Card
                  className={`recommendation recommendation--${recommendation.accent}`}
                  key={recommendation.id}
                >
                  <div className="recommendation__top">
                    <span className={`rec-icon rec-icon--${recommendation.accent}`}>
                      <Icon size={20} />
                    </span>
                    <span className="recommendation__step">STEP {String(index + 1).padStart(2, '0')}</span>
                  </div>
                  <h3>{recommendation.title}</h3>
                  <p>{recommendation.body}</p>
                </Card>
              )
            })}
          </div>
          <p className="recommendation-source">
            The grounding suggestion follows the WHO guide, <a href="https://www.who.int/publications/b/53604" target="_blank" rel="noreferrer">Doing What Matters in Times of Stress</a>.
          </p>
        </section>
      </div>
    </>
  )
}

