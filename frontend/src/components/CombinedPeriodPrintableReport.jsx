import { formatAssessmentDate } from '../utils/dateFormat'

const modelDetails = {
  face: 'Estimates visible facial-expression classes from captured frames.',
  text: 'Estimates emotion classes from the written reflection and may miss context or nuance.',
  voice: 'Estimates vocal-expression classes from audio; accent, speaking style, and recording conditions can affect results.',
}

export default function CombinedPeriodPrintableReport({
  dateFrom,
  dateTo,
  assessments,
  average,
  median,
  highest,
  lowest,
  dailyTrend,
  models,
}) {
  const change = dailyTrend.length > 1
    ? dailyTrend[dailyTrend.length - 1].score - dailyTrend[0].score
    : null
  const generatedAt = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date())

  return (
    <article className="print-only-report combined-print-report">
      <header className="print-document-header">
        <p className="print-brand">WELLNEXA <span>COMBINED PERIOD REPORT</span></p>
        <h1>Wellness summary</h1>
        <p>{formatAssessmentDate(new Date(`${dateFrom}T12:00:00`))} - {formatAssessmentDate(new Date(`${dateTo}T12:00:00`))}</p>
        <p>Generated {generatedAt} | {assessments.length} saved assessment{assessments.length === 1 ? '' : 's'} included</p>
      </header>

      <section className="print-report-section">
        <h2>Period at a glance</h2>
        <div className="combined-print-scorecards">
          <div><span>Average estimate</span><strong>{average}<small>/100</small></strong></div>
          <div><span>Median estimate</span><strong>{median}<small>/100</small></strong></div>
          <div><span>Observed range</span><strong>{lowest} - {highest}</strong></div>
          <div><span>Model results</span><strong>{models.reduce((sum, model) => sum + model.count, 0)}</strong></div>
        </div>
        <p className="combined-print-summary">
          Across {assessments.length} saved assessment{assessments.length === 1 ? '' : 's'}, the mean rule-based wellness estimate was <b>{average} out of 100</b>, and the median was {median}. The lowest saved estimate was {lowest} and the highest was {highest}. Each assessment contributes once to the overall mean.
        </p>
      </section>

      <section className="print-report-section">
        <h2>How the calculations work</h2>
        <p>The main estimate is rule-based. When both input sources are available, the written-reflection estimate contributes 65% and self-reported workload and sleep context contributes 35%. If only one source is available, that source is used on its own; when neither is available, the estimate uses a neutral baseline of 50.</p>
        <p>The period average and median are calculated from the saved assessment scores, with one equal contribution per assessment. The daily trend groups assessments by local calendar date and averages the scores for each day.</p>
        <p>Model summaries are calculated separately from the main estimate. For each model, the report records its most frequent highest-ranked label and averages that label's model score across assessments where the model returned results.</p>
      </section>

      <section className="print-report-section">
        <h2>Daily estimate trend</h2>
        {dailyTrend.length > 1
          ? <DailyTrendChart data={dailyTrend} />
          : <p>Only one date has saved assessments in this selected period, so a time trend cannot be calculated.</p>}
        {dailyTrend.length > 1 && (
          <p>
            The daily mean {change === 0 ? 'was unchanged' : change > 0 ? `increased by ${change} point${change === 1 ? '' : 's'}` : `decreased by ${Math.abs(change)} point${change === -1 ? '' : 's'}`} from the first date with data ({dailyTrend[0].score}) to the last ({dailyTrend[dailyTrend.length - 1].score}). Each plotted point is the mean of that day's assessments; days may have different numbers of check-ins.
          </p>
        )}
        <div className="combined-print-table-wrap">
          <table className="combined-print-table">
            <thead><tr><th>Date</th><th>Assessments</th><th>Daily average</th></tr></thead>
            <tbody>{dailyTrend.map((day) => <tr key={day.dateKey}>
              <td>{formatAssessmentDate(new Date(`${day.dateKey}T12:00:00`))}</td>
              <td>{day.assessments}</td>
              <td>{day.score}/100</td>
            </tr>)}</tbody>
          </table>
        </div>
      </section>

      <section className="print-report-section">
        <h2>Face, text, and voice model results</h2>
        {models.some((model) => model.count)
          ? <>
            <ModelScoreChart models={models} />
            <div className="combined-print-table-wrap">
              <table className="combined-print-table">
                <thead><tr><th>Model</th><th>Most frequent top label</th><th>Mean top-label score</th><th>Reports with output</th></tr></thead>
                <tbody>{models.map((model) => <tr key={model.key}>
                  <td>{model.name}</td>
                  <td>{model.count ? model.commonLabel : 'No output'}</td>
                  <td>{model.count ? `${model.averageTopScore}%` : 'N/A'}</td>
                  <td>{model.count}/{assessments.length}</td>
                </tr>)}</tbody>
              </table>
            </div>
            <div className="combined-print-model-notes">
              {models.map((model) => <div key={model.key}>
                <h3>{model.name} model</h3>
                <p>{modelDetails[model.key]} {model.count
                  ? `The most frequent top label was ${model.commonLabel}, appearing in ${model.labelCount} of ${model.count} reports with this model output.`
                  : 'No output from this model was saved in the selected period.'}</p>
              </div>)}
            </div>
          </>
          : <p>No face, text, or voice model outputs were saved for the selected assessments.</p>}
        <p className="print-report-note">Model scores are uncalibrated classifier scores. They are not probabilities, stress scores, or measures of a person's feelings or health. Different models analyze different inputs and their labels should not be treated as directly comparable.</p>
      </section>

      <section className="print-report-section">
        <h2>Included assessment scores</h2>
        <div className="combined-print-table-wrap">
          <table className="combined-print-table">
            <thead><tr><th>Completed</th><th>Wellness estimate</th><th>Saved band</th></tr></thead>
            <tbody>{assessments.map((assessment) => <tr key={assessment.id}>
              <td>{formatAssessmentDate(assessment.createdAt || assessment.completedAt)}</td>
              <td>{Math.round(Number(assessment.stressScore))}/100</td>
              <td>{assessment.stressLevel || 'Not recorded'}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </section>

      <section className="print-report-section">
        <h2>Conclusion and interpretation</h2>
        <p>
          For this date range, the combined average was {average}/100, with a median of {median}/100 and saved estimates spanning {lowest} to {highest}. The mean is {Math.abs(average - median)} points {average === median ? 'from' : average > median ? 'above' : 'below'} the median. The mean uses every reading, while the median is the middle value after sorting.
        </p>
        {dailyTrend.length > 1 && <p>
          Across dates with data, the daily mean {change === 0 ? 'was unchanged' : change > 0 ? `rose by ${change} point${change === 1 ? '' : 's'}` : `fell by ${Math.abs(change)} point${change === -1 ? '' : 's'}`} between the first and last recorded dates. This describes the saved estimates only; it does not establish why they changed, and it may not represent dates without an assessment.
        </p>}
        <p>
          The overall 0-100 estimate is produced by WellNexa's rule-based scoring from the written-reflection indicators and self-reported context available to each assessment. Face, text-classifier, and voice-classifier outputs are reported separately; they do not get averaged into this overall score. In this period, {models.reduce((sum, model) => sum + model.count, 0)} model outputs were saved across the three optional models.
        </p>
        <p>
          Treat these summaries as a record of the information entered and the model outputs saved during the selected dates. They cannot explain causes, establish a person's emotional state, or provide a diagnosis. The averages are most useful alongside your own context and the individual reports.
        </p>
      </section>

      <footer className="print-report-footer">
        <p>This report summarizes saved WellNexa wellness estimates and optional classifier results. It is for general reflection and is not medical advice or a diagnosis.</p>
        <span>WellNexa - Combined date-range summary</span>
      </footer>
    </article>
  )
}

function DailyTrendChart({ data }) {
  const width = 760
  const height = 240
  const padding = { top: 18, right: 24, bottom: 42, left: 45 }
  const chartWidth = width - padding.left - padding.right
  const chartHeight = height - padding.top - padding.bottom
  const points = data.map((day, index) => ({
    x: padding.left + (data.length === 1 ? chartWidth / 2 : index * chartWidth / (data.length - 1)),
    y: padding.top + chartHeight - day.score / 100 * chartHeight,
    ...day,
  }))
  const labelStep = Math.max(1, Math.ceil(points.length / 8))

  return <svg className="combined-print-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Daily average wellness estimate trend">
    {[0, 25, 50, 75, 100].map((value) => {
      const y = padding.top + chartHeight - value / 100 * chartHeight
      return <g key={value}>
        <line x1={padding.left} x2={width - padding.right} y1={y} y2={y} stroke="#e4e9f0" strokeDasharray="4 5" />
        <text x={padding.left - 9} y={y + 4} textAnchor="end">{value}</text>
      </g>
    })}
    <polyline points={points.map((point) => `${point.x},${point.y}`).join(' ')} fill="none" stroke="#596bd2" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
    {points.map((point, index) => <g key={point.dateKey}>
      <circle cx={point.x} cy={point.y} r="4.5" fill="#596bd2" stroke="#fff" strokeWidth="2" />
      {(index === 0 || index === points.length - 1 || index % labelStep === 0) && <text x={point.x} y={height - 15} textAnchor="middle">{point.day}</text>}
    </g>)}
  </svg>
}

function ModelScoreChart({ models }) {
  const shownModels = models.filter((model) => model.count)
  const width = 760
  const height = 230
  const baseline = 184
  const top = 22
  const chartHeight = baseline - top
  const slot = width / shownModels.length
  const barWidth = Math.min(96, slot * .42)

  return <svg className="combined-print-chart combined-print-chart--models" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Average top-label classifier score by model">
    {[0, 25, 50, 75, 100].map((value) => {
      const y = baseline - value / 100 * chartHeight
      return <g key={value}>
        <line x1="44" x2={width - 18} y1={y} y2={y} stroke="#e4e9f0" strokeDasharray="4 5" />
        <text x="35" y={y + 4} textAnchor="end">{value}</text>
      </g>
    })}
    {shownModels.map((model, index) => {
      const x = slot * index + (slot - barWidth) / 2
      const barHeight = model.averageTopScore / 100 * chartHeight
      return <g key={model.key}>
        <rect x={x} y={baseline - barHeight} width={barWidth} height={barHeight} rx="7" fill={model.color} />
        <text x={x + barWidth / 2} y={baseline - barHeight - 8} textAnchor="middle">{model.averageTopScore}%</text>
        <text x={x + barWidth / 2} y={baseline + 22} textAnchor="middle">{model.name}</text>
      </g>
    })}
  </svg>
}
