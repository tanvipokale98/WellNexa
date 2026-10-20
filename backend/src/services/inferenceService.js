const inferenceServiceUrl = process.env.FACE_MODEL_URL || 'http://127.0.0.1:8000'

export const faceLabels = new Set(['angry', 'disgust', 'fear', 'happy', 'neutral', 'sad', 'surprise'])

export async function forwardModelRequest(path, options, timeoutMs = 300_000) {
  const response = await fetch(`${inferenceServiceUrl}${path}`, {
    ...options,
    signal: AbortSignal.timeout(timeoutMs),
  })
  const payload = await response.json().catch(() => ({}))
  return { ok: response.ok, status: response.status, payload }
}

export function isValidPredictions(predictions, maximum) {
  return Array.isArray(predictions) && predictions.length > 0 && predictions.length <= maximum &&
    predictions.every((item) => typeof item.label === 'string' && item.label.length <= 50 &&
      Number.isFinite(item.score) && item.score >= 0 && item.score <= 1)
}