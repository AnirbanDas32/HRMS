import { useEffect, useState } from 'react'
import { Bell, Building2, Check, Globe2, Plus, Settings2 } from 'lucide-react'
import '../../shared/module-pages.css'

const initialOrganization = {
  name: 'Northstar Labs',
  legalName: 'Northstar Labs, Inc.',
  supportEmail: 'people@northstar.example',
  timezone: 'America/Los_Angeles',
  dateFormat: 'MMM d, yyyy',
  workWeek: 'Monday – Friday',
}

const initialNotifications = {
  leaveRequests: true,
  hiringUpdates: true,
  payrollReminders: true,
  weeklyDigest: false,
}

const initialDepartments = ['Engineering', 'People & Operations', 'Product & Design', 'Sales & Marketing']

const settingsTabs = [
  { label: 'Organization', icon: Building2 },
  { label: 'Workplace', icon: Globe2 },
  { label: 'Notifications', icon: Bell },
]

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState('Organization')
  const [organization, setOrganization] = useState(initialOrganization)
  const [notifications, setNotifications] = useState(initialNotifications)
  const [departments, setDepartments] = useState(initialDepartments)
  const [newDepartment, setNewDepartment] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!message) return undefined
    const timeoutId = window.setTimeout(() => setMessage(''), 2600)
    return () => window.clearTimeout(timeoutId)
  }, [message])

  function saveSettings(event) {
    event.preventDefault()
    setMessage(`${activeTab} preferences saved for this demo session.`)
  }

  function addDepartment() {
    const name = newDepartment.trim()
    if (!name) return
    if (departments.some((department) => department.toLowerCase() === name.toLowerCase())) {
      setMessage('That department is already in the list.')
      return
    }
    setDepartments((current) => [...current, name])
    setNewDepartment('')
    setMessage(`${name} added to this sample workspace.`)
  }

  return (
    <section className="module-page">
      <div className="module-heading-row">
        <div>
          <p className="module-eyebrow">WORKSPACE ADMIN</p>
          <h1>Settings</h1>
          <p>Manage organization details and people-operations preferences.</p>
        </div>
        <div className="module-actions">
          <span className="module-setting-icon"><Settings2 size={20} /></span>
        </div>
      </div>

      <section className="module-settings-layout" aria-label="Workspace settings">
        <nav className="module-settings-nav" aria-label="Settings sections">
          {settingsTabs.map(({ label, icon: Icon }) => (
            <button key={label} className={`module-settings-nav-item ${activeTab === label ? 'module-settings-nav-item-active' : ''}`} onClick={() => setActiveTab(label)} aria-current={activeTab === label ? 'page' : undefined}>
              <Icon size={17} />{label}
            </button>
          ))}
        </nav>

        <section className="module-panel module-settings-panel" aria-label={`${activeTab} settings`}>
          {activeTab === 'Organization' && (
            <form className="module-form" onSubmit={saveSettings}>
              <div className="module-panel-heading">
                <div><h2>Organization profile</h2><p>These details describe the current sample workspace.</p></div>
              </div>
              <div className="module-form-grid">
                <label>Organization name<input required value={organization.name} onChange={(event) => setOrganization({ ...organization, name: event.target.value })} /></label>
                <label>Legal name<input required value={organization.legalName} onChange={(event) => setOrganization({ ...organization, legalName: event.target.value })} /></label>
                <label>People team email<input required type="email" value={organization.supportEmail} onChange={(event) => setOrganization({ ...organization, supportEmail: event.target.value })} /></label>
                <label>Time zone<select value={organization.timezone} onChange={(event) => setOrganization({ ...organization, timezone: event.target.value })}><option value="America/Los_Angeles">Pacific Time</option><option value="America/Chicago">Central Time</option><option value="America/New_York">Eastern Time</option><option value="UTC">UTC</option></select></label>
              </div>
              <div className="module-form-actions"><button className="module-button module-button-primary" type="submit"><Check size={15} /> Save changes</button></div>
            </form>
          )}

          {activeTab === 'Workplace' && (
            <div className="module-settings-content">
              <div className="module-panel-heading">
                <div><h2>Workplace preferences</h2><p>Set shared defaults for how dates and teams are shown.</p></div>
              </div>
              <form className="module-form" onSubmit={saveSettings}>
                <div className="module-form-grid">
                  <label>Date format<select value={organization.dateFormat} onChange={(event) => setOrganization({ ...organization, dateFormat: event.target.value })}><option value="MMM d, yyyy">Nov 23, 2026</option><option value="dd/MM/yyyy">23/11/2026</option><option value="yyyy-MM-dd">2026-11-23</option></select></label>
                  <label>Standard work week<select value={organization.workWeek} onChange={(event) => setOrganization({ ...organization, workWeek: event.target.value })}><option>Monday – Friday</option><option>Sunday – Thursday</option><option>Monday – Saturday</option></select></label>
                </div>
                <div className="module-settings-subsection">
                  <div className="module-panel-heading"><div><h2>Departments</h2><p>{departments.length} groups in this sample workspace.</p></div></div>
                  <ul className="module-department-list">{departments.map((department) => <li key={department}><span>{department}</span><span className="module-department-dot" /></li>)}</ul>
                  <div className="module-add-department">
                    <label className="module-visually-hidden" htmlFor="new-department">New department name</label>
                    <input id="new-department" value={newDepartment} onChange={(event) => setNewDepartment(event.target.value)} placeholder="Add a department" />
                    <button className="module-button" type="button" onClick={addDepartment}><Plus size={15} /> Add</button>
                  </div>
                </div>
                <div className="module-form-actions"><button className="module-button module-button-primary" type="submit"><Check size={15} /> Save changes</button></div>
              </form>
            </div>
          )}

          {activeTab === 'Notifications' && (
            <form className="module-form" onSubmit={saveSettings}>
              <div className="module-panel-heading">
                <div><h2>People team notifications</h2><p>Choose which sample workspace updates should be highlighted.</p></div>
              </div>
              {[
                ['leaveRequests', 'Leave requests', 'When a request needs review or changes status.'],
                ['hiringUpdates', 'Hiring updates', 'Candidate and job-opening activity.'],
                ['payrollReminders', 'Payroll reminders', 'Upcoming dates and runs awaiting review.'],
                ['weeklyDigest', 'Weekly people digest', 'A summary of activity delivered each week.'],
              ].map(([key, title, description]) => (
                <label className="module-settings-toggle" key={key}>
                  <span><strong>{title}</strong><small>{description}</small></span>
                  <input type="checkbox" checked={notifications[key]} onChange={(event) => setNotifications({ ...notifications, [key]: event.target.checked })} />
                </label>
              ))}
              <div className="module-form-actions"><button className="module-button module-button-primary" type="submit"><Check size={15} /> Save preferences</button></div>
            </form>
          )}
        </section>
      </section>
      <p className="module-data-note">Settings are sample preferences, are not sent to the backend, and reset on reload.</p>
      {message && <div className="module-toast" role="status"><Check size={16} />{message}</div>}
    </section>
  )
}
