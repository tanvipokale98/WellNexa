
import { useState } from 'react'
import {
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

export default function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false)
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

          <button className="sidebar-logout" onClick={signOut}>
            <LogOut size={17} />
            <span>Log out</span>
          </button>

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
        <button
          className="menu-button mobile-menu-trigger"
          aria-label="Open menu"
          onClick={() => setDrawerOpen(true)}
        >
          <Menu size={21} />
        </button>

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
