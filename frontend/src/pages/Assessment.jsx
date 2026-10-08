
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

import {
  defaultReflection,
  initialAssessment,
} from '../data/mockData'

import {
  analyzeContext,
  analyzeFace,
  analyzeText,
  analyzeVoice,
  runAssessment,
} from '../services/assessmentService'

import { useWellness } from '../state/WellnessContext'

import {
  Button,
  Card,
  LoadingDots,
  StatusLine,
} from '../components/ui'


/* =========================================================
   ASSESSMENT STEPS
========================================================= */

const steps = [
  {
    id: 1,
    label: 'Face',
    icon: Camera,
  },
  {
    id: 2,
    label: 'Voice',
    icon: Mic,
  },
  {
    id: 3,
    label: 'Text',
    icon: TextCursorInput,
  },
  {
    id: 4,
    label: 'Context',
    icon: ClipboardList,
  },
  {
    id: 5,
    label: 'Results',
    icon: Sparkles,
  },
]


/* =========================================================
   DEFAULT CONTEXT
========================================================= */

const initialContext = {
  userType: 'Student',
  situation: 'Exam',
  workload: 8,
  sleepQuality: 'Average',
}


/* =========================================================
   MAIN ASSESSMENT COMPONENT
========================================================= */

export default function Assessment() {
  const navigate = useNavigate()
  const { saveAssessment } = useWellness()

  const [activeStep, setActiveStep] = useState(1)

  const [complete, setComplete] = useState({
    face: false,
    voice: false,
    text: false,
    context: false,
  })

  const [faceState, setFaceState] = useState('ready')
  const [voiceState, setVoiceState] = useState('ready')

  const [seconds, setSeconds] = useState(0)

  const [textState, setTextState] = useState('ready')

  const [reflection, setReflection] =
    useState(defaultReflection)

  const [context, setContext] =
    useState(initialContext)

  const [isRunning, setIsRunning] =
    useState(false)

  const [processingLabel, setProcessingLabel] =
    useState('Combining multimodal signals...')


  /* =========================================================
     VOICE RECORDING TIMER
  ========================================================= */

  useEffect(() => {
    if (voiceState !== 'recording') {
      return undefined
    }

    setSeconds(0)

    const interval = setInterval(() => {
      setSeconds((current) => current + 1)
    }, 1000)

    const finish = setTimeout(async () => {
      setVoiceState('analyzing')

      try {
        await analyzeVoice()

        setVoiceState('complete')

        setComplete((current) => ({
          ...current,
          voice: true,
        }))
      } catch (error) {
        console.error('Voice analysis failed:', error)

        setVoiceState('ready')
      }
    }, 5000)

    return () => {
      clearInterval(interval)
      clearTimeout(finish)
    }
  }, [voiceState])


  /* =========================================================
     NAVIGATION
  ========================================================= */

  const moveTo = (step) => {
    setActiveStep(step)
  }


  const previous = () => {
    setActiveStep((step) => Math.max(1, step - 1))
  }


  const next = () => {
    setActiveStep((step) => Math.min(5, step + 1))
  }


  /* =========================================================
     FACE ANALYSIS
  ========================================================= */

  const startFace = async () => {
    if (faceState === 'analyzing') {
      return
    }

    try {
      setFaceState('analyzing')

      await analyzeFace()

      setFaceState('complete')

      setComplete((current) => ({
        ...current,
        face: true,
      }))
    } catch (error) {
      console.error('Face analysis failed:', error)

      setFaceState('ready')
    }
  }


  const retakeFace = () => {
    setFaceState('ready')

    setComplete((current) => ({
      ...current,
      face: false,
    }))
  }


  /* =========================================================
     VOICE
  ========================================================= */

  const startVoice = () => {
    if (voiceState !== 'ready') {
      return
    }

    setSeconds(0)
    setVoiceState('recording')
  }


  const recordAgain = () => {
    setVoiceState('ready')
    setSeconds(0)

    setComplete((current) => ({
      ...current,
      voice: false,
    }))
  }


  /* =========================================================
     TEXT
  ========================================================= */

  const startText = async () => {
    if (reflection.trim().length < 12) {
      return
    }

    try {
      setTextState('analyzing')

      await analyzeText(reflection)

      setTextState('complete')

      setComplete((current) => ({
        ...current,
        text: true,
      }))
    } catch (error) {
      console.error('Text analysis failed:', error)

      setTextState('ready')
    }
  }


  const resetText = () => {
    setTextState('ready')

    setComplete((current) => ({
      ...current,
      text: false,
    }))
  }


  /* =========================================================
     CONTEXT
  ========================================================= */

  const submitContext = async (event) => {
    event.preventDefault()

    try {
      await analyzeContext(context)

      setComplete((current) => ({
        ...current,
        context: true,
      }))

      moveTo(5)
    } catch (error) {
      console.error('Context analysis failed:', error)
    }
  }


  /* =========================================================
     RUN FINAL ASSESSMENT
  ========================================================= */

  const run = async () => {
    setIsRunning(true)

    setProcessingLabel(
      'Combining multimodal signals...'
    )

    setTimeout(() => {
      setProcessingLabel(
        'Analyzing your available signals...'
      )
    }, 950)

    setTimeout(() => {
      setProcessingLabel(
        'Generating explanation and recommendations...'
      )
    }, 1950)

    try {
      const result = await runAssessment({
        context,
        completedAt: 'Just now',
        shortDate: 'Today',
      })

      saveAssessment(result)

      navigate('/results')
    } catch (error) {
      console.error(
        'Assessment failed:',
        error
      )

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
            <FaceStep
              state={faceState}
              onStart={startFace}
              onRetake={retakeFace}
              onNext={() => moveTo(2)}
            />
          )}


          {/* =================================================
              STEP 2 — VOICE
          ================================================= */}

          {activeStep === 2 && (
            <VoiceStep
              state={voiceState}
              seconds={seconds}
              onStart={startVoice}
              onAgain={recordAgain}
              onNext={() => moveTo(3)}
            />
          )}


          {/* =================================================
              STEP 3 — TEXT
          ================================================= */}

          {activeStep === 3 && (
            <TextStep
              state={textState}
              reflection={reflection}
              setReflection={setReflection}
              onAnalyze={startText}
              onReset={resetText}
              onNext={() => moveTo(4)}
            />
          )}


          {/* =================================================
              STEP 4 — CONTEXT
          ================================================= */}

          {activeStep === 4 && (
            <ContextStep
              context={context}
              setContext={setContext}
              onSubmit={submitContext}
            />
          )}


          {/* =================================================
              STEP 5 — SUMMARY
          ================================================= */}

          {activeStep === 5 && (
            <SummaryStep
              complete={complete}
              isRunning={isRunning}
              processingLabel={processingLabel}
              onRun={run}
              onBack={() => moveTo(4)}
            />
          )}

        </div>


        {/* ===================================================
            ASIDE
        =================================================== */}

        <Card className="assessment-aside">

          <p className="eyebrow">
            YOUR PROGRESS
          </p>

          <h3>
            Building your picture
          </h3>

          <p>
            Each optional signal gives WellNexa
            more context around this moment.
          </p>


          <div className="aside-progress">
            <span
              style={{
                width: `${
                  (completedSignals / 4) * 100
                }%`,
              }}
            />
          </div>


          <b>
            {completedSignals} of 4 signals available
          </b>


          <div className="aside-status">

            <StatusLine
              label="Facial expression"
              done={complete.face}
            />

            <StatusLine
              label="Voice characteristics"
              done={complete.voice}
            />

            <StatusLine
              label="Written reflection"
              done={complete.text}
            />

            <StatusLine
              label="Current context"
              done={complete.context}
            />

          </div>


          <p className="aside-disclaimer">
            This is a wellness-oriented prototype,
            not a medical assessment.
          </p>

        </Card>

      </div>


      {/* =====================================================
          BOTTOM NAVIGATION
      ===================================================== */}

      {activeStep < 5 && (
        <div className="assessment-nav">

          <button
            type="button"
            className="text-link"
            onClick={previous}
            disabled={activeStep === 1}
          >
            <ChevronLeft size={16} />
            Previous
          </button>


          <span>
            Step {activeStep} of 5
          </span>


          <button
            type="button"
            className="text-link"
            onClick={next}
            disabled={!status[activeStep]}
          >
            Continue
            <ChevronRight size={16} />
          </button>

        </div>
      )}

    </>
  )
}


/* ============================================================
   FACE STEP
============================================================ */

function FaceStep({
  state,
  onStart,
  onRetake,
  onNext,
}) {

  const videoRef = useRef(null)
  const streamRef = useRef(null)

  const [cameraError, setCameraError] =
    useState('')


  /* ==========================================================
     START CAMERA
  ========================================================== */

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


    startCamera()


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
            STEP 1 · FACIAL SIGNALS
          </p>

          <h2>
            Let's read your expression
          </h2>

          <p>
            Position your face inside the frame.
            WellNexa will use visual expression
            signals for this assessment.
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

            {state === 'analyzing'
              ? 'Analyzing expression signals...'
              : done
                ? 'Expression analyzed'
                : 'Camera ready'}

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

            {state === 'analyzing'
              ? 'Analyzing...'
              : 'Analyze expression'}

          </button>

        ) : (

          <>

            <button
              className="button button-secondary"
              type="button"
              onClick={onRetake}
            >

              <RotateCcw size={16} />

              Retake

            </button>


            <button
              className="button"
              type="button"
              onClick={onNext}
            >

              Continue to voice

              <ChevronRight size={16} />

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

function VoiceStep({
  state,
  seconds,
  onStart,
  onAgain,
  onNext,
}) {

  const done =
    state === 'complete'


  return (

    <Card className="assessment-card">

      <div className="assessment-card__header">

        <div>

          <p className="eyebrow">
            SIGNAL 02
          </p>

          <h2>
            Voice analysis
          </h2>

          <p>
            Record a short 5–10 second sample.
            Your microphone isn’t required for
            this demo.
          </p>

        </div>


        <span className="step-icon">
          <Mic size={21} />
        </span>

      </div>


      {/* Voice panel */}

      <div
        className={`voice-panel ${state}`}
      >

        <div className="mic-disc">
          <Mic size={27} />
        </div>


        {state === 'recording' ? (

          <>

            <div className="waveform">

              {Array.from({
                length: 20,
              }).map((_, index) => (

                <i
                  key={index}
                  style={{
                    '--delay':
                      `${index * 0.07}s`,
                  }}
                />

              ))}

            </div>


            <strong>
              Recording... 00:
              {String(seconds).padStart(2, '0')}
            </strong>

          </>

        ) : (

          <>

            <strong>

              {state === 'analyzing'
                ? 'Analyzing voice characteristics...'
                : done
                  ? 'Voice sample analyzed'
                  : 'Ready when you are'}

            </strong>


            <span>

              {done
                ? 'Three vocal indicators were found'
                : 'Keep it natural — a single sentence is enough.'}

            </span>

          </>

        )}

      </div>


      {state === 'analyzing' && (

        <LoadingDots
          label="Analyzing voice characteristics"
        />

      )}


      {done && (

        <SignalResult
          title="Voice analysis complete"
          items={
            initialAssessment
              .voice
              .indicators
          }
        />

      )}


      {/* Actions */}

      <div className="stage-actions">

        {done ? (

          <>

            <Button
              variant="secondary"
              icon={false}
              onClick={onAgain}
            >

              <RotateCcw size={16} />

              Record again

            </Button>


            <Button
              onClick={onNext}
            >
              Continue to text
            </Button>

          </>

        ) : (

          <Button
            onClick={onStart}
            disabled={
              state !== 'ready'
            }
          >

            {state === 'recording'
              ? 'Recording...'
              : state === 'analyzing'
                ? 'Analyzing...'
                : 'Start recording'}

          </Button>

        )}

      </div>

    </Card>

  )
}


/* ============================================================
   TEXT STEP
============================================================ */

function TextStep({
  state,
  reflection,
  setReflection,
  onAnalyze,
  onReset,
  onNext,
}) {

  const done =
    state === 'complete'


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
            Describe anything that is currently
            affecting your mood, workload, or
            stress level.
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
          onChange={(event) => {

            setReflection(
              event.target.value
            )

            if (done) {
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

        <SignalResult
          title="Text analysis complete"
          items={
            initialAssessment
              .text
              .indicators
          }
        />

      )}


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


            <Button
              onClick={onNext}
            >
              Continue to context
            </Button>

          </>

        ) : (

          <Button
            onClick={onAnalyze}
            disabled={
              state === 'analyzing' ||
              reflection.trim().length < 12
            }
          >

            {state === 'analyzing'
              ? 'Analyzing...'
              : 'Analyze response'}

          </Button>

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

        </div>

      </form>

    </Card>

  )
}


/* ============================================================
   SUMMARY STEP
============================================================ */

function SummaryStep({
  complete,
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
            Your available signals will now be
            combined into a wellness-oriented
            estimate.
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
          label="Text analyzed"
          done={complete.text}
        />

        <StatusLine
          label="Context provided"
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
