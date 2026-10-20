import { Cell, Pie, PieChart, Tooltip } from 'recharts'

const palette = ['#5973b8', '#49a27a', '#d29a4e', '#be6864', '#7c68a9', '#55a3a8', '#8b9270']
const positiveLabels = new Set(['happy', 'happiness', 'joy', 'calm', 'content', 'neutral'])
const difficultLabels = new Set(['angry', 'anger', 'sad', 'sadness', 'fear', 'fearful', 'disgust'])

function colorFor(label, index) {
  const normalized = String(label || '').toLowerCase()
  if (positiveLabels.has(normalized)) return '#49a27a'
  if (difficultLabels.has(normalized)) return '#be6864'
  return palette[index % palette.length]
}

export default function ModelPieChart({ predictions, explanation }) {
  const scores = (predictions || [])
    .map((item) => ({ label: String(item.label || 'Unknown'), score: Number(item.score) }))
    .filter((item) => Number.isFinite(item.score) && item.score > 0)
  const total = scores.reduce((sum, item) => sum + item.score, 0)
  const slices = scores.map((item, index) => ({
    ...item,
    share: total ? (item.score / total) * 100 : 0,
    color: colorFor(item.label, index),
  }))

  if (!slices.length) return null

  return (
    <div className="model-pie-chart">
      <div className="model-pie-chart__visual" role="img" aria-label={`Pie chart of ${slices.length} model labels`}>
        <PieChart width={280} height={190}>
          <Pie
            data={slices}
            dataKey="score"
            nameKey="label"
            cx="50%"
            cy="48%"
            outerRadius={72}
            innerRadius={36}
            paddingAngle={2}
            stroke="#fff"
            strokeWidth={2}
          >
            {slices.map((slice) => <Cell key={slice.label} fill={slice.color} />)}
          </Pie>
          <Tooltip formatter={(value, label) => [`${(Number(value) / total * 100).toFixed(1)}% of returned scores`, label]} />
        </PieChart>
      </div>
      <div className="model-pie-chart__legend">
        {slices.map((slice) => (
          <span key={slice.label}>
            <i style={{ backgroundColor: slice.color }} />
            <b>{slice.label}</b>
            <small>{slice.share.toFixed(1)}%</small>
          </span>
        ))}
      </div>
      <p className="model-pie-chart__explanation">
        {explanation || "The slices show how this model's returned scores are distributed across labels. They do not measure stress or health."}
      </p>
    </div>
  )
}
