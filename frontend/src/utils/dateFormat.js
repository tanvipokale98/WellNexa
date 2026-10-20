const dateTimeOptions = {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
}

export function formatAssessmentDate(value, style = 'dateTime') {
  if (!value) return 'Date unavailable'

  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)

  const options = style === 'short'
    ? { month: 'short', day: 'numeric' }
    : dateTimeOptions
  return new Intl.DateTimeFormat(undefined, options).format(date)
}
