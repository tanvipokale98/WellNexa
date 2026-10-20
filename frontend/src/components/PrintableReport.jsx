import { formatAssessmentDate } from '../utils/dateFormat'
import ModelPieChart from './ModelPieChart'

const greenLabels = new Set(['happy', 'happiness', 'joy', 'calm', 'content'])
const redLabels = new Set(['angry', 'anger', 'sad', 'sadness', 'fear', 'fearful', 'disgust'])
const amberLabels = new Set(['surprise', 'surprised'])

function colorForLabel(label) {
  const normalized = String(label || '').trim().toLowerCase()
  if (greenLabels.has(normalized)) return '#368565'
  if (redLabels.has(normalized)) return '#bd5b58'
  if (amberLabels.has(normalized)) return '#b98132'
  if (normalized === 'neutral') return '#727b8b'
  return '#596dab'
}

function percentage(value) {
  const score = Number(value)
  return Number.isFinite(score) ? Math.round(Math.max(0, Math.min(1, score)) * 100) : 0
}

export default function PrintableReport({ assessment, report }) {
  const score = Math.max(0, Math.min(100, Number(assessment.stressScore) || 0))
  const level = assessment.stressLevel || (score >= 65 ? 'High' : score >= 35 ? 'Moderate' : 'Low')
  const hasReflectionInput = assessment.contributions?.some((item) => item.name === 'Written reflection')
  const hasContextInput = assessment.contributions?.some((item) => item.name !== 'Written reflection')
  const scoreBasis = [
    ...(hasReflectionInput ? ['written reflection'] : []),
    ...(hasContextInput ? ['reported context'] : []),
  ]
  const signals = [
    ['face', 'Facial expression', assessment.face?.expressionDistribution],
    ['text', 'Written reflection', assessment.text?.predictions],
    ['voice', 'Vocal expression', assessment.voice?.predictions],
  ].filter(([, , predictions]) => Array.isArray(predictions) && predictions.length > 0)

  return (
    <article className="print-only-report">
      <header className="print-document-header">
        <p className="print-brand">WELLNEXA <span>ASSESSMENT REPORT</span></p>
        <h1>Wellness and model results</h1>
        <p>{formatAssessmentDate(assessment.createdAt || assessment.completedAt)}</p>
      </header>

      <section className="print-stress-section">
        <div className="print-stress-summary">
          <div>
            <p className="print-kicker">RULE-BASED WELLNESS ESTIMATE</p>
            <p className="print-stress-reading"><strong>{score}</strong><span>/ 100</span></p>
          </div>
          <strong className={`print-stress-level print-stress-level--${level.toLowerCase()}`}>
            {level} estimate
          </strong>
        </div>
        <div className="print-stress-meter">
          <svg viewBox="0 0 1000 20" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="print-stress-gradient" x1="0" x2="1">
                <stop offset="0%" stopColor="#59a779" />
                <stop offset="35%" stopColor="#9abb73" />
                <stop offset="52%" stopColor="#d5b55e" />
                <stop offset="74%" stopColor="#d58a55" />
                <stop offset="100%" stopColor="#c95e5a" />
              </linearGradient>
            </defs>
            <rect width="1000" height="20" rx="10" fill="url(#print-stress-gradient)" />
          </svg>
          <i style={{ left: `${score}%` }}><span>{score}</span></i>
        </div>
        <div className="print-stress-legend">
          <span>0-34 <b>Low</b></span>
          <span>35-64 <b>Moderate</b></span>
          <span>65-100 <b>High</b></span>
        </div>
        <p className="print-report-note">
          {scoreBasis.length
            ? `Lower estimates appear green and higher estimates red. The score uses ${scoreBasis.join(' and ')}; model predictions are reported separately.`
            : 'No written reflection or context was included, so this score uses a neutral baseline. Model predictions are reported separately.'} This is a rule-based wellness estimate, not a diagnosis.
        </p>
      </section>

      <section className="print-report-section">
        <h2>In plain language</h2>
        <p>{report?.overview || assessment.report?.summary || 'No overview was saved for this report.'}</p>
      </section>

      <section className="print-report-section print-model-section">
        <h2>Model results</h2>
        {signals.length ? signals.map(([key, name, predictions]) => {
          const sortedPredictions = [...predictions].sort((left, right) => right.score - left.score)
          const top = sortedPredictions[0]
          return (
            <div className="print-model-output" key={key}>
              <div className="print-model-heading">
                <h3>{name}</h3>
                {top && <p>Highest label: <strong style={{ color: colorForLabel(top.label) }}>{top.label}</strong> | {percentage(top.score)}% model score</p>}
              </div>
              <ModelPieChart
                predictions={sortedPredictions}
                explanation={report?.signalExplanations?.[key]}
              />
            </div>
          )
        }) : <p>No face, text, or voice model outputs were saved.</p>}
        <p className="print-report-note">Green highlights positive labels such as happy; red highlights labels such as angry or sad. Model scores are not calibrated probabilities and do not measure stress.</p>
      </section>

      <section className="print-report-section">
        <h2>How the signals compare</h2>
        <p>{report?.comparison || assessment.report?.summary || 'There are not enough model results to compare signals.'}</p>
        {report?.contextNote && <p>{report.contextNote}</p>}
      </section>

      <section className="print-report-section print-wellbeing-line">
        <h2>A wellbeing reminder</h2>
        <p>Wellbeing grows through small, steady moments of care. Take a moment to notice what helps you feel supported today.</p>
      </section>

      <footer className="print-report-footer">
        <p>{report?.limitations || assessment.report?.limitation || 'Model outputs are estimates for general reflection, not a measure or diagnosis of stress or health.'}</p>
        <span>WellNexa - General wellness reflection</span>
      </footer>
    </article>
  )
}

