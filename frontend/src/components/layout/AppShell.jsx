
import { useState } from 'react'
import {
  Bell,
  BrainCircuit,
  ClipboardPlus,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  UserRound,
  X,
} from 'lucide-react'
import {
  NavLink,
  Outlet,
  useNavigate,
  useLocation,
} from 'react-router-dom'
import { useWellness } from '../../state/wellnessContext'

const links = [
  {
    to: '/',
    label: 'Dashboard',
    icon: LayoutDashboard,
    end: true,
  },
  {
    to: '/assessment',
    label: 'Assessment',
    icon: ClipboardPlus,
  },
  {
    to: '/history',
    label: 'History',
    icon: History,
  },
  {
    to: '/profile',
    label: 'Profile',
    icon: UserRound,
  },
]

const pageNames = {
  '/': 'Dashboard',
  '/assessment': 'Assessment',
  '/results': 'Assessment results',
  '/history': 'Assessment history',
  '/profile': 'Your profile',
}

export default function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { profile, logout } = useWellness()
  const displayName = profile?.displayName ?? 'Loading profile'

  const signOut = async () => {
    try {
      await logout()
      navigate('/login', { replace: true })
    } catch (error) {
      console.error('Logout failed:', error)
    }
  }

  return (
    <div className="app-shell">
      <aside
        className={`sidebar ${
          drawerOpen ? 'sidebar--open' : ''
        }`}
        aria-label="Main navigation"
      >
        <div className="brand">
          <div className="brand__mark">
            <BrainCircuit size={22} />
          </div>

          <div>
            <strong>WellNexa</strong>
            <span>AI Wellness Intelligence</span>
          </div>

          <button
            className="sidebar__close"
            aria-label="Close menu"
            onClick={() => setDrawerOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <nav className="main-nav">
          {links.map(
            ({
              to,
              label,
              icon: Icon,
              end,
            }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={() => setDrawerOpen(false)}
                className={({ isActive }) =>
                  `main-nav__link ${
                    isActive ? 'is-active' : ''
                  }`
                }
              >
                <Icon size={19} />
                <span>{label}</span>
              </NavLink>
            ),
          )}
        </nav>

        <div className="sidebar__bottom">
          <div className="profile-mini">
            <span className="avatar avatar--small">
              T
            </span>

            <div>
              <strong>{displayName}</strong>
              <span>{profile?.userType ?? ''}</span>
            </div>

            <Settings size={17} />
          </div>

          <p>
            Wellness insights, not medical advice.
          </p>
        </div>
      </aside>

      {drawerOpen && (
        <button
          className="mobile-overlay"
          aria-label="Close navigation menu"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      <main className="main-area">
        <header className="topbar">
          <button
            className="menu-button"
            aria-label="Open menu"
            onClick={() => setDrawerOpen(true)}
          >
            <Menu size={21} />
          </button>

          <div>
            <p className="eyebrow">
              {pageNames[location.pathname] || 'WellNexa'}
            </p>
            <strong>Welcome, {displayName}</strong>
          </div>

          <div className="topbar__actions">
            <button
              className="icon-button"
              aria-label="Sign out"
              onClick={signOut}
              title="Sign out"
            >
              <LogOut size={18} />
            </button>
            <button
              className="icon-button"
              aria-label="Notifications"
            >
              <Bell size={19} />
              <span></span>
            </button>

            <div className="topbar__user">
              <span className="avatar">T</span>
              <span>{displayName}</span>
            </div>
          </div>
        </header>

        <div className="page">
          <Outlet />
        </div>
      </main>

      <nav
        className="mobile-nav"
        aria-label="Mobile navigation"
      >
        {links.map(
          ({
            to,
            label,
            icon: Icon,
            end,
          }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) =>
                isActive ? 'is-active' : ''
              }
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ),
        )}
      </nav>
    </div>
  )
}
