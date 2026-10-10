import { useEffect, useRef, useState } from 'react'
import { Camera, CircleStop, RotateCcw, SkipForward } from 'lucide-react'
import { analyzeFaceFrame } from '../services/assessmentService'
import { Button, Card } from './ui'
import './faceCapture.css'

const MAX_RECORDING_SECONDS = 30
const FRAME_INTERVAL_MS = 2000
const MAX_FRAMES = MAX_RECORDING_SECONDS / (FRAME_INTERVAL_MS / 1000)

function makeFrame(video) {
  const canvas = document.createElement('canvas')
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height)

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Could not capture a video frame.'))
    }, 'image/jpeg', 0.82)
  })
}

export default function FaceCaptureStep({ faceAnalysis, onComplete, onReset }) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const frameJobsRef = useRef([])
  const frameCountRef = useRef(0)
  const startedAtRef = useRef(0)
  const recordingRef = useRef(false)
  const stoppingRef = useRef(false)
  const frameTimerRef = useRef(null)
  const clockTimerRef = useRef(null)
  const stopTimerRef = useRef(null)
  const [recording, setRecording] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [skipped, setSkipped] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState('')

  const releaseCamera = () => {
    if (frameTimerRef.current) clearInterval(frameTimerRef.current)
    if (clockTimerRef.current) clearInterval(clockTimerRef.current)
    if (stopTimerRef.current) clearTimeout(stopTimerRef.current)
    frameTimerRef.current = null
    clockTimerRef.current = null
    stopTimerRef.current = null
    recordingRef.current = false

    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
  }

  const captureFrame = async () => {
    if (!recordingRef.current || frameCountRef.current >= MAX_FRAMES) return
    const video = videoRef.current
    if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return

    frameCountRef.current += 1
    const job = (async () => {
      try {
        const frame = await makeFrame(video)
        return await analyzeFaceFrame(frame)
      } catch (captureError) {
        return { error: captureError.message || 'Frame analysis failed.' }
      }
    })()
    frameJobsRef.current.push(job)
  }

  const stopRecording = async () => {
    if (!recordingRef.current || stoppingRef.current) return
    stoppingRef.current = true
    recordingRef.current = false
    setRecording(false)
    setProcessing(true)
    setSeconds(Math.min(
      MAX_RECORDING_SECONDS,
      Math.floor((Date.now() - startedAtRef.current) / 1000),
    ))
    releaseCamera()

    const outcomes = await Promise.all(frameJobsRef.current)
    const successful = outcomes.filter((outcome) => Array.isArray(outcome.predictions))

    if (!successful.length) {
      const failure = outcomes.find((outcome) => outcome.error)
      setError(failure?.error || 'No usable face frames were analyzed. Try again with your face clearly visible.')
      setProcessing(false)
      stoppingRef.current = false
      return
    }

    const totals = new Map()
    for (const result of successful) {
      for (const item of result.predictions) {
        totals.set(item.label, (totals.get(item.label) || 0) + item.score)
      }
    }
    const expressionDistribution = [...totals]
      .map(([label, score]) => ({ label, score: score / successful.length }))
      .sort((left, right) => right.score - left.score)
    const distributionTotal = expressionDistribution.reduce((sum, item) => sum + item.score, 0) || 1
    const normalizedDistribution = expressionDistribution.map((item) => ({
      ...item,
      score: item.score / distributionTotal,
    }))
    const summary = {
      model: successful[0].model,
      framesAnalyzed: successful.length,
      expressionDistribution: normalizedDistribution,
      mostCommonExpression: normalizedDistribution[0].label,
    }

    setProcessing(false)
    stoppingRef.current = false
    onComplete(summary)
  }

  useEffect(() => () => {
    if (frameTimerRef.current) clearInterval(frameTimerRef.current)
    if (clockTimerRef.current) clearInterval(clockTimerRef.current)
    if (stopTimerRef.current) clearTimeout(stopTimerRef.current)
    streamRef.current?.getTracks().forEach((track) => track.stop())
  }, [])

  const startRecording = async () => {
    if (recordingRef.current || processing) return
    setError('')
    frameCountRef.current = 0
    frameJobsRef.current = []
    stoppingRef.current = false

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('This browser does not support camera access.')
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
      })
      streamRef.current = stream
      const video = videoRef.current
      if (!video) throw new Error('The camera preview is unavailable.')
      video.srcObject = stream
      await video.play()

      startedAtRef.current = Date.now()
      recordingRef.current = true
      setSeconds(0)
      setRecording(true)
      frameTimerRef.current = setInterval(() => void captureFrame(), FRAME_INTERVAL_MS)
      clockTimerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000)
        setSeconds(Math.min(elapsed, MAX_RECORDING_SECONDS))
      }, 250)
      stopTimerRef.current = setTimeout(
        () => void stopRecording(),
        MAX_RECORDING_SECONDS * 1000,
      )
      void captureFrame()
    } catch (captureError) {
      releaseCamera()
      setError(captureError.message || 'Could not start the camera.')
    }
  }

  const skipAnalysis = () => {
    setError('')
    setSkipped(true)
    onComplete(null)
  }

  const retry = () => {
    onReset()
    setSkipped(false)
    setSeconds(0)
    setError('')
    frameJobsRef.current = []
  }

  return (
    <Card className="assessment-card face-capture-card">
      <div className="assessment-card__header">
        <div>
          <p className="eyebrow">STEP 1 · OPTIONAL FACE SIGNAL</p>
          <h2>Facial expression estimate</h2>
          <p>Camera starts only when you choose Start. Up to 15 frames are analyzed locally; the video and frames are not saved.</p>
        </div>
        <span className="step-icon"><Camera size={21} /></span>
      </div>

      <div className={`camera-preview ${recording ? 'is-analyzing' : ''} ${faceAnalysis || skipped ? 'is-complete' : ''}`}>
        <video ref={videoRef} className="camera-video" autoPlay muted playsInline />
        {!recording && !faceAnalysis && (
          <div className="camera-overlay face-camera-placeholder">
            <Camera size={31} />
            <span>Camera is off</span>
          </div>
        )}
        {recording && (
          <div className="camera-recording-status" role="status">
            <span className="camera-status__dot" />
            Recording · {String(seconds).padStart(2, '0')} / 30 sec
          </div>
        )}
      </div>

      {error && <p className="face-capture-error" role="alert">{error}</p>}
      {processing && <p className="muted" role="status">Analyzing captured frames with the FER2013 expression model...</p>}

      {faceAnalysis && (
        <section className="face-analysis-result" aria-live="polite">
          <div>
            <span>Most common expression estimate</span>
            <strong>{faceAnalysis.mostCommonExpression}</strong>
          </div>
          <span>{faceAnalysis.framesAnalyzed} frames analyzed</span>
          <div className="face-expression-list">
            {faceAnalysis.expressionDistribution.map((item) => (
              <div className="face-expression-row" key={item.label}>
                <span>{item.label}</span>
                <span className="face-expression-meter"><i style={{ width: `${item.score * 100}%` }} /></span>
                <b>{Math.round(item.score * 100)}%</b>
              </div>
            ))}
          </div>
          <small>Expression classification only. It cannot determine mood, stress, or mental health.</small>
        </section>
      )}

      <div className="stage-actions">
        {recording ? (
            <Button icon={false} onClick={() => void stopRecording()}>
            <CircleStop size={17} /> Stop recording
          </Button>
        ) : processing ? (
          <Button disabled>Analyzing frames...</Button>
        ) : faceAnalysis ? (
          <>
            <Button icon={false} variant="secondary" onClick={retry}>
              <RotateCcw size={16} /> Analyze again
            </Button>
            <Button onClick={() => onComplete(faceAnalysis)}>Continue to voice</Button>
          </>
        ) : skipped ? (
          <>
            <Button variant="secondary" onClick={() => setSkipped(false)}>
              <Camera size={17} /> Run face analysis
            </Button>
            <Button onClick={() => onComplete(null)}>Continue to voice</Button>
          </>
        ) : (
          <>
            <Button onClick={() => void startRecording()}>
              <Camera size={17} /> Start recording
            </Button>
            <Button variant="secondary" onClick={skipAnalysis}>
              <SkipForward size={16} /> Skip face analysis
            </Button>
          </>
        )}
      </div>
    </Card>
  )
}
