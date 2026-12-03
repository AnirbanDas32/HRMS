import { useEffect, useMemo, useState } from 'react'
import { BriefcaseBusiness, Check, CircleCheck, Plus, UserRound, Users, X } from 'lucide-react'
import '../../shared/module-pages.css'

const initialCandidates = [
  { id: 'CA-310', name: 'Jordan Lee', initials: 'JL', role: 'Senior Product Designer', department: 'Product & Design', email: 'jordan.lee@example.test', applied: 'Nov 22, 2026', stage: 'Applied' },
  { id: 'CA-309', name: 'Nina Patel', initials: 'NP', role: 'Frontend Engineer', department: 'Engineering', email: 'nina.patel@example.test', applied: 'Nov 21, 2026', stage: 'Screening' },
  { id: 'CA-308', name: 'Marcus Reed', initials: 'MR', role: 'People Operations Manager', department: 'People & Operations', email: 'marcus.reed@example.test', applied: 'Nov 20, 2026', stage: 'Interview' },
  { id: 'CA-307', name: 'Elena Garcia', initials: 'EG', role: 'Account Executive', department: 'Sales & Marketing', email: 'elena.garcia@example.test', applied: 'Nov 19, 2026', stage: 'Offer' },
  { id: 'CA-306', name: 'Kai Wilson', initials: 'KW', role: 'Data Analyst', department: 'Engineering', email: 'kai.wilson@example.test', applied: 'Nov 18, 2026', stage: 'Applied' },
  { id: 'CA-305', name: 'Ava Robinson', initials: 'AR', role: 'Product Designer', department: 'Product & Design', email: 'ava.robinson@example.test', applied: 'Nov 16, 2026', stage: 'Hired' },
]

const initialRoles = [
  { id: 'JR-088', title: 'Senior Product Designer', department: 'Product & Design', location: 'San Francisco / Remote', openings: 1, applicants: 18, status: 'Open' },
  { id: 'JR-087', title: 'Frontend Engineer', department: 'Engineering', location: 'New York / Remote', openings: 2, applicants: 24, status: 'Open' },
  { id: 'JR-086', title: 'People Operations Manager', department: 'People & Operations', location: 'San Francisco', openings: 1, applicants: 12, status: 'Open' },
  { id: 'JR-085', title: 'Account Executive', department: 'Sales & Marketing', location: 'Chicago', openings: 2, applicants: 31, status: 'Open' },
  { id: 'JR-084', title: 'Data Analyst', department: 'Engineering', location: 'Remote', openings: 1, applicants: 0, status: 'Closed' },
]

const stages = ['All candidates', 'Applied', 'Screening', 'Interview', 'Offer', 'Hired']
const departments = ['Engineering', 'People & Operations', 'Product & Design', 'Sales & Marketing']

function statusClass(stage) {
  if (stage === 'Applied' || stage === 'Interview') return 'pending'
  if (stage === 'Screening') return 'on-leave'
  return 'approved'
}

export default function RecruitmentPage({ searchValue }) {
  const [candidates, setCandidates] = useState(initialCandidates)
  const [roles, setRoles] = useState(initialRoles)
  const [activeView, setActiveView] = useState('Candidates')
  const [activeStage, setActiveStage] = useState('All candidates')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [formData, setFormData] = useState({ title: '', department: departments[0], location: '', openings: '1' })
  const [formError, setFormError] = useState('')
  const [toast, setToast] = useState('')

  const filteredCandidates = useMemo(() => {
    const query = searchValue.trim().toLowerCase()
    return candidates.filter((candidate) => {
      const matchesStage = activeStage === 'All candidates' || candidate.stage === activeStage
      const matchesSearch = !query
        || `${candidate.id} ${candidate.name} ${candidate.role} ${candidate.department} ${candidate.email}`.toLowerCase().includes(query)
      return matchesStage && matchesSearch
    })
  }, [activeStage, candidates, searchValue])

  const filteredRoles = useMemo(() => {
    const query = searchValue.trim().toLowerCase()
    return roles.filter((role) =>
      `${role.id} ${role.title} ${role.department} ${role.location}`.toLowerCase().includes(query),
    )
  }, [roles, searchValue])

  useEffect(() => {
    if (!toast) return undefined
    const timeoutId = window.setTimeout(() => setToast(''), 2600)
    return () => window.clearTimeout(timeoutId)
  }, [toast])

  function advanceCandidate(candidate) {
    const nextStage = { Applied: 'Screening', Screening: 'Interview', Interview: 'Offer', Offer: 'Hired' }[candidate.stage]
    if (!nextStage) return
    setCandidates((current) => current.map((item) => item.id === candidate.id ? { ...item, stage: nextStage } : item))
    setToast(`${candidate.name} moved to ${nextStage.toLowerCase()}.`)
  }

  function closeModal() {
    setIsModalOpen(false)
    setFormError('')
  }

  function submitRole(event) {
    event.preventDefault()
    if (roles.some((role) => role.title.trim().toLowerCase() === formData.title.trim().toLowerCase() && role.status === 'Open')) {
      setFormError('An open role with this title already exists.')
      return
    }
    setRoles((current) => [{
      id: `JR-${Date.now().toString().slice(-3)}`,
      title: formData.title.trim(),
      department: formData.department,
      location: formData.location.trim() || 'Remote',
      openings: Number(formData.openings),
      applicants: 0,
      status: 'Open',
    }, ...current])
    setFormData({ title: '', department: departments[0], location: '', openings: '1' })
    closeModal()
    setActiveView('Job openings')
    setToast('The new opening was added.')
  }

  function toggleRole(role) {
    const status = role.status === 'Open' ? 'Closed' : 'Open'
    setRoles((current) => current.map((item) => item.id === role.id ? { ...item, status } : item))
    setToast(`${role.title} is now ${status.toLowerCase()}.`)
  }

  const openRoles = roles.filter((role) => role.status === 'Open').length

  return (
    <section className="module-page">
      <div className="module-heading-row">
        <div>
          <p className="module-eyebrow">TALENT ACQUISITION</p>
          <h1>Recruitment</h1>
          <p>Keep open roles and candidate progress moving in one place.</p>
        </div>
        <div className="module-actions">
          <button className="module-button module-button-primary" onClick={() => setIsModalOpen(true)}>
            <Plus size={16} /> New opening
          </button>
        </div>
      </div>

      <section className="module-stats" aria-label="Recruitment summary">
        <article className="module-stat-card">
          <span className="module-stat-icon module-stat-icon-purple"><BriefcaseBusiness size={18} /></span>
          <p className="module-stat-label">Open roles</p>
          <div className="module-stat-value-row"><strong className="module-stat-value">{openRoles}</strong><span className="module-stat-detail">Across 4 teams</span></div>
        </article>
        <article className="module-stat-card">
          <span className="module-stat-icon module-stat-icon-blue"><Users size={18} /></span>
          <p className="module-stat-label">Candidates</p>
          <div className="module-stat-value-row"><strong className="module-stat-value">{candidates.length}</strong><span className="module-stat-detail">In this sample</span></div>
        </article>
        <article className="module-stat-card">
          <span className="module-stat-icon module-stat-icon-orange"><UserRound size={18} /></span>
          <p className="module-stat-label">Interviews</p>
          <div className="module-stat-value-row"><strong className="module-stat-value">{candidates.filter((candidate) => candidate.stage === 'Interview').length}</strong><span className="module-stat-detail">Active stage</span></div>
        </article>
        <article className="module-stat-card">
          <span className="module-stat-icon module-stat-icon-green"><CircleCheck size={18} /></span>
          <p className="module-stat-label">Hired this month</p>
          <div className="module-stat-value-row"><strong className="module-stat-value">{candidates.filter((candidate) => candidate.stage === 'Hired').length}</strong><span className="module-stat-detail">Sample records</span></div>
        </article>
      </section>

      <section className="module-panel" aria-label="Recruitment workspace">
        <div className="module-tabs" role="tablist" aria-label="Recruitment views">
          {['Candidates', 'Job openings'].map((view) => (
            <button key={view} className={`module-tab ${activeView === view ? 'module-tab-active' : ''}`} role="tab" aria-selected={activeView === view} onClick={() => setActiveView(view)}>
              {view}<span className="module-tab-count">{view === 'Candidates' ? candidates.length : roles.length}</span>
            </button>
          ))}
        </div>

        {activeView === 'Candidates' ? (
          <>
            <div className="module-tabs module-subtabs" role="tablist" aria-label="Filter candidates by stage">
              {stages.map((stage) => {
                const count = stage === 'All candidates' ? candidates.length : candidates.filter((candidate) => candidate.stage === stage).length
                return (
                  <button key={stage} className={`module-tab ${activeStage === stage ? 'module-tab-active' : ''}`} role="tab" aria-selected={activeStage === stage} onClick={() => setActiveStage(stage)}>
                    {stage}<span className="module-tab-count">{count}</span>
                  </button>
                )
              })}
            </div>
            <div className="module-toolbar">
              <span className="module-result-count">{filteredCandidates.length} candidates</span>
              <span className="leave-search-hint">Use the workspace search to find a candidate or role.</span>
            </div>
            <div className="module-table-wrap">
              <table className="module-table">
                <thead><tr><th>CANDIDATE</th><th>ROLE</th><th>APPLIED</th><th>STAGE</th><th>ACTION</th></tr></thead>
                <tbody>
                  {filteredCandidates.map((candidate) => (
                    <tr key={candidate.id}>
                      <td><div className="module-person"><span className="module-person-avatar">{candidate.initials}</span><span className="module-person-copy"><strong>{candidate.name}</strong><small>{candidate.email}</small></span></div></td>
                      <td>{candidate.role}<small className="module-secondary-line">{candidate.department}</small></td>
                      <td>{candidate.applied}</td>
                      <td><span className={`module-status module-status-${statusClass(candidate.stage)}`}>{candidate.stage}</span></td>
                      <td>{candidate.stage === 'Hired' ? <span className="module-data-note-inline">Hired</span> : <button className="module-row-action" aria-label={`Advance ${candidate.name}`} onClick={() => advanceCandidate(candidate)}>{candidate.stage === 'Offer' ? 'Mark hired' : 'Advance'} <Check size={13} /></button>}</td>
                    </tr>
                  ))}
                  {filteredCandidates.length === 0 && <tr><td className="module-empty" colSpan="5">No candidates match this stage or search.</td></tr>}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <>
            <div className="module-toolbar">
              <span className="module-result-count">{filteredRoles.length} roles</span>
              <span className="leave-search-hint">Role changes are local to this browser session.</span>
            </div>
            <div className="module-table-wrap">
              <table className="module-table">
                <thead><tr><th>ROLE</th><th>DEPARTMENT</th><th>LOCATION</th><th>APPLICANTS</th><th>STATUS</th><th>ACTION</th></tr></thead>
                <tbody>
                  {filteredRoles.map((role) => (
                    <tr key={role.id}>
                      <td><span className="module-person-copy"><strong>{role.title}</strong><small>{role.id} · {role.openings} {role.openings === 1 ? 'opening' : 'openings'}</small></span></td>
                      <td>{role.department}</td>
                      <td>{role.location}</td>
                      <td>{role.applicants}</td>
                      <td><span className={`module-status module-status-${role.status === 'Open' ? 'approved' : 'declined'}`}>{role.status}</span></td>
                      <td><button className="module-row-action" onClick={() => toggleRole(role)}>{role.status === 'Open' ? 'Close role' : 'Reopen'}</button></td>
                    </tr>
                  ))}
                  {filteredRoles.length === 0 && <tr><td className="module-empty" colSpan="6">No roles match this search.</td></tr>}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
      <p className="module-data-note">Sample recruiting pipeline · Changes reset when you leave this page or reload.</p>

      {isModalOpen && (
        <div className="module-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeModal()
        }}>
          <section className="module-modal" role="dialog" aria-modal="true" aria-labelledby="role-form-title">
            <div className="module-modal-heading">
              <div><h2 id="role-form-title">Create an opening</h2><p>Add a role to the sample hiring board.</p></div>
              <button className="icon-button" aria-label="Close dialog" onClick={closeModal}><X size={18} /></button>
            </div>
            <form className="module-form" onSubmit={submitRole}>
              <label>Job title<input required autoFocus value={formData.title} onChange={(event) => setFormData({ ...formData, title: event.target.value })} /></label>
              <div className="module-form-grid">
                <label>Department<select value={formData.department} onChange={(event) => setFormData({ ...formData, department: event.target.value })}>{departments.map((department) => <option key={department}>{department}</option>)}</select></label>
                <label>Number of openings<input required type="number" min="1" max="25" value={formData.openings} onChange={(event) => setFormData({ ...formData, openings: event.target.value })} /></label>
              </div>
              <label>Location<input value={formData.location} onChange={(event) => setFormData({ ...formData, location: event.target.value })} placeholder="Remote or office location" /></label>
              {formError && <p className="module-form-error" role="alert">{formError}</p>}
              <div className="module-form-actions">
                <button className="module-button" type="button" onClick={closeModal}>Cancel</button>
                <button className="module-button module-button-primary" type="submit">Create opening</button>
              </div>
            </form>
          </section>
        </div>
      )}
      {toast && <div className="module-toast" role="status"><CircleCheck size={16} />{toast}</div>}
    </section>
  )
}
