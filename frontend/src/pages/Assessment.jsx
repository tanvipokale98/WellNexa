
import { useEffect, useRef, useState } from 'react'
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  ClipboardList,
  Mic,
  RotateCcw,
  Sparkles,
  TextCursorInput,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useWellness } from '../state/wellnessContext'
import { analyzeText, runAssessment } from '../services/assessmentService'
import FaceCaptureStep from '../components/FaceCaptureStep'
import VoiceCaptureStep from '../components/VoiceCaptureStep'
import { Button, Card, LoadingDots, StatusLine } from '../components/ui'

const steps = [
  { id: 1, label: 'Face', icon: Camera },
  { id: 2, label: 'Voice', icon: Mic },
  { id: 3, label: 'Text', icon: TextCursorInput },
  { id: 4, label: 'Context', icon: ClipboardList },
  { id: 5, label: 'Results', icon: Sparkles },
]

const initialContext = {
  userType: 'Student',
  situation: 'Normal',
  workload: 5,
  sleepQuality: 'Average',
}

export default function Assessment() {
  const navigate = useNavigate()
  const { saveAssessment, preferences, error: apiError } = useWellness()
  const [activeStep, setActiveStep] = useState(1)
  const [complete, setComplete] = useState({ face: false, voice: false, text: false, context: false })
  const [faceState, setFaceState] = useState('ready')
  const [faceAnalysis, setFaceAnalysis] = useState(null)
  const [voiceAnalysis, setVoiceAnalysis] = useState(null)
  const [textState, setTextState] = useState('ready')
  const [reflection, setReflection] = useState('')
  const [textAnalysis, setTextAnalysis] = useState(null)
  const [context, setContext] = useState(initialContext)
  const [contextSkipped, setContextSkipped] = useState(false)
  const [isRunning, setIsRunning] = useState(false)
  const [requestError, setRequestError] = useState('')
  const [processingLabel] = useState('Preparing your assessment report...')
  const textEnabledRef = useRef(preferences.text)

  useEffect(() => {
    const wasEnabled = textEnabledRef.current
    textEnabledRef.current = preferences.text

    if (!preferences.text) {
      setReflection('')
      setTextAnalysis(null)
      setTextState('skipped')
      setComplete((current) => ({ ...current, text: true }))
    } else if (!wasEnabled) {
      setTextState('ready')
      setComplete((current) => ({ ...current, text: false }))
    }
  }, [preferences.text])

  useEffect(() => {
    setComplete((current) => ({
      ...current,
      context: !preferences.context,
    }))
  }, [preferences.context])

  const moveTo = (step) => setActiveStep(step)
  const previous = () => setActiveStep((step) => Math.max(1, step - 1))
  const next = () => setActiveStep((step) => Math.min(5, step + 1))

  const startFace = async () => {
    setFaceState('analyzing')
    setFaceState('complete')
    setComplete((current) => ({ ...current, face: true }))
  }

  const retakeFace = () => {
    setFaceState('ready')
    setFaceAnalysis(null)
    setComplete((current) => ({ ...current, face: false }))
  }

  const resetVoice = () => {
    setVoiceAnalysis(null)
    setComplete((current) => ({ ...current, voice: false }))
  }

    /* =========================================================
      TEXT
    ========================================================= */

  const startText = async () => {
    if (reflection.trim().length < 12) {
      return
    }

    try {
      setRequestError('')
      setTextState('analyzing')

      const result = await analyzeText(reflection)
      setTextAnalysis(result)

      setTextState('complete')

      setComplete((current) => ({
        ...current,
        text: true,
      }))
    } catch (error) {
      console.error('Text analysis failed:', error)
      setRequestError(error.message)

      setTextState('ready')
    }
  }


  const resetText = () => {
    setTextState('ready')
    setTextAnalysis(null)

    setComplete((current) => ({
      ...current,
      text: false,
    }))
  }


  const skipText = () => {
    setTextState('skipped')
    setReflection('')
    setTextAnalysis(null)
    setComplete((current) => ({ ...current, text: true }))
  }


  /* =========================================================
     CONTEXT
  ========================================================= */

  const submitContext = (event) => {
    event.preventDefault()
    setContextSkipped(false)
    setComplete((current) => ({ ...current, context: true }))
    moveTo(5)
  }

  const skipContext = () => {
    setContextSkipped(true)
    setComplete((current) => ({ ...current, context: true }))
    moveTo(5)
  }


  /* =========================================================
     RUN FINAL ASSESSMENT
  ========================================================= */

  const run = async () => {
    setIsRunning(true)
    setRequestError('')

    try {
      const result = await runAssessment({
        reflection: preferences.text ? reflection : '',
        context: preferences.context && !contextSkipped ? context : null,
        faceAnalysis,
        textAnalysis: preferences.text ? textAnalysis : null,
        voiceAnalysis,
      })

      saveAssessment(result)

      navigate('/results')
    } catch (error) {
      console.error(
        'Assessment failed:',
        error
      )
      setRequestError(error.message)

      setIsRunning(false)
    }
  }


  /* =========================================================
     COMPLETION STATUS
  ========================================================= */

  const allComplete =
    Object.values(complete).every(Boolean)


  const status = {
    1: complete.face,
    2: complete.voice,
    3: complete.text,
    4: complete.context,
  }


  const completedSignals =
    Object.values(complete).filter(Boolean).length


  /* =========================================================
     UI
  ========================================================= */

  return (
    <>
      {/* =====================================================
          HERO
      ===================================================== */}

      <section className="page-hero assessment-hero">

        <div>
          <p className="overline">
            MULTIMODAL ASSESSMENT
          </p>

          <h1>
            Understand your state,
            <br />
            one signal at a time.
          </h1>

          <p>
            We’ll analyze multiple signals to provide
            a more contextual wellness assessment.
          </p>
        </div>

        <span className="assessment-hero__note">
          Private by design
          <br />
          <b>Local prototype</b>
        </span>

      </section>

      {(requestError || apiError) && (
        <p role="alert">{requestError || apiError}</p>
      )}


      {/* =====================================================
          STEPPER
      ===================================================== */}

      <nav
        className="stepper"
        aria-label="Assessment progress"
      >

        {steps.map(
          ({
            id,
            label,
            icon: Icon,
          }) => {

            const isComplete =
              status[id]

            const isDisabled =
              id > activeStep &&
              !(id === 5 && allComplete)

            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (
                    id <= activeStep ||
                    (id === 5 && allComplete)
                  ) {
                    moveTo(id)
                  }
                }}
                className={`
                  ${activeStep === id
                    ? 'is-active'
                    : ''
                  }
                  ${isComplete
                    ? 'is-complete'
                    : ''
                  }
                `}
                disabled={isDisabled}
              >

                <span>
                  {isComplete ? (
                    <Check size={16} />
                  ) : (
                    id
                  )}
                </span>

                <b>{label}</b>

                <Icon size={15} />

              </button>
            )
          }
        )}

      </nav>


      {/* =====================================================
          MAIN LAYOUT
      ===================================================== */}

      <div className="assessment-layout">

        <div className="assessment-stage">

          {/* =================================================
              STEP 1 — FACE
          ================================================= */}

          {activeStep === 1 && (
            preferences.face ? (
              <FaceCaptureStep
                faceAnalysis={faceAnalysis}
                onComplete={(analysis) => {
                  setFaceAnalysis(analysis)
                  setFaceState('complete')
                  setComplete((current) => ({ ...current, face: true }))
                }}
                onReset={retakeFace}
              />
            ) : (
              <FaceStep
                state={faceState}
                onStart={startFace}
                onRetake={retakeFace}
              />
            )
          )}


          {/* =================================================
              STEP 2 — VOICE
          ================================================= */}

          {activeStep === 2 && (
            <VoiceCaptureStep
              enabled={preferences.voice}
              completed={complete.voice}
              voiceAnalysis={voiceAnalysis}
              onComplete={(analysis) => {
                setVoiceAnalysis(analysis)
                setComplete((current) => ({ ...current, voice: true }))
              }}
              onReset={resetVoice}
            />
          )}


          {/* =================================================
              STEP 3 — TEXT
          ================================================= */}

          {activeStep === 3 && (
            <TextStep
              state={textState}
              enabled={preferences.text}
              textAnalysis={textAnalysis}
              reflection={reflection}
              setReflection={setReflection}
              onAnalyze={startText}
              onReset={resetText}
              onSkip={skipText}
            />
          )}

          {activeStep === 4 && (
            preferences.context ? (
              <ContextStep
                context={context}
                setContext={setContext}
                onSubmit={submitContext}
                onSkip={skipContext}
              />
            ) : (
              <ContextOffStep onContinue={() => moveTo(5)} />
            )
          )}

          {activeStep === 5 && (
            <SummaryStep
              complete={complete}
              preferences={preferences}
              textState={textState}
              contextSkipped={contextSkipped}
              isRunning={isRunning}
              processingLabel={processingLabel}
              onRun={run}
              onBack={() => moveTo(4)}
            />
          )}
        </div>

        <Card className="assessment-aside">
          <p className="eyebrow">YOUR PROGRESS</p>
          <h3>Building your picture</h3>
          <p>Each optional signal gives WellNexa more context around this moment.</p>
          <div className="aside-progress">
            <span style={{ width: `${(completedSignals / 4) * 100}%` }} />
          </div>
          <b>{completedSignals} of 4 signals available</b>
          <div className="aside-status">
            <StatusLine label="Facial expression" done={complete.face} />
            <StatusLine label="Voice characteristics" done={complete.voice} />
            <StatusLine label={!preferences.text ? 'Text analysis off' : textState === 'skipped' ? 'Text analysis skipped' : 'Written reflection'} done={complete.text} />
            <StatusLine label={!preferences.context ? 'Context off' : contextSkipped ? 'Context skipped' : 'Current context'} done={complete.context} />
          </div>
          <p className="aside-disclaimer">This is a wellness-oriented prototype, not a medical assessment.</p>
        </Card>
      </div>

      {activeStep < 5 && (
        <div className="assessment-nav">
          <button type="button" className="text-link" onClick={previous} disabled={activeStep === 1}>
            <ChevronLeft size={16} /> Previous
          </button>
          <span>Step {activeStep} of 5</span>
          <button type="button" className="text-link" onClick={next} disabled={!status[activeStep]}>
            Continue <ChevronRight size={16} />
          </button>
        </div>
      )}
    </>
  )
}

function FaceStep({ state, onStart, onRetake }) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const [cameraError, setCameraError] = useState('')

  useEffect(() => {
    let mounted = true

    const startCamera = async () => {

      try {

        if (
          !navigator.mediaDevices ||
          !navigator.mediaDevices.getUserMedia
        ) {
          throw new Error(
            'Camera access is not supported by this browser.'
          )
        }


        const stream =
          await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: 'user',
              width: {
                ideal: 1280,
              },
              height: {
                ideal: 720,
              },
            },
            audio: false,
          })


        if (!mounted) {

          stream
            .getTracks()
            .forEach((track) => track.stop())

          return
        }


        streamRef.current = stream


        if (videoRef.current) {

          videoRef.current.srcObject =
            stream

          try {
            await videoRef.current.play()
          } catch (error) {
            console.warn(
              'Video autoplay was blocked:',
              error
            )
          }

        }


        setCameraError('')

      } catch (error) {

        console.error(
          'Camera access failed:',
          error
        )

        setCameraError(
          'Camera access was blocked. Please allow camera permission and try again.'
        )

      }
    }


    void startCamera


    /* ========================================================
       CLEANUP CAMERA
    ======================================================== */

    return () => {

      mounted = false

      if (streamRef.current) {

        streamRef.current
          .getTracks()
          .forEach((track) => track.stop())

        streamRef.current = null
      }

    }

  }, [])


  const done =
    state === 'complete'


  return (

    <div className="assessment-card">

      {/* ======================================================
          HEADER
      ====================================================== */}

      <div className="assessment-card__header">

        <div>

          <p className="eyebrow">
            STEP 1 · OPTIONAL SIGNAL
          </p>

          <h2>
            Facial analysis is not enabled
          </h2>

          <p>
            This check-in uses your reflection and context only. Your camera is not accessed.
          </p>

        </div>

      </div>


      {/* ======================================================
          CAMERA
      ====================================================== */}

      <div
        className={`
          camera-preview
          ${state === 'analyzing'
            ? 'is-analyzing'
            : ''
          }
          ${done
            ? 'is-complete'
            : ''
          }
        `}
      >

        <video
          ref={videoRef}
          className="camera-video"
          autoPlay
          muted
          playsInline
        />


        {/* Camera overlay */}

        <div className="camera-overlay">

          <div className="face-guide">
            <span />
          </div>


          <div className="camera-status">

            <span className="camera-status__dot" />

            {done ? 'Skipped, not analyzed' : 'Camera is not accessed'}

          </div>

        </div>


        {/* Scanning animation */}

        {state === 'analyzing' && (
          <div className="scan-line" />
        )}

      </div>


      {/* ======================================================
          CAMERA ERROR
      ====================================================== */}

      {cameraError && (

        <div className="camera-error">

          <strong>
            Camera unavailable
          </strong>

          <span>
            {cameraError}
          </span>

        </div>

      )}


      {/* ======================================================
          ACTIONS
      ====================================================== */}

      <div className="stage-actions">

        {!done ? (

          <button
            className="button"
            type="button"
            onClick={onStart}
            disabled={
              state === 'analyzing'
            }
          >

            Skip facial analysis

          </button>

        ) : (

          <>

            <button
              className="button button-secondary"
              type="button"
              onClick={onRetake}
            >

              <RotateCcw size={16} />

              Skip facial analysis

            </button>


          </>

        )}

      </div>

    </div>

  )
}


/* ============================================================
   VOICE STEP
============================================================ */

function TextStep({
  state,
  enabled,
  textAnalysis,
  reflection,
  setReflection,
  onAnalyze,
  onReset,
  onSkip,
}) {

  const done = state === 'complete'
  const skipped = state === 'skipped'


  return (

    <Card className="assessment-card">

      <div className="assessment-card__header">

        <div>

          <p className="eyebrow">
            SIGNAL 03
          </p>

          <h2>
            How are you feeling right now?
          </h2>

          <p>
            {enabled
              ? 'Describe in English anything currently affecting your mood, workload, or stress level.'
              : 'Text analysis is off in your profile. You can enable it in Profile preferences.'}
          </p>

        </div>


        <span className="step-icon">
          <TextCursorInput size={21} />
        </span>

      </div>


      {/* Reflection */}

      <label className="textarea-wrap">

        <span className="sr-only">
          Your reflection
        </span>

        <textarea
          value={reflection}
          disabled={!enabled}
          onChange={(event) => {

            setReflection(
              event.target.value
            )

            if (done || skipped) {
              onReset()
            }

          }}
          maxLength={500}
        />

        <small>
          {reflection.length} / 500
        </small>

      </label>


      {state === 'analyzing' && (

        <LoadingDots
          label="Analyzing your response"
        />

      )}


      {done && (
        <>
          <SignalResult title="Text analysis complete" items={textAnalysis?.indicators ?? []} />
          {textAnalysis && (
            <section className="signal-model-result" aria-live="polite">
              <b>Text emotion model · {textAnalysis.model}</b>
              {textAnalysis.predictions.map((item) => (
                <div className="signal-model-row" key={item.label}>
                  <span>{item.label}</span>
                  <span className="face-expression-meter"><i style={{ width: `${item.score * 100}%` }} /></span>
                  <b>{Math.round(item.score * 100)}%</b>
                </div>
              ))}
              <small>Emotion classification only. It does not diagnose stress or mental health.</small>
            </section>
          )}
        </>
      )}

      {skipped && <p role="status">Text analysis skipped. No emotion model was run.</p>}


      {/* Actions */}

      <div className="stage-actions">

        {done ? (

          <>

            <Button
              variant="secondary"
              icon={false}
              onClick={onReset}
            >

              <RotateCcw size={16} />

              Edit response

            </Button>

            <Button variant="secondary" onClick={onSkip}>
              Skip text analysis
            </Button>


          </>

        ) : (
          <>
            {enabled && !skipped && (
              <Button
                onClick={onAnalyze}
                disabled={
                  state === 'analyzing' ||
                  reflection.trim().length < 12
                }
              >
                {state === 'analyzing' ? 'Analyzing...' : 'Analyze response'}
              </Button>
            )}
            <Button
              variant="secondary"
              onClick={onSkip}
              disabled={state === 'analyzing'}
            >
              {enabled ? 'Skip text analysis' : 'Continue without text analysis'}
            </Button>
          </>
        )}

      </div>

    </Card>

  )
}


/* ============================================================
   CONTEXT STEP
============================================================ */

function ContextStep({
  context,
  setContext,
  onSubmit,
  onSkip,
}) {

  const update = (
    key,
    value
  ) => {

    setContext((current) => ({
      ...current,
      [key]: value,
    }))

  }


  return (

    <Card className="assessment-card">

      <div className="assessment-card__header">

        <div>

          <p className="eyebrow">
            SIGNAL 04
          </p>

          <h2>
            Add a little context
          </h2>

          <p>
            Context helps shape a more relevant
            wellness estimate.
          </p>

        </div>


        <span className="step-icon">
          <ClipboardList size={21} />
        </span>

      </div>


      <form
        className="context-form"
        onSubmit={onSubmit}
      >

        {/* User type */}

        <fieldset>

          <legend>
            User type
          </legend>

          <div className="chip-group">

            {[
              'Student',
              'Employee',
              'Other',
            ].map((item) => (

              <label key={item}>

                <input
                  type="radio"
                  name="userType"
                  value={item}
                  checked={
                    context.userType === item
                  }
                  onChange={() =>
                    update(
                      'userType',
                      item
                    )
                  }
                />

                <span>
                  {item}
                </span>

              </label>

            ))}

          </div>

        </fieldset>


        {/* Situation */}

        <label className="field-label">

          Current situation

          <select
            value={context.situation}
            onChange={(event) =>
              update(
                'situation',
                event.target.value
              )
            }
          >

            {[
              'Normal',
              'Exam',
              'Deadline',
              'High Workload',
              'Personal',
              'Other',
            ].map((item) => (

              <option
                key={item}
                value={item}
              >
                {item}
              </option>

            ))}

          </select>

        </label>


        {/* Workload */}

        <div className="workload">

          <label>

            Current workload

            <b>
              {context.workload} / 10
            </b>

          </label>


          <input
            type="range"
            min="1"
            max="10"
            value={context.workload}
            onChange={(event) =>
              update(
                'workload',
                Number(event.target.value)
              )
            }
          />


          <div>
            <span>1</span>
            <span>10</span>
          </div>

        </div>


        {/* Sleep */}

        <fieldset>

          <legend>
            Sleep quality
          </legend>

          <div className="chip-group">

            {[
              'Poor',
              'Average',
              'Good',
            ].map((item) => (

              <label key={item}>

                <input
                  type="radio"
                  name="sleep"
                  value={item}
                  checked={
                    context.sleepQuality === item
                  }
                  onChange={() =>
                    update(
                      'sleepQuality',
                      item
                    )
                  }
                />

                <span>
                  {item}
                </span>

              </label>

            ))}

          </div>

        </fieldset>


        {/* Submit */}

        <div className="stage-actions">

          <Button type="submit">
            Continue to summary
          </Button>

          <Button type="button" variant="secondary" onClick={onSkip}>
            Skip context
          </Button>

        </div>

      </form>

    </Card>

  )
}


/* ============================================================
   SUMMARY STEP
============================================================ */

function ContextOffStep({ onContinue }) {
  return (
    <Card className="assessment-card">
      <div className="assessment-card__header">
        <div>
          <p className="eyebrow">SIGNAL 04</p>
          <h2>Context is turned off</h2>
          <p>Your workload and sleep answers will not be requested or used in this assessment.</p>
        </div>
        <span className="step-icon"><ClipboardList size={21} /></span>
      </div>
      <div className="stage-actions">
        <Button variant="secondary" onClick={onContinue}>Skip context and continue</Button>
      </div>
    </Card>
  )
}

function SummaryStep({
  complete,
  preferences,
  textState,
  contextSkipped,
  isRunning,
  processingLabel,
  onRun,
  onBack,
}) {

  return (

    <Card
      className="
        assessment-card
        summary-card
      "
    >

      <div className="assessment-card__header">

        <div>

          <p className="eyebrow">
            READY FOR RESULTS
          </p>

          <h2>
            Assessment summary
          </h2>

          <p>
            Only signals enabled in your profile are included. Model results
            are summarized separately from the rule-based wellness estimate.
          </p>

        </div>


        <span className="step-icon">
          <Sparkles size={21} />
        </span>

      </div>


      {/* Signal summary */}

      <div className="summary-list">

        <StatusLine
          label="Face analyzed"
          done={complete.face}
        />

        <StatusLine
          label="Voice analyzed"
          done={complete.voice}
        />

        <StatusLine
          label={!preferences.text ? 'Text analysis off' : textState === 'skipped' ? 'Text analysis skipped' : 'Text analyzed'}
          done={complete.text}
        />

        <StatusLine
          label={!preferences.context ? 'Context off' : contextSkipped ? 'Context skipped' : 'Context provided'}
          done={complete.context}
        />

      </div>


      {/* Processing */}

      {isRunning ? (

        <div className="processing">

          <div className="processing__orb">
            <Sparkles size={25} />
          </div>

          <LoadingDots
            label={processingLabel}
          />

          <span>
            Preparing your personalized overview
          </span>

        </div>

      ) : (

        <>

          <div className="summary-message">

            <CircleCheck size={20} />

            <p>
              Everything is ready. You’re always
              in control of what you share.
            </p>

          </div>


          <div className="stage-actions">

            <Button
              variant="secondary"
              onClick={onBack}
              icon={false}
            >
              Review context
            </Button>


            <Button
              onClick={onRun}
            >
              Run WellNexa assessment
            </Button>

          </div>

        </>

      )}

    </Card>

  )
}


/* ============================================================
   SIGNAL RESULT
============================================================ */

function SignalResult({
  title,
  items,
}) {

  return (

    <div className="signal-result">

      <span>
        <Check size={16} />
      </span>


      <div>

        <b>
          {title}
        </b>


        <div>

          {items.map((item) => (

            <PillText key={item}>
              {item}
            </PillText>

          ))}

        </div>

      </div>

    </div>

  )
}


/* ============================================================
   PILL TEXT
============================================================ */

function PillText({
  children,
}) {

  return (
    <em>
      {children}
    </em>
  )
}
