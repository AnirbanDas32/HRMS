import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BriefcaseBusiness,
  Cake,
  CalendarCheck,
  CalendarDays,
  ChevronDown,
  CircleHelp,
  Clock3,
  Download,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  Users,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react'
import './App.css'
import AcceptInvitationPage from './features/auth/pages/AcceptInvitationPage.jsx'
import LoginPage from './features/auth/pages/LoginPage.jsx'
import UsersPage from './features/auth/pages/UsersPage.jsx'
import { logout as logoutRequest, restoreSession } from './features/auth/api/authApi.js'
import AttendancePage from './features/attendance/pages/AttendancePage.jsx'
import EmployeesPage from './features/employees/pages/EmployeesPage.jsx'
import LeaveManagementPage from './features/leave/pages/LeaveManagementPage.jsx'
import PayrollPage from './features/payroll/pages/PayrollPage.jsx'
import RecruitmentPage from './features/recruitment/pages/RecruitmentPage.jsx'
import SettingsPage from './features/settings/pages/SettingsPage.jsx'

const DashboardCharts = lazy(() => import('./features/dashboard/DashboardCharts.jsx'))

const navigation = [
  {
    label: 'WORKSPACE',
    items: [{ label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'PEOPLE',
    items: [
      { label: 'Employees', icon: Users },
      { label: 'Users', icon: Users },
      { label: 'Attendance', icon: Clock3 },
      { label: 'Leave management', icon: CalendarCheck, badge: '18' },
    ],
  },
  {
    label: 'OPERATIONS',
    items: [
      { label: 'Recruitment', icon: BriefcaseBusiness },
      { label: 'Payroll', icon: Wallet },
    ],
  },
]

const modulePermissions = {
  Employees: 'employees:read',
  Users: 'users:invite',
  Attendance: 'attendance:read',
  'Leave management': 'leave:read',
  Recruitment: 'recruitment:read',
  Payroll: 'payroll:read',
  Settings: 'organization:settings:manage',
}

const stats = [
  {
    label: 'Active employees',
    value: '1,284',
    change: '+8.2%',
    caption: 'vs. last month',
    icon: Users,
    tone: 'violet',
    direction: 'up',
  },
  {
    label: 'New hires',
    value: '24',
    change: '+12.5%',
    caption: 'vs. last month',
    icon: UserPlus,
    tone: 'blue',
    direction: 'up',
  },
  {
    label: 'On leave today',
    value: '18',
    change: '-3.1%',
    caption: 'vs. last month',
    icon: CalendarDays,
    tone: 'amber',
    direction: 'down',
  },
  {
    label: 'Attendance rate',
    value: '96.8%',
    change: '+2.4%',
    caption: 'vs. last month',
    icon: Clock3,
    tone: 'green',
    direction: 'up',
  },
]

const leaveSummary = [
  { label: 'Pending approval', value: 18, color: 'var(--orange)' },
  { label: 'Approved', value: 42, color: 'var(--green)' },
  { label: 'On leave today', value: 27, color: 'var(--purple)' },
]

const newHires = [
  {
    name: 'Sofia Martinez',
    role: 'Product Designer',
    department: 'Product & Design',
    date: 'Nov 21, 2026',
    initials: 'SM',
    color: 'lavender',
  },
  {
    name: 'Ethan Chen',
    role: 'Software Engineer',
    department: 'Engineering',
    date: 'Nov 20, 2026',
    initials: 'EC',
    color: 'blue',
  },
  {
    name: 'Amara Okafor',
    role: 'People Partner',
    department: 'People & Operations',
    date: 'Nov 18, 2026',
    initials: 'AO',
    color: 'peach',
  },
  {
    name: 'Lucas Bernard',
    role: 'Account Executive',
    department: 'Sales & Marketing',
    date: 'Nov 17, 2026',
    initials: 'LB',
    color: 'mint',
  },
]

const upcomingEvents = [
  {
    name: 'Olivia Parker',
    event: 'Birthday',
    date: 'Today',
    icon: Cake,
    initials: 'OP',
    color: 'lavender',
  },
  {
    name: 'Noah Williams',
    event: '3 year work anniversary',
    date: 'Tomorrow',
    icon: CalendarCheck,
    initials: 'NW',
    color: 'blue',
  },
  {
    name: 'Mia Thompson',
    event: 'Birthday',
    date: 'Nov 26',
    icon: Cake,
    initials: 'MT',
    color: 'peach',
  },
]

const notifications = [
  { title: 'Leave request needs review', detail: '3 requests are waiting for approval', time: '12 min ago' },
  { title: 'Welcome our new teammates', detail: '4 people joined this week', time: '2 hours ago' },
]

const dateLabel = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
}).format(new Date())

function Avatar({ initials, color = 'lavender', size = 'regular' }) {
  return <span className={`avatar avatar-${color} avatar-${size}`}>{initials}</span>
}

function nameInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'U'
}

function Sidebar({ activePage, onNavigate, isOpen, onClose, user }) {
  const organizationName = user.organization.name
  const userInitials = nameInitials(user.displayName)
  const permissions = new Set(user.role?.permissions ?? [])
  const navigationGroups = navigation.map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      const requiredPermission = modulePermissions[item.label]
      return !requiredPermission || permissions.has(requiredPermission)
    }),
  })).filter((group) => group.items.length > 0)

  return (
    <>
      {isOpen && <button className="sidebar-scrim" aria-label="Close navigation" onClick={onClose} />}
      <aside className={`sidebar ${isOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">r</div>
          <div className="brand-copy">
            <strong>rmcs</strong>
            <span>PEOPLE PLATFORM</span>
          </div>
          <button className="icon-button sidebar-close" aria-label="Close navigation" onClick={onClose}>
            <X size={19} />
          </button>
        </div>

        <button className="organization-switcher">
          <span className="organization-mark">{organizationName[0]?.toUpperCase() ?? 'O'}</span>
          <span className="organization-copy">
            <strong>{organizationName}</strong>
            <small>Organization</small>
          </span>
          <ChevronDown size={16} />
        </button>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {navigationGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              <p className="nav-group-label">{group.label}</p>
              {group.items.map(({ label, icon: Icon, badge }) => (
                <button
                  className={`nav-item ${activePage === label ? 'nav-item-active' : ''}`}
                  key={label}
                  onClick={() => {
                    onNavigate(label)
                    onClose()
                  }}
                  aria-current={activePage === label ? 'page' : undefined}
                >
                  <Icon size={18} strokeWidth={1.8} />
                  <span>{label}</span>
                  {badge && <span className="nav-badge">{badge}</span>}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          {permissions.has(modulePermissions.Settings) && (
            <button
              className={`nav-item ${activePage === 'Settings' ? 'nav-item-active' : ''}`}
              onClick={() => {
                onNavigate('Settings')
                onClose()
              }}
            >
              <Settings size={18} strokeWidth={1.8} />
              <span>Settings</span>
            </button>
          )}
          <div className="help-card">
            <span className="help-icon"><CircleHelp size={17} /></span>
            <div>
              <strong>Need a hand?</strong>
              <span>Visit our help center</span>
            </div>
            <ArrowRight size={15} />
          </div>
          <div className="sidebar-user">
            <Avatar initials={userInitials} color="indigo" />
            <span className="sidebar-user-copy">
              <strong>{user.displayName}</strong>
              <small>{user.role.name}</small>
            </span>
            <button className="icon-button sidebar-user-menu" aria-label="Open account menu">
              <ChevronDown size={16} />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}

function Header({ onOpenSidebar, searchValue, onSearchChange, user, onLogout }) {
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const canViewDirectory = user.role?.permissions?.includes('employees:read')

  return (
    <header className="topbar">
      <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={onOpenSidebar}>
        <Menu size={21} />
      </button>
      <div className="breadcrumb">
        <span>{user.organization.name}</span>
        <span className="breadcrumb-divider">/</span>
        <strong>People</strong>
      </div>
      <div className="topbar-actions">
        {canViewDirectory && <label className="search-box">
          <Search size={17} />
          <input
            aria-label="Search workspace"
            placeholder="Search people, roles, and requests..."
            value={searchValue}
            onChange={(event) => onSearchChange(event.target.value)}
          />
          <kbd>⌘ K</kbd>
        </label>}
        {canViewDirectory && (
          <div className="popover-anchor">
            <button
              className={`icon-button notification-button ${notificationsOpen ? 'icon-button-selected' : ''}`}
              aria-label="Notifications"
              aria-expanded={notificationsOpen}
              onClick={() => {
                setNotificationsOpen(!notificationsOpen)
                setProfileOpen(false)
              }}
            >
              <Bell size={19} />
              <span className="notification-dot" />
            </button>
            {notificationsOpen && (
              <div className="popover notification-popover">
                <div className="popover-heading">
                  <strong>Notifications</strong>
                  <span>2 new</span>
                </div>
                {notifications.map((notification) => (
                  <div className="notification-item" key={notification.title}>
                    <span className="notification-item-dot" />
                    <div>
                      <strong>{notification.title}</strong>
                      <p>{notification.detail}</p>
                      <small>{notification.time}</small>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="popover-anchor profile-anchor">
          <button
            className="profile-button"
            aria-label="Open profile menu"
            aria-expanded={profileOpen}
            onClick={() => {
              setProfileOpen(!profileOpen)
              setNotificationsOpen(false)
            }}
          >
            <Avatar initials={nameInitials(user.displayName)} color="indigo" size="small" />
            <span>{user.displayName}</span>
            <ChevronDown size={15} />
          </button>
          {profileOpen && (
            <div className="popover profile-popover">
              <strong>{user.displayName}</strong>
              <span className="profile-email">{user.email}</span>
              <button onClick={() => setProfileOpen(false)}><Settings size={15} /> Account settings</button>
              <button onClick={onLogout}><LogOut size={15} /> Sign out</button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

function StatCard({ stat }) {
  const Icon = stat.icon
  const ChangeIcon = stat.direction === 'up' ? ArrowUpRight : ArrowDownRight

  return (
    <article className="stat-card">
      <div className="stat-card-top">
        <span className={`stat-icon stat-icon-${stat.tone}`}><Icon size={19} strokeWidth={1.9} /></span>
        <button className="icon-button stat-more" aria-label={`More about ${stat.label}`}>
          <span className="more-dots">···</span>
        </button>
      </div>
      <p className="stat-label">{stat.label}</p>
      <div className="stat-value-row">
        <strong className="stat-value">{stat.value}</strong>
        <span className={`stat-change ${stat.direction === 'down' ? 'stat-change-down' : ''}`}>
          <ChangeIcon size={14} />
          {stat.change}
        </span>
      </div>
      <p className="stat-caption">{stat.caption}</p>
    </article>
  )
}

function LeavePanel() {
  const total = leaveSummary.reduce((sum, item) => sum + item.value, 0)

  return (
    <article className="panel leave-panel">
      <div className="panel-heading">
        <div>
          <h2>Leave overview</h2>
          <p>A quick look at team availability</p>
        </div>
        <button className="text-button">View requests <ArrowRight size={15} /></button>
      </div>
      <div className="leave-total">
        <strong>{total}</strong>
        <span>leave requests this month</span>
      </div>
      <div className="leave-progress" aria-label="Leave requests by status">
        {leaveSummary.map((item) => (
          <span
            key={item.label}
            style={{ width: `${(item.value / total) * 100}%`, backgroundColor: item.color }}
            title={`${item.value} ${item.label.toLowerCase()}`}
          />
        ))}
      </div>
      <div className="leave-legend">
        {leaveSummary.map((item) => (
          <div className="leave-legend-item" key={item.label}>
            <span><i style={{ backgroundColor: item.color }} />{item.label}</span>
            <strong>{item.value}</strong>
          </div>
        ))}
      </div>
    </article>
  )
}

function EventsPanel() {
  return (
    <article className="panel events-panel">
      <div className="panel-heading">
        <div>
          <h2>Upcoming celebrations</h2>
          <p>Make someone&apos;s day a little brighter</p>
        </div>
        <button className="icon-button panel-more" aria-label="More celebration options">
          <span className="more-dots">···</span>
        </button>
      </div>
      <div className="events-list">
        {upcomingEvents.map((event) => {
          const Icon = event.icon
          return (
            <div className="event-row" key={`${event.name}-${event.event}`}>
              <Avatar initials={event.initials} color={event.color} size="small" />
              <div className="event-copy">
                <strong>{event.name}</strong>
                <span><Icon size={13} /> {event.event}</span>
              </div>
              <span className={`event-date ${event.date === 'Today' ? 'event-date-today' : ''}`}>{event.date}</span>
            </div>
          )
        })}
      </div>
      <button className="events-link">View calendar <ArrowRight size={15} /></button>
    </article>
  )
}

function NewHiresPanel({ searchValue }) {
  const filteredHires = useMemo(() => {
    const query = searchValue.trim().toLowerCase()
    if (!query) {
      return newHires
    }

    return newHires.filter((person) =>
      `${person.name} ${person.role} ${person.department}`.toLowerCase().includes(query),
    )
  }, [searchValue])

  return (
    <article className="panel hires-panel">
      <div className="panel-heading">
        <div>
          <h2>New faces at Northstar</h2>
          <p>Get to know the newest members of your team</p>
        </div>
        <button className="text-button">All employees <ArrowRight size={15} /></button>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>EMPLOYEE</th>
              <th>DEPARTMENT</th>
              <th>START DATE</th>
              <th>STATUS</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {filteredHires.map((person) => (
              <tr key={person.name}>
                <td>
                  <div className="employee-cell">
                    <Avatar initials={person.initials} color={person.color} size="small" />
                    <span><strong>{person.name}</strong><small>{person.role}</small></span>
                  </div>
                </td>
                <td><span className="department-cell">{person.department}</span></td>
                <td><span className="date-cell">{person.date}</span></td>
                <td><span className="status-pill"><i /> Active</span></td>
                <td><button className="icon-button row-action" aria-label={`More options for ${person.name}`}>···</button></td>
              </tr>
            ))}
            {filteredHires.length === 0 && (
              <tr>
                <td className="table-empty" colSpan="5">No new hires match “{searchValue}”.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </article>
  )
}

function Dashboard({ searchValue, onExport, user, onNavigate }) {
  const firstName = user.displayName.trim().split(/\s+/)[0]

  const permissions = new Set(user.role?.permissions ?? [])
  if (!permissions.has('employees:read')) {
    const homePage = permissions.has('leave:read')
      ? 'Leave management'
      : permissions.has('users:invite')
        ? 'Users'
        : 'Settings'
    return (
      <section className="module-placeholder">
        <p className="eyebrow">{dateLabel}</p>
        <h1>Welcome, {firstName}</h1>
        <p>Open a workspace available to your role.</p>
        <button className="primary-button" onClick={() => onNavigate(homePage)}>
          Open {homePage}
        </button>
      </section>
    )
  }

  return (
    <>
      <div className="welcome-row">
        <div>
          <p className="eyebrow">{dateLabel}</p>
          <h1>Good morning, {firstName} <span className="wave">✦</span></h1>
          <p className="welcome-subtitle">Here&apos;s what&apos;s happening with your people today.</p>
        </div>
        <button className="primary-button" onClick={onExport}>
          <Download size={16} /> Export report
        </button>
      </div>

      <section className="stats-grid" aria-label="People overview metrics">
        {stats.map((stat) => <StatCard key={stat.label} stat={stat} />)}
      </section>

      <Suspense fallback={<div className="panel charts-loading">Loading workforce analytics…</div>}>
        <DashboardCharts />
      </Suspense>

      <section className="dashboard-grid dashboard-grid-bottom" aria-label="Team updates">
        <LeavePanel />
        <EventsPanel />
      </section>

      <NewHiresPanel searchValue={searchValue} />
      <footer className="dashboard-footer">
        <span>© 2026 RMCS · People, thoughtfully connected.</span>
        <span>All figures shown are sample dashboard data.</span>
      </footer>
    </>
  )
}

function ModulePlaceholder({ title, description, onBack }) {
  return (
    <section className="module-placeholder">
      <span className="placeholder-icon"><FileText size={23} /></span>
      <p className="eyebrow">RMCS WORKSPACE</p>
      <h1>{title}</h1>
      <p>{description ?? 'This area is part of the dashboard shell. Its workflows will be added in a later phase.'}</p>
      <button className="secondary-button" onClick={onBack}>
        Back to dashboard
      </button>
    </section>
  )
}

function App() {
  const [activePage, setActivePage] = useState('Dashboard')
  const [searchValue, setSearchValue] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [authState, setAuthState] = useState('checking')
  const [authError, setAuthError] = useState('')
  const [authSession, setAuthSession] = useState(null)

  useEffect(() => {
    let isMounted = true
    restoreSession().then((session) => {
      if (!isMounted) return
      if (!session) {
        setAuthSession(null)
        setAuthError('')
        setAuthState('unauthenticated')
        return
      }
      setAuthSession(session)
      setAuthState('authenticated')
    }).catch((error) => {
      if (!isMounted) return
      setAuthSession(null)
      setAuthError(error.status === 401 ? '' : error.message)
      setAuthState('unauthenticated')
    })

    return () => {
      isMounted = false
    }
  }, [])

  function onAuthenticated(session) {
    setAuthSession(session)
    setAuthError('')
    setAuthState('authenticated')
    setActivePage('Dashboard')
    window.history.replaceState({}, '', '/')
  }

  async function onLogout() {
    setAuthError('')
    try {
      await logoutRequest()
      setAuthSession(null)
      setAuthError('')
      setAuthState('unauthenticated')
      setActivePage('Dashboard')
    } catch (error) {
      setAuthError(error.message)
    }
  }

  function backToLogin() {
    window.history.replaceState({}, '', '/')
    setAuthError('')
  }

  if (authState === 'checking') {
    return <div className="auth-loading" role="status">Checking your session…</div>
  }

  if (authState === 'unauthenticated') {
    return window.location.pathname === '/accept-invitation'
      ? <AcceptInvitationPage onAuthenticated={onAuthenticated} onBackToLogin={backToLogin} />
      : <LoginPage initialError={authError} onAuthenticated={onAuthenticated} />
  }

  const rolePermissions = new Set(authSession.user.role?.permissions ?? [])

  function exportReport() {
    const csvRows = [
      ['Metric', 'Value'],
      ...stats.map((stat) => [stat.label, stat.value]),
    ]
    const csv = csvRows.map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(',')).join('\n')
    const file = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(file)

    link.href = url
    link.download = 'rmcs-dashboard-summary.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        user={authSession.user}
      />
      <div className="app-main">
        <Header
          onOpenSidebar={() => setSidebarOpen(true)}
          searchValue={searchValue}
          onSearchChange={setSearchValue}
          user={authSession.user}
          onLogout={onLogout}
        />
        <main className="page-content">
          {authError && <div className="auth-inline-error" role="alert">{authError}</div>}
          {activePage === 'Dashboard'
            ? <Dashboard searchValue={searchValue} onExport={exportReport} user={authSession.user} onNavigate={setActivePage} />
            : modulePermissions[activePage] && !rolePermissions.has(modulePermissions[activePage])
              ? <ModulePlaceholder
                title="Access restricted"
                description="Your role does not have permission to view this section."
                onBack={() => setActivePage('Dashboard')}
              />
            : activePage === 'Employees'
              ? <EmployeesPage searchValue={searchValue} accessToken={authSession.accessToken} />
              : activePage === 'Users'
                ? <UsersPage accessToken={authSession.accessToken} />
            : activePage === 'Attendance'
              ? <AttendancePage searchValue={searchValue} />
              : activePage === 'Leave management'
                ? (
                  <LeaveManagementPage
                    searchValue={searchValue}
                    accessToken={authSession.accessToken}
                    user={authSession.user}
                  />
                )
                : activePage === 'Recruitment'
                  ? <RecruitmentPage searchValue={searchValue} />
                  : activePage === 'Payroll'
                    ? <PayrollPage searchValue={searchValue} />
                    : activePage === 'Settings'
                      ? <SettingsPage />
                      : <ModulePlaceholder title={activePage} onBack={() => setActivePage('Dashboard')} />}
        </main>
      </div>
    </div>
  )
}

export default App
