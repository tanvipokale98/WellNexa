
import {
  ArrowLeft,
  CircleAlert,
  ChevronRight,
  Download,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card, Pill } from '../components/ui'
import CombinedPeriodPrintableReport from '../components/CombinedPeriodPrintableReport'
import PrintableReport from '../components/PrintableReport'
import { getAssessmentReport } from '../services/assessmentService'
import { downloadReportPdf } from '../utils/reportPdf'
import { formatAssessmentDate } from '../utils/dateFormat'
import { useWellness } from '../state/wellnessContext'

export default function History() {
  const { history, loading, error } = useWellness()
  const navigate = useNavigate()
  const { assessmentId } = useParams()
  const selectedAssessment = history.find((item) => item.id === assessmentId)
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const datedHistory = useMemo(() => history
    .map((item) => ({ item, dateKey: getAssessmentDateKey(item) }))
    .filter(({ dateKey, item }) => dateKey && Number.isFinite(Number(item.stressScore)))
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey)), [history])
  const availableDates = datedHistory.map(({ dateKey }) => dateKey)
  const earliestDate = availableDates[0] || ''
  const latestDate = availableDates.at(-1) || ''

  const rangeStart = dateFrom || earliestDate
  const rangeEnd = dateTo || latestDate
  const hasValidRange = Boolean(rangeStart && rangeEnd && rangeStart <= rangeEnd)
  const periodRecords = useMemo(() => hasValidRange
    ? datedHistory.filter(({ dateKey }) => dateKey >= rangeStart && dateKey <= rangeEnd).map(({ item }) => item)
    : [], [datedHistory, hasValidRange, rangeStart, rangeEnd])
  const periodAverage = periodRecords.length
    ? Math.round(periodRecords.reduce((sum, item) => sum + getStressScore(item), 0) / periodRecords.length)
    : null
  const periodHighest = periodRecords.length ? Math.max(...periodRecords.map(getStressScore)) : null
  const periodLowest = periodRecords.length ? Math.min(...periodRecords.map(getStressScore)) : null
  const periodMedian = periodRecords.length ? getMedian(periodRecords.map(getStressScore)) : null

  const periodTrend = useMemo(() => {
    const daily = new Map()
    periodRecords.forEach((item) => {
      const dateKey = getAssessmentDateKey(item)
      if (!dateKey) return
      const day = daily.get(dateKey) || { total: 0, count: 0 }
      day.total += getStressScore(item)
      day.count += 1
      daily.set(dateKey, day)
    })
    return [...daily.entries()].map(([dateKey, day]) => ({
      dateKey,
      day: formatPeriodDate(dateKey),
      score: Math.round(day.total / day.count),
      assessments: day.count,
    }))
  }, [periodRecords])
  const modelSummary = useMemo(() => getModelSummary(periodRecords), [periodRecords])

  if (assessmentId) {
    if (loading && !selectedAssessment) return <p role="status">Loading saved report...</p>
    if (!selectedAssessment) {
      return (
        <section className="page-hero">
          <div>
            <p className="overline">REPORT NOT FOUND</p>
            <h1>This saved report is unavailable</h1>
            <p>It may have been removed or does not belong to this account.</p>
          </div>
          <button className="soft-button" onClick={() => navigate('/history')}><ArrowLeft size={16} /> Back to history</button>
        </section>
      )
    }
    return <SavedReport assessment={selectedAssessment} onBack={() => navigate('/history')} />
  }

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

      <div className="pdf-report-target combined-period-pdf">
        <div className="report-screen-content">
      <Card className="history-period-report">
        <div className="card-heading history-period-heading">
          <div>
            <p className="eyebrow">COMBINED PERIOD REPORT</p>
            <h2>Average report for a date range</h2>
            <p>Choose a start and end date to recalculate the overview from your saved assessments.</p>
          </div>
          {periodRecords.length > 0 && <button
            className="button button--secondary report-download"
            onClick={() => downloadReportPdf(`WellNexa Combined Report ${rangeStart} to ${rangeEnd}`)}
          ><Download size={16} /> Download full report</button>}
        </div>

        <div className="history-date-range">
          <label>
            <span>From</span>
            <input type="date" value={rangeStart} min={earliestDate || undefined} max={latestDate || undefined} onChange={(event) => setDateFrom(event.target.value)} disabled={!history.length} />
          </label>
          <label>
            <span>To</span>
            <input type="date" value={rangeEnd} min={rangeStart || earliestDate || undefined} max={latestDate || undefined} onChange={(event) => setDateTo(event.target.value)} disabled={!history.length} />
          </label>
        </div>

        {!hasValidRange && history.length > 0 && <p className="history-range-message" role="status">Choose a valid date range. The start date must be on or before the end date.</p>}
        {hasValidRange && !periodRecords.length && <p className="history-range-message" role="status">No saved assessments fall within this date range.</p>}

        {periodRecords.length > 0 && <>
          <div className="history-period-scorecards">
            <div className="history-period-scorecard history-period-scorecard--primary">
              <span>Average wellness estimate</span>
              <strong>{periodAverage}<small>/100</small></strong>
              <p>Mean of {periodRecords.length} saved assessment{periodRecords.length === 1 ? '' : 's'}</p>
            </div>
            <div className="history-period-scorecard">
              <span>Score range</span>
              <strong>{periodLowest}-{periodHighest}</strong>
              <p>Lowest to highest estimate</p>
            </div>
            <div className="history-period-scorecard">
              <span>Assessments</span>
              <strong>{periodRecords.length}</strong>
              <p>{formatPeriodDate(rangeStart)} - {formatPeriodDate(rangeEnd)}</p>
            </div>
            <div className="history-period-scorecard">
              <span>Model results</span>
              <strong>{modelSummary.reduce((sum, model) => sum + model.count, 0)}</strong>
              <p>Saved face, text, and voice outputs</p>
            </div>
          </div>

          <p className="history-period-interpretation">
            Across this period, the average wellness estimate was <b>{periodAverage}/100</b>. Scores ranged from {periodLowest} to {periodHighest}. {periodRecords.length === 1 ? 'One assessment is included, so this is a single result rather than a trend.' : `${periodTrend.length} calendar day${periodTrend.length === 1 ? '' : 's'} contain saved assessments; the chart shows each day’s average.`}
          </p>

          <div className="history-period-charts">
            <section className="history-period-chart">
              <div>
                <p className="eyebrow">WELLNESS ESTIMATE</p>
                <h3>Daily average over time</h3>
              </div>
              {periodTrend.length > 1 ? (
                <div className="history-period-chart__canvas">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={periodTrend} margin={{ top: 12, right: 8, left: -22, bottom: 0 }}>
                      <defs>
                        <linearGradient id="period-report-fill" x1="0" x2="0" y1="0" y2="1">
                          <stop offset="0%" stopColor="#5266D8" stopOpacity=".22" />
                          <stop offset="100%" stopColor="#5266D8" stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="#EDF0F6" strokeDasharray="3 5" vertical={false} />
                      <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#8B93A7', fontSize: 11 }} />
                      <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fill: '#8B93A7', fontSize: 10 }} />
                      <Tooltip formatter={(value) => [`${value}/100`, 'Daily average']} contentStyle={{ borderRadius: 12, border: '1px solid #E4E8F2' }} />
                      <Area type="monotone" dataKey="score" stroke="#5266D8" strokeWidth={3} fill="url(#period-report-fill)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : <p className="history-range-message">A trend needs assessments on at least two different dates.</p>}
            </section>

            <section className="history-period-chart">
              <div>
                <p className="eyebrow">CLASSIFIER OUTPUTS</p>
                <h3>Average top-label score</h3>
              </div>
              {modelSummary.some((model) => model.count) ? <>
                <div className="history-period-chart__canvas">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={modelSummary.filter((model) => model.count)} margin={{ top: 12, right: 8, left: -22, bottom: 0 }}>
                      <CartesianGrid stroke="#EDF0F6" strokeDasharray="3 5" vertical={false} />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#69758C', fontSize: 11 }} />
                      <YAxis domain={[0, 100]} tickFormatter={(value) => `${value}%`} axisLine={false} tickLine={false} tick={{ fill: '#8B93A7', fontSize: 10 }} />
                      <Tooltip formatter={(value) => [`${value}%`, 'Mean top-label classifier score']} contentStyle={{ borderRadius: 12, border: '1px solid #E4E8F2' }} />
                      <Bar dataKey="averageTopScore" radius={[7, 7, 0, 0]}>
                        {modelSummary.filter((model) => model.count).map((model) => <Cell key={model.key} fill={model.color} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="history-model-summary">
                  {modelSummary.map((model) => <p key={model.key}>
                    <span><i style={{ backgroundColor: model.color }} />{model.name}</span>
                    <b>{model.count ? `${model.commonLabel} - ${model.count}/${periodRecords.length} reports` : 'No outputs'}</b>
                  </p>)}
                </div>
              </> : <p className="history-range-message">No face, text, or voice model outputs were saved for this period.</p>}
              <p className="history-chart-note">Classifier scores are each model's uncalibrated score for its top label. They are not stress scores, calibrated probabilities, or measures of wellbeing.</p>
            </section>
          </div>
        </>}
      </Card>
        </div>
        {periodRecords.length > 0 && <CombinedPeriodPrintableReport
          dateFrom={rangeStart}
          dateTo={rangeEnd}
          assessments={periodRecords}
          average={periodAverage}
          median={periodMedian}
          highest={periodHighest}
          lowest={periodLowest}
          dailyTrend={periodTrend}
          models={modelSummary}
        />}
      </div>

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
              onClick={() => navigate(`/history/${item.id}`)}
            >
              <span>
                <b>{formatAssessmentDate(item.createdAt || item.completedAt, 'short')}</b>
                <small>{formatAssessmentDate(item.createdAt || item.completedAt)}</small>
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

function getAssessmentDateKey(assessment) {
  const value = assessment.createdAt || assessment.completedAt || assessment.shortDate
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatPeriodDate(dateKey) {
  const date = new Date(`${dateKey}T12:00:00`)
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
}

function getStressScore(assessment) {
  const score = Number(assessment.stressScore)
  return Number.isFinite(score) ? Math.min(100, Math.max(0, score)) : 0
}

function getMedian(scores) {
  const ordered = [...scores].sort((a, b) => a - b)
  const middle = Math.floor(ordered.length / 2)
  return Math.round(ordered.length % 2
    ? ordered[middle]
    : (ordered[middle - 1] + ordered[middle]) / 2)
}

function getModelSummary(assessments) {
  const definitions = [
    { key: 'face', name: 'Face', color: '#8171d4', getPredictions: (item) => item.face?.expressionDistribution },
    { key: 'text', name: 'Text', color: '#4d9b82', getPredictions: (item) => item.text?.predictions },
    { key: 'voice', name: 'Voice', color: '#e09a49', getPredictions: (item) => item.voice?.predictions },
  ]

  return definitions.map((definition) => {
    const topScores = []
    const labelCounts = new Map()
    assessments.forEach((assessment) => {
      const predictions = definition.getPredictions(assessment)
      if (!Array.isArray(predictions) || predictions.length === 0) return
      const valid = predictions.map((prediction) => ({
        label: String(prediction.label || 'Unlabeled'),
        score: Number(prediction.score) > 1 ? Number(prediction.score) / 100 : Number(prediction.score),
      })).filter((prediction) => Number.isFinite(prediction.score))
      if (!valid.length) return
      const top = valid.reduce((best, prediction) => prediction.score > best.score ? prediction : best)
      topScores.push(Math.min(1, Math.max(0, top.score)))
      labelCounts.set(top.label, (labelCounts.get(top.label) || 0) + 1)
    })

    const commonLabel = [...labelCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 'No outputs'
    return {
      ...definition,
      count: topScores.length,
      commonLabel,
      labelCount: labelCounts.get(commonLabel) || 0,
      averageTopScore: topScores.length
        ? Math.round(topScores.reduce((sum, score) => sum + score, 0) / topScores.length * 100)
        : 0,
    }
  })
}

function SavedReport({ assessment, onBack }) {
  const [savedAssessment, setSavedAssessment] = useState(assessment)
  const [reportLoading, setReportLoading] = useState(!assessment.explainabilityReport)
  const [reportError, setReportError] = useState('')

  useEffect(() => {
    if (assessment.explainabilityReport) {
      setSavedAssessment(assessment)
      setReportLoading(false)
      return undefined
    }
    let active = true
    getAssessmentReport(assessment.id)
      .then((saved) => { if (active) setSavedAssessment(saved) })
      .catch((error) => { if (active) setReportError(error.message) })
      .finally(() => { if (active) setReportLoading(false) })
    return () => { active = false }
  }, [assessment])

  const report = savedAssessment.explainabilityReport
  const signalMetadata = [
    ['face', 'Facial expression', savedAssessment.face?.expressionDistribution],
    ['text', 'Written reflection', savedAssessment.text?.predictions],
    ['voice', 'Vocal expression', savedAssessment.voice?.predictions],
  ].filter(([, , predictions]) => Array.isArray(predictions) && predictions.length > 0)

  return (
    <>
      <div className="report-toolbar">
        <button className="report-back-button" onClick={onBack}><ArrowLeft size={17} /> All reports</button>
        {report && !reportLoading && (
          <button className="button button--secondary report-download" onClick={downloadReportPdf}>
            <Download size={16} /> Download PDF
          </button>
        )}
      </div>

      {reportLoading && <p role="status">Preparing this saved report...</p>}
      {reportError && <p role="alert">Could not load this report: {reportError}</p>}

      {!report && !reportLoading && (
        <section className="page-hero">
          <div>
            <p className="overline">SAVED ASSESSMENT</p>
            <h1>Your assessment report</h1>
            <p>{formatAssessmentDate(savedAssessment.createdAt || savedAssessment.completedAt)}</p>
          </div>
        </section>
      )}

      {!report && !reportLoading && !reportError && (
        <Card className="wellness-note">
          <CircleAlert size={20} />
          <p>This older assessment has no saved detailed report. Its model results below are still available for review.</p>
        </Card>
      )}

      {report && (
        <div className="pdf-report-target saved-report-pdf">
          <div className="report-screen-content">
          <section className="page-hero saved-report-hero">
            <div>
              <p className="overline">SAVED EXPLAINABILITY REPORT</p>
              <h1>Your assessment report</h1>
              <p>{formatAssessmentDate(savedAssessment.createdAt || savedAssessment.completedAt)}</p>
            </div>
            <Pill tone={['gemini', 'local', 'openai'].includes(report?.provider) ? 'indigo' : 'amber'}>
              {['gemini', 'local', 'openai'].includes(report?.provider) ? 'AI-generated report' : 'Score-based explanation'}
            </Pill>
          </section>
          <div className="saved-report-layout">
          <Card>
            <p className="eyebrow">IN PLAIN LANGUAGE</p>
            <h2>Overview</h2>
            <p>{report.overview}</p>
            {report.provider === 'gemini' && (
              <p className="muted">Gemini generated this overview from model labels and scores. Your reflection, face frames, and audio were not sent.</p>
            )}
          </Card>

          <Card>
            <p className="eyebrow">MODEL BY MODEL</p>
            <h2>What each signal can tell you</h2>
            <div className="saved-report-signals">
              {signalMetadata.length ? signalMetadata.map(([key, name, predictions]) => {
                const top = predictions.reduce((best, item) => item.score > best.score ? item : best)
                return (
                  <section className="saved-report-signal" key={key}>
                    <div className="card-heading">
                      <div>
                        <h3>{name}</h3>
                        <p>Top label: <b>{top.label}</b> - {Math.round(top.score * 100)}% model score</p>
                      </div>
                    </div>
                    <p>{report.signalExplanations?.[key] || 'This model returned an estimate for the input it analyzed.'}</p>
                    {key === 'voice' && savedAssessment.voice && (
                      <>
                        <p>
                          {savedAssessment.voice.segmentsAnalyzed
                            ? `Analyzed ${savedAssessment.voice.segmentsAnalyzed} window(s) from ${savedAssessment.voice.durationSeconds}s of audio. Longer recordings use overlapping four-second windows whose class scores are averaged.`
                            : `This saved result predates window averaging and was analyzed as one full ${savedAssessment.voice.durationSeconds}s recording.`}
                        </p>
                        <p>{savedAssessment.voice.supportedLanguages?.length === 1
                          ? `This model is intended for ${savedAssessment.voice.supportedLanguages[0]} speech and does not transcribe words. Accents, spontaneous speech, and recording conditions can affect its estimates.`
                          : savedAssessment.voice.supportedLanguages?.length > 1
                            ? `This saved multilingual checkpoint was trained with ${savedAssessment.voice.supportedLanguages.join(', ')} speech. Its estimates may vary by language, accent, and recording conditions.`
                          : 'This older English checkpoint was evaluated on acted speech; spontaneous speech and accents may differ.'} Its classes do not measure stress or mental health.</p>
                      </>
                    )}
                    <div className="saved-report-predictions">
                      {predictions.map((prediction) => (
                        <span key={prediction.label}>{prediction.label}: {Math.round(prediction.score * 100)}%</span>
                      ))}
                    </div>
                  </section>
                )
              }) : <p>No model outputs were saved for this assessment.</p>}
            </div>
          </Card>

          <Card>
            <p className="eyebrow">A WELLBEING REMINDER</p>
            <h2>Make room for small moments of care</h2>
            <p className="report-wellbeing-line">Wellbeing grows through small, steady moments of care. Take a moment to notice what helps you feel supported today.</p>
          </Card>

          <Card className="wellness-note">
            <CircleAlert size={20} />
            <p>{report.limitations}</p>
          </Card>

          {report.generationNote && <p className="muted">{report.generationNote}</p>}
          </div>
          </div>
          <PrintableReport assessment={savedAssessment} report={report} />
        </div>
      )}
    </>
  )
}

