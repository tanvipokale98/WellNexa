
import {
  Camera,
  ChevronRight,
  LockKeyhole,
  Mail,
  Mic,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
} from 'lucide-react'
import { Card, Pill } from '../components/ui'
import { useWellness } from '../state/wellnessContext'

const preferences = [
  {
    id: 'face',
    label: 'Facial analysis',
    description: 'Opt-in expression analysis',
    icon: Camera,
  },
  {
    id: 'voice',
    label: 'Voice analysis',
    description: 'Optional local speech-emotion estimate',
    icon: Mic,
  },
  {
    id: 'text',
    label: 'Text analysis',
    description: 'Optional local emotion analysis of your reflection',
    icon: SlidersHorizontal,
  },
  {
    id: 'context',
    label: 'Context analysis',
    description: 'Use your current situation',
    icon: UserRound,
  },
]

export default function Profile() {
  const { profile, preferences: settings, setPreferences, error } = useWellness()

  const toggle = (id) =>
    setPreferences((current) => ({
      ...current,
      [id]: !current[id],
    }))

  return (
    <>
      <section className="page-hero">
        <div>
          <p className="overline">YOUR SPACE</p>
          <h1>Profile & preferences</h1>
          <p>
            Set the signals you’d like WellNexa to include in future
            assessments.
          </p>
        </div>
      </section>

      {error && <p role="alert">{error}</p>}

      <div className="profile-grid">
        <Card className="profile-card">
          <div className="profile-card__top">
            <span className="profile-avatar">T</span>

            <div>
              <h2>{profile?.displayName ?? 'Loading profile...'}</h2>
              <Pill tone="indigo">{profile?.userType ?? 'Profile'}</Pill>
            </div>
          </div>

          <div className="profile-detail">
            <Mail size={17} />

            <div>
              <span>Email</span>
              <b>{profile?.email ?? ''}</b>
            </div>
          </div>

          <div className="profile-note">
            <ShieldCheck size={18} />
            <p>
              Your profile, preferences, and assessments are stored in the WellNexa database.
            </p>
          </div>
        </Card>

        <div className="profile-main">
          <Card>
            <div className="card-heading">
              <div>
                <p className="eyebrow">ASSESSMENT PREFERENCES</p>
                <h2>Choose your signals</h2>
                <p className="muted">You can change these anytime.</p>
              </div>
            </div>

            <div className="preference-list">
              {preferences.map(
                ({ id, label, description, icon: Icon }) => (
                  <label className="preference" key={id}>
                    <span className="preference__icon">
                      <Icon size={18} />
                    </span>

                    <span>
                      <b>{label}</b>
                      <small>{description}</small>
                    </span>

                    <input
                      type="checkbox"
                      checked={settings[id]}
                      onChange={() => toggle(id)}
                      aria-label={`${label} enabled`}
                    />

                    <i className="toggle"></i>
                  </label>
                ),
              )}
            </div>
          </Card>

          <Card className="privacy-card">
            <div className="privacy-icon">
              <LockKeyhole size={21} />
            </div>

            <div>
              <p className="eyebrow">PRIVACY</p>
              <h2>Designed with your privacy in mind</h2>
              <p>
                Camera and microphone access begin only when you start those checks. Captured frames and audio are analyzed by the local Python service and discarded. Your reflection and model summaries are saved with the assessment.
              </p>

              <button className="text-link">
                Privacy details <ChevronRight size={16} />
              </button>
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}

