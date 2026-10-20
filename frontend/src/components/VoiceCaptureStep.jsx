import { useEffect, useRef, useState } from 'react'
import { CircleStop, Mic, RotateCcw } from 'lucide-react'
import { analyzeVoiceRecording } from '../services/assessmentService'
import { Button, Card, LoadingDots } from './ui'

const MAX_RECORDING_SECONDS = 15

export default function VoiceCaptureStep({ enabled, completed, voiceAnalysis, onComplete, onReset }) {
  const recorderRef = useRef(null)
  const mountedRef = useRef(true)
  const streamRef = useRef(null)
  const chunksRef = useRef([])
  const clockRef = useRef(null)
  const stopRef = useRef(null)
  const startedAtRef = useRef(0)
  const [state, setState] = useState('ready')
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState('')
  const skipped = completed && !voiceAnalysis
  const done = completed

  const releaseMicrophone = () => {
    if (clockRef.current) clearInterval(clockRef.current)
    if (stopRef.current) clearTimeout(stopRef.current)
    clockRef.current = null
    stopRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      releaseMicrophone()
      if (recorderRef.current?.state === 'recording') {
        recorderRef.current.onstop = null
        recorderRef.current.stop()
      }
    }
  }, [])

  const stopRecording = () => {
    if (stopRef.current) clearTimeout(stopRef.current)
    stopRef.current = null
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
  }

  const startRecording = async () => {
    setError('')
    setSeconds(0)
    chunksRef.current = []

    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        throw new Error('Audio recording is not supported by this browser.')
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      streamRef.current = stream
      const mimeType = [
        'audio/webm;codecs=opus',
        'audio/ogg;codecs=opus',
        'audio/mp4',
      ].find((type) => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      recorderRef.current = recorder
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data)
      }
      recorder.onstop = async () => {
        releaseMicrophone()
        const recording = new Blob(chunksRef.current, {
          type: recorder.mimeType || mimeType || 'audio/webm',
        })
        if (!recording.size) {
          setError('No audio was captured. Check microphone access and try again.')
          setState('ready')
          return
        }

        setState('analyzing')
        try {
          const result = await analyzeVoiceRecording(recording)
          onComplete(result)
          setState('complete')
        } catch (analysisError) {
          setError(analysisError.message || 'Voice analysis failed. Try again.')
          setState('ready')
        }
      }
      recorder.start()
      startedAtRef.current = Date.now()
      setState('recording')
      clockRef.current = setInterval(() => {
        setSeconds(Math.min(MAX_RECORDING_SECONDS, Math.floor((Date.now() - startedAtRef.current) / 1000)))
      }, 250)
      stopRef.current = setTimeout(stopRecording, MAX_RECORDING_SECONDS * 1000)
    } catch (recordingError) {
      releaseMicrophone()
      setError(recordingError.message || 'Could not access the microphone.')
      setState('ready')
    }
  }

  const skip = () => onComplete(null)

  const reset = () => {
    releaseMicrophone()
    onReset()
    setSeconds(0)
    setError('')
    setState('ready')
  }

  return (
    <Card className="assessment-card">
      <div className="assessment-card__header">
        <div>
          <p className="eyebrow">SIGNAL 02 · OPTIONAL VOICE SIGNAL</p>
          <h2>Voice emotion estimate</h2>
          <p>
            {enabled
              ? 'Record up to 15 seconds of English speech. Audio is analyzed locally and is not saved.'
              : 'Voice analysis is off in your profile. You can enable it in Profile preferences.'}
          </p>
        </div>
        <span className="step-icon"><Mic size={21} /></span>
      </div>

      <div className={`voice-panel ${state}`}>
        <div className="mic-disc"><Mic size={27} /></div>
        {state === 'recording' ? (
          <>
            <div className="waveform" aria-hidden="true">
              {Array.from({ length: 20 }, (_, index) => (
                <i key={index} style={{ '--delay': `${index * 0.07}s` }} />
              ))}
            </div>
            <strong>Recording · 00:{String(seconds).padStart(2, '0')} / 00:15</strong>
          </>
        ) : (
          <>
            <strong>
              {state === 'analyzing'
                ? 'Analyzing voice characteristics'
                : voiceAnalysis
                  ? `Voice signal: ${voiceAnalysis.emotion}`
                  : skipped
                    ? 'Skipped, not analyzed'
                    : enabled
                      ? 'Ready when you are'
                      : 'Voice analysis is off'}
            </strong>
            {voiceAnalysis && (
              <span>Top class model score {Math.round(voiceAnalysis.confidence * 100)}%</span>
            )}
          </>
        )}
      </div>

      {error && <p role="alert">{error}</p>}
      {state === 'analyzing' && <LoadingDots label="Analyzing voice characteristics" />}

      {voiceAnalysis && (
        <section className="signal-model-result" aria-live="polite">
          <b>Voice emotion model · {voiceAnalysis.model}</b>
          {voiceAnalysis.predictions.map((item) => (
            <div className="signal-model-row" key={item.label}>
              <span>{item.label}</span>
              <span className="face-expression-meter"><i style={{ width: `${item.score * 100}%` }} /></span>
              <b>{Math.round(item.score * 100)}%</b>
            </div>
          ))}
          <small>
            The model analyzed {voiceAnalysis.segmentsAnalyzed || 1} audio window(s){voiceAnalysis.segmentsAnalyzed > 1 ? ', with overlapping 4-second windows averaged together' : ''}.
            {voiceAnalysis.supportedLanguages?.length
              ? ` This English checkpoint estimates angry, calm, disgust, fearful, happy, sad, or surprised expression from vocal cues. Accent, spontaneous speech, and recording conditions can affect results.`
              : ' Speech emotion estimates can vary with language, accent, recording conditions, and natural speaking style.'}
            {' '}It cannot determine mood, stress, or mental health.
          </small>
        </section>
      )}

      <div className="stage-actions">
        {state === 'recording' ? (
          <Button onClick={stopRecording} disabled={seconds < 2}>
            <CircleStop size={16} /> Stop recording
          </Button>
        ) : state === 'analyzing' ? (
          <Button disabled>Analyzing recording...</Button>
        ) : done ? (
          <Button variant="secondary" icon={false} onClick={reset}>
            <RotateCcw size={16} /> Analyze again
          </Button>
        ) : (
          <>
            {enabled && <Button onClick={() => void startRecording()}><Mic size={16} /> Record voice</Button>}
            <Button variant="secondary" onClick={skip}>Skip voice analysis</Button>
          </>
        )}
      </div>
    </Card>
  )
}
