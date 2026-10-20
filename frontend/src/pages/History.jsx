
import {
  ArrowLeft,
  CircleAlert,
  ChevronRight,
  Download,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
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
      day: formatAssessmentDate(item.createdAt || item.completedAt, 'short'),
      score: item.stressScore,
    }))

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
            <p className="eyebrow">HOW THE SIGNALS COMPARE</p>
            <h2>Cross-model comparison</h2>
            <p>{report.comparison}</p>
            <p>{report.contextNote}</p>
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

