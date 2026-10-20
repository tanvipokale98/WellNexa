
import { ArrowRight, Check, LoaderCircle } from 'lucide-react'

export function Button({
  children,
  variant = 'primary',
  icon = true,
  className = '',
  ...props
}) {
  return (
    <button
      className={`button button--${variant} ${className}`}
      {...props}
    >
      {children}
      {icon && variant !== 'ghost' && (
        <ArrowRight size={16} strokeWidth={2.4} />
      )}
    </button>
  )
}

export function Card({
  children,
  className = '',
  ...props
}) {
  return (
    <section className={`card ${className}`} {...props}>
      {children}
    </section>
  )
}

export function Pill({
  children,
  tone = 'neutral',
}) {
  return (
    <span className={`pill pill--${tone}`}>
      {children}
    </span>
  )
}

export function ScoreRing({
  score,
  size = 'large',
}) {
  const scoreColor = score >= 65 ? '#d85a68' : score >= 35 ? '#d29136' : '#459c7e'

  return (
    <div
      className={`score-ring score-ring--${size}`}
      style={{ '--score': `${score * 3.6}deg`, '--score-color': scoreColor }}
      aria-label={`Wellness estimate ${score} out of 100`}
    >
      <div className="score-ring__inner">
        <strong>{score}</strong>
        <span>/ 100</span>
      </div>
    </div>
  )
}

export function StatusLine({
  label,
  done = true,
}) {
  return (
    <div className="status-line">
      <span
        className={
          done
            ? 'status-line__check'
            : 'status-line__number'
        }
      >
        {done ? <Check size={14} /> : '•'}
      </span>
      <span>{label}</span>
    </div>
  )
}

export function LoadingDots({
  label = 'Analyzing',
}) {
  return (
    <div className="loading-dots" role="status">
      <LoaderCircle className="spin" size={18} />
      <span>{label}</span>
      <i></i>
      <i></i>
      <i></i>
    </div>
  )
}
