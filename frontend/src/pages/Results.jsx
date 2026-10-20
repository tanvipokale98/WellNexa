
import {
  Check,
  ChevronRight,
  CircleAlert,
  Coffee,
  Download,
  ListChecks,
  MessageCircle,
  Sparkles,
  Wind,
} from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { recommendations } from '../data/mockData'
import PrintableReport from '../components/PrintableReport'
import { useWellness } from '../state/wellnessContext'
import { downloadReportPdf } from '../utils/reportPdf'
import { formatAssessmentDate } from '../utils/dateFormat'
import {
  Button,
  Card,
  Pill,
  ScoreRing,
} from '../components/ui'

const icons = [Wind, ListChecks, Coffee, MessageCircle]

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

  const hasReflectionFactor = result.contributions?.some((item) => item.name === 'Written reflection')
  const hasContextFactor = Boolean(result.context)
  const scoreBasis = [
    ...(hasReflectionFactor ? ['your written reflection'] : []),
    ...(hasContextFactor ? ['your reported context'] : []),
  ]
  const scoreBasisText = scoreBasis.length
    ? `This rule-based estimate uses ${scoreBasis.join(' and ')}. Model predictions are summarized separately.`
    : 'No written reflection or context was included, so this result uses a neutral baseline. Model predictions are summarized separately.'
  const stressTone = result.stressLevel === 'High' ? 'rose' : result.stressLevel === 'Low' ? 'green' : 'amber'
  return (
    <>
      <section className="page-hero results-hero">
        <div>
          <p className="overline">ASSESSMENT COMPLETE</p>
          <h1>Your WellNexa assessment</h1>
          <p>
            <Check size={16} /> Completed {formatAssessmentDate(result.createdAt || result.completedAt)}
          </p>
        </div>

        <Pill tone="green">Ready to review</Pill>
      </section>

      <Card className="result-score-card">
        <div className="result-score-card__ring">
          <ScoreRing score={result.stressScore} size="xl" />
        </div>

        <div className="result-score-card__content">
          <p className="eyebrow">WELLNESS ESTIMATE</p>

          <div className="result-score">
            <strong>{result.stressScore}</strong>
            <span>/ 100</span>
          </div>

          <Pill tone={stressTone}>{result.stressLevel}</Pill>

          <p>
            {scoreBasisText} It is a wellness estimate, not a medical diagnosis.
          </p>

          <span className="result-estimate">
            <Sparkles size={15} /> Rule-based estimate from the listed inputs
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
              <Pill tone="indigo">
                {result.voice.segmentsAnalyzed
                  ? `${result.voice.segmentsAnalyzed} audio windows`
                  : `${result.voice.durationSeconds}s recording`}
              </Pill>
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
            <p className="muted">{result.voice.model} | {result.voice.segmentsAnalyzed
              ? `The model analyzed ${result.voice.segmentsAnalyzed} audio window(s)${result.voice.segmentsAnalyzed > 1 ? ', averaging overlapping 4-second windows' : ''}.`
              : 'This saved result predates window averaging and was analyzed as one full recording.'}{result.voice.supportedLanguages?.length
              ? result.voice.supportedLanguages.length === 1
                ? ` This model is intended for ${result.voice.supportedLanguages[0]} speech and does not transcribe words. Accents, spontaneous speaking, and recording conditions can affect its estimates.`
                : ` This saved multilingual checkpoint was trained with ${result.voice.supportedLanguages.join(', ')} speech. Its estimates may vary by language, accent, and recording conditions.`
              : ' This older English checkpoint was evaluated on acted speech, so natural reflections and accents may differ.'} It does not measure stress or mental health.</p>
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

        <Card className="emotional-result pdf-report-target results-report-pdf">
          <div className="report-screen-content">
          <div className="card-heading">
            <div>
              <p className="eyebrow">EXPLAINABILITY REPORT</p>
              <h2>Your model results, in plain language</h2>
            </div>

            <span className="emotion-orb emotion-orb--large"><Sparkles size={20} /></span>
            <button className="button button--secondary report-download" onClick={downloadReportPdf}>
              <Download size={16} /> Download PDF
            </button>
            <Pill tone={['gemini', 'local', 'openai'].includes(result.explainabilityReport?.provider) ? 'indigo' : 'amber'}>
              {['gemini', 'local', 'openai'].includes(result.explainabilityReport?.provider) ? 'AI-generated report' : 'Score-based explanation'}
            </Pill>
          </div>

          <section className="report-overview">
            <p className="eyebrow">IN PLAIN LANGUAGE</p>
            <h3>Overview</h3>
            <p>{result.explainabilityReport?.overview || result.report?.summary || 'No model report is available for this assessment.'}</p>
            {result.explainabilityReport?.provider === 'gemini' && (
              <p className="muted">Gemini generated this overview from model labels and scores. Your reflection, face frames, and audio were not sent.</p>
            )}
          </section>

          {result.report?.signals?.length > 0 ? (
            <section className="report-section">
              <p className="eyebrow">AVAILABLE MODEL OUTPUTS</p>
              <h3>Signal by signal</h3>
              <div className="emotion-summary">
                {result.report.signals.map((signal) => (
                  <div key={signal.key}>
                    <span>{signal.name}</span>
                    <strong>{signal.label}</strong>
                    <small>{Math.round(signal.score * 100)}% model score</small>
                    <p>{result.explainabilityReport?.signalExplanations?.[signal.key] || 'The model returned this label for its input. It is shown as a model output, not a measure of stress.'}</p>
                  </div>
                ))}
              </div>
            </section>
          ) : <p className="report-empty">No face, text, or voice model output was saved.</p>}

          <section className="report-section report-comparison">
            <p className="eyebrow">INTERPRETATION</p>
            <h3>How the signals compare</h3>
            <p>{result.explainabilityReport?.comparison || result.report?.summary}</p>
            {result.explainabilityReport?.contextNote && <p className="report-context-note">{result.explainabilityReport.contextNote}</p>}
          </section>
          <p className="report-wellbeing-line">Wellbeing grows through small, steady moments of care. Take a moment to notice what helps you feel supported today.</p>
          <p className="report-limitations">{result.explainabilityReport?.limitations || result.report?.limitation}</p>
          {result.id && <div className="report-actions"><Button variant="secondary" onClick={() => navigate(`/history/${result.id}`)}>Open saved report</Button></div>}
          </div>
          <PrintableReport assessment={result} report={result.explainabilityReport} />
        </Card>

        <Card className="explanation-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">
                SCORING FACTORS
              </p>
              <h2>
                What shaped the wellness estimate?
              </h2>
            </div>
          </div>

          <p className="muted">Only the factors used for this estimate are listed below.</p>

          <div className="contribution-list">
            {result.contributions?.length ? result.contributions.map((item) => (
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
            )) : <p className="muted">No reflection or context factors were included; the score uses a neutral baseline.</p>}
          </div>

          <div className="signal-takeaways">
            {result.context ? (
              <>
                <p><Check size={15} /> Workload: {result.context.workload}/10</p>
                <p><Check size={15} /> Sleep quality: {result.context.sleepQuality}</p>
              </>
            ) : (
              <p>Context was not included in this assessment.</p>
            )}
            {(result.text?.indicators ?? []).map((indicator) => (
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
            <h2>Practical steps you can try</h2>
            <p>Optional, general ideas. Choose what feels useful to you.</p>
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
                      <Check size={15} /> Tried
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
        <p className="recommendation-source">
          The grounding suggestion follows the WHO guide, <a href="https://www.who.int/publications/b/53604" target="_blank" rel="noreferrer">Doing What Matters in Times of Stress</a>.
        </p>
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
