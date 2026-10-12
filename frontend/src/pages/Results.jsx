
import {
  Check,
  ChevronRight,
  CircleAlert,
  Coffee,
  Lightbulb,
  ListChecks,
  Sparkles,
  Wind,
} from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { recommendations } from '../data/mockData'
import { useWellness } from '../state/wellnessContext'
import {
  Button,
  Card,
  Pill,
  ScoreRing,
} from '../components/ui'

const icons = [Wind, ListChecks, Coffee, Lightbulb]

export default function Results() {
  const { latestAssessment: result, loading, error } = useWellness()
  const [completed, setCompleted] = useState([])
  const navigate = useNavigate()

  const startNew = () =>
    navigate('/assessment', { state: { fresh: true } })

  if (loading) {
    return <p role="status">Loading your saved assessment...</p>
  }

  if (!result) {
    return (
      <section className="page-hero results-hero">
        <div>
          <p className="overline">NO SAVED ASSESSMENT</p>
          <h1>Start with a check-in</h1>
          <p>{error || 'Your saved result will appear here after your first assessment.'}</p>
        </div>
        <Button onClick={startNew}>Start assessment</Button>
      </section>
    )
  }

  return (
    <>
      <section className="page-hero results-hero">
        <div>
          <p className="overline">ASSESSMENT COMPLETE</p>
          <h1>Your WellNexa assessment</h1>
          <p>
            <Check size={16} /> Completed {result.completedAt}
          </p>
        </div>

        <Pill tone="green">Ready to review</Pill>
      </section>

      <Card className="result-score-card">
        <div className="result-score-card__ring">
          <ScoreRing score={result.stressScore} size="xl" />
        </div>

        <div className="result-score-card__content">
          <p className="eyebrow">STRESS SCORE</p>

          <div className="result-score">
            <strong>{result.stressScore}</strong>
            <span>/ 100</span>
          </div>

          <Pill tone="rose">{result.stressLevel}</Pill>

          <p>
            This result reflects the signals available during this
            assessment. It is intended for wellness support and is not a
            medical diagnosis.
          </p>

          <span className="result-estimate">
            <Sparkles size={15} /> Heuristic wellness estimate from reflection and context
          </span>
        </div>
      </Card>

      <div className="results-grid">
        {result.face?.expressionDistribution?.length > 0 && (
          <Card className="face-result-card">
            <div className="card-heading">
              <div>
                <p className="eyebrow">OPTIONAL FACE SIGNAL</p>
                <h2>Visible expression estimate</h2>
              </div>
              <Pill tone="indigo">{result.face.framesAnalyzed} frames</Pill>
            </div>

            <div className="emotion-bars">
              {result.face.expressionDistribution.map((item) => (
                <div className="meter-row" key={item.label}>
                  <span>{item.label}</span>
                  <div><i style={{ width: `${item.score * 100}%` }} /></div>
                  <b>{Math.round(item.score * 100)}%</b>
                </div>
              ))}
            </div>
            <p className="muted">
              FER2013 expression classification only. It does not measure stress, mood, or mental health.
            </p>
          </Card>
        )}

        {result.voice?.predictions?.length > 0 && (
          <Card className="signal-result-card">
            <div className="card-heading">
              <div>
                <p className="eyebrow">OPTIONAL VOICE SIGNAL</p>
                <h2>Vocal emotion estimate</h2>
              </div>
              <Pill tone="indigo">{result.voice.durationSeconds}s</Pill>
            </div>
            <div className="emotion-bars">
              {result.voice.predictions.map((item) => (
                <div className="meter-row" key={item.label}>
                  <span>{item.label}</span>
                  <div><i style={{ width: `${item.score * 100}%` }} /></div>
                  <b>{Math.round(item.score * 100)}%</b>
                </div>
              ))}
            </div>
            <p className="muted">{result.voice.model} · Vocal expression only; not a measure of stress or mental health.</p>
          </Card>
        )}

        {result.text?.predictions?.length > 0 && (
          <Card className="signal-result-card">
            <div className="card-heading">
              <div>
                <p className="eyebrow">OPTIONAL TEXT SIGNAL</p>
                <h2>Reflection emotion estimate</h2>
              </div>
              <Pill tone="indigo">{result.text.emotion}</Pill>
            </div>
            <div className="emotion-bars">
              {result.text.predictions.map((item) => (
                <div className="meter-row" key={item.label}>
                  <span>{item.label}</span>
                  <div><i style={{ width: `${item.score * 100}%` }} /></div>
                  <b>{Math.round(item.score * 100)}%</b>
                </div>
              ))}
            </div>
            <p className="muted">{result.text.model} · Emotion classification only; not a diagnosis.</p>
          </Card>
        )}

        <Card className="emotional-result">
          <div className="card-heading">
            <div>
              <p className="eyebrow">EMOTIONAL STATE</p>
              <h2>How your signals aligned</h2>
            </div>

            <span className="emotion-orb emotion-orb--large">
              ◒
            </span>
          </div>

          <div className="emotion-summary">
            <div>
              <span>Primary</span>
              <strong>{result.primaryEmotion}</strong>
            </div>

            <div>
              <span>Secondary</span>
              <strong>{result.secondaryEmotion}</strong>
            </div>
          </div>

          <div className="emotion-bars">
            {result.emotions.map((item) => (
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

        <Card className="explanation-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">
                SCORING FACTORS
              </p>
              <h2>
                Why did WellNexa reach this assessment?
              </h2>
            </div>
          </div>

          <p className="muted">
            Key contributing signals from the information you shared.
          </p>

          <div className="contribution-list">
            {result.contributions.map((item) => (
              <div
                className="contribution"
                key={item.name}
              >
                <div>
                  <b>{item.name}</b>
                  <span>{item.level}</span>
                </div>

                <div className="contribution__track">
                  <i
                    style={{
                      width: `${item.amount}%`,
                    }}
                  ></i>
                </div>
              </div>
            ))}
          </div>

          <div className="signal-takeaways">
            <p><Check size={15} /> Workload: {result.context.workload}/10</p>
            <p><Check size={15} /> Sleep quality: {result.context.sleepQuality}</p>
            {result.text.indicators.map((indicator) => (
              <p key={indicator}><Check size={15} /> {indicator}</p>
            ))}
          </div>
        </Card>
      </div>

      <section className="result-recommendations">
        <div className="section-title">
          <div>
            <p className="overline">
              NEXT, TAKE ONE SMALL STEP
            </p>
            <h2>Wellness suggestions</h2>
            <p>
              Based on your current assessment and context
            </p>
          </div>
        </div>

        <div className="result-recommendation-grid">
          {recommendations.map((rec, index) => {
            const Icon = icons[index]
            const done = completed.includes(rec.id)

            return (
              <Card className="result-rec" key={rec.id}>
                <span
                  className={`rec-icon rec-icon--${rec.accent}`}
                >
                  <Icon size={20} />
                </span>

                <div>
                  <h3>{rec.title}</h3>
                  <p>{rec.body}</p>
                </div>

                <button
                  className={
                    done ? 'done-button' : 'soft-button'
                  }
                  onClick={() =>
                    setCompleted((items) =>
                      done
                        ? items.filter(
                            (item) => item !== rec.id,
                          )
                        : [...items, rec.id],
                    )
                  }
                >
                  {done ? (
                    <>
                      <Check size={15} /> Completed
                    </>
                  ) : (
                    <>
                      {rec.action}
                      <ChevronRight size={15} />
                    </>
                  )}
                </button>
              </Card>
            )
          })}
        </div>
      </section>

      <Card className="wellness-note">
        <CircleAlert size={20} />

        <p>
          WellNexa provides wellness-oriented insights and is not a
          medical diagnostic system. If you feel unsafe or need urgent
          support, contact a qualified professional or local emergency
          service.
        </p>
      </Card>

      <div className="result-actions">
        <Button
          variant="secondary"
          onClick={() => navigate('/')}
        >
          Back to dashboard
        </Button>

        <Button onClick={startNew}>
          New assessment
        </Button>
      </div>
    </>
  )
}
