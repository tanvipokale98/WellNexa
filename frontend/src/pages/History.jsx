
import {
  ChevronRight,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card, Pill } from '../components/ui'
import { useWellness } from '../state/wellnessContext'

export default function History() {
  const { history, loading, error } = useWellness()

  const average = history.length ? Math.round(
    history.reduce((sum, item) => sum + item.stressScore, 0) /
      history.length,
  ) : 0
  const highest = history.length
    ? Math.max(...history.map((item) => item.stressScore))
    : 0

  const chartData = history
    .slice(0, 7)
    .reverse()
    .map((item) => ({
      day: item.shortDate,
      score: item.stressScore,
    }))

  return (
    <>
      <section className="page-hero">
        <div>
          <p className="overline">YOUR WELLNESS RECORD</p>
          <h1>Assessment history</h1>
          <p>
            Track how your wellness estimates have changed over time.
          </p>
        </div>
      </section>

      {error && <p role="alert">{error}</p>}

      <div className="summary-cards">
        <Card>
          <span>Average stress</span>
          <strong>{history.length ? average : '-'}</strong>
          <p>
            <TrendingUp size={15} /> Saved-record average
          </p>
        </Card>

        <Card>
          <span>Highest</span>
          <strong>
            {history.length ? highest : '-'}
          </strong>
          <p>
            <TrendingDown size={15} /> Highest saved score
          </p>
        </Card>

        <Card>
          <span>Assessments</span>
            <strong>{history.length}</strong>
          <p>In your wellness record</p>
        </Card>
      </div>

      {history.length > 0 && <Card className="history-chart">
        <div className="card-heading">
          <div>
            <p className="eyebrow">WELLNESS TREND</p>
            <h2>Stress over time</h2>
          </div>

          <Pill tone="indigo">Last 7</Pill>
        </div>

        <div className="history-chart__canvas">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{
                top: 18,
                right: 10,
                left: -24,
                bottom: 0,
              }}
            >
              <defs>
                <linearGradient
                  id="history-fill"
                  x1="0"
                  x2="0"
                  y1="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="#5266D8"
                    stopOpacity=".22"
                  />
                  <stop
                    offset="100%"
                    stopColor="#5266D8"
                    stopOpacity="0"
                  />
                </linearGradient>
              </defs>

              <CartesianGrid
                stroke="#EDF0F6"
                strokeDasharray="3 5"
                vertical={false}
              />

              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tick={{
                  fill: '#8B93A7',
                  fontSize: 12,
                }}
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
                contentStyle={{
                  borderRadius: 12,
                  border: '1px solid #E4E8F2',
                }}
              />

              <Area
                type="monotone"
                dataKey="score"
                stroke="#5266D8"
                strokeWidth={3}
                fill="url(#history-fill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>}

      <Card className="history-list">
        <div className="card-heading">
          <div>
            <p className="eyebrow">ALL ASSESSMENTS</p>
            <h2>Recent activity</h2>
          </div>
        </div>

        <div className="history-table">
          <div className="history-row history-row--head">
            <span>Date</span>
            <span>Stress</span>
            <span>Level</span>
            <span>Emotion</span>
            <span></span>
          </div>

          {!history.length && (
            <p className="muted" role="status">
              {loading ? 'Loading your assessments...' : 'No assessments saved yet.'}
            </p>
          )}

          {history.map((item) => (
            <button
              className="history-row"
              key={item.id}
              onClick={() =>
                window.scrollTo({
                  top: 0,
                  behavior: 'smooth',
                })
              }
            >
              <span>
                <b>{item.shortDate || item.completedAt}</b>
                <small>{item.completedAt}</small>
              </span>

              <span className="score-cell">
                {item.stressScore}
              </span>

              <span>
                <Pill
                  tone={
                    item.stressLevel === 'High'
                      ? 'rose'
                      : 'amber'
                  }
                >
                  {item.stressLevel}
                </Pill>
              </span>

              <span>{item.primaryEmotion}</span>

              <ChevronRight size={18} />
            </button>
          ))}
        </div>
      </Card>
    </>
  )
}

