import { useEffect, useMemo, useState } from 'react'
import {
  CalendarDays,
  Check,
  CircleCheck,
  Clock3,
  Plus,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react'
import {
  cancelLeaveRequest,
  decideLeaveApproval,
  getLeaveApprovals,
  getLeaveBalances,
  getLeaveHolidays,
  getLeavePolicies,
  getLeaveRequests,
  getLeaveTypes,
  submitLeaveRequest,
} from '../api/leaveApi.js'
import LeaveAdminPanel from '../components/LeaveAdminPanel.jsx'
import '../../shared/module-pages.css'

const filters = [
  { label: 'All requests', status: '' },
  { label: 'Pending', status: 'pending' },
  { label: 'Approved', status: 'approved' },
  { label: 'Rejected', status: 'rejected' },
  { label: 'Cancelled', status: 'cancelled' },
]

const administratorRoles = new Set(['organization-admin', 'super-admin', 'hr-admin'])
const leaveTimeZone = 'Asia/Kolkata'

function indiaToday() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: leaveTimeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return `${values.year}-${values.month}-${values.day}`
}

function indiaYear() {
  return Number(new Intl.DateTimeFormat('en', {
    timeZone: leaveTimeZone,
    year: 'numeric',
  }).format(new Date()))
}

function countWorkingWeekdays(startDate, endDate) {
  if (!startDate || !endDate || endDate < startDate) return 0
  const start = new Date(`${startDate}T00:00:00.000Z`)
  const end = new Date(`${endDate}T00:00:00.000Z`)
  let count = 0
  for (let date = start; date <= end; date.setUTCDate(date.getUTCDate() + 1)) {
    if (date.getUTCDay() !== 0 && date.getUTCDay() !== 6) count += 1
  }
  return count
}

function statusClass(status) {
  return status.toLowerCase().replaceAll('_', '-')
}

function formatDate(value, options = { month: 'short', day: 'numeric', year: 'numeric' }) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(new Date(`${value.slice(0, 10)}T00:00:00.000Z`))
}

function formatRange(request) {
  const start = formatDate(request.startDate)
  return request.startDate === request.endDate ? start : `${start} – ${formatDate(request.endDate)}`
}

function formatDays(halfDayUnits) {
  const days = halfDayUnits / 2
  return `${days} ${days === 1 ? 'day' : 'days'}`
}

function submittedDate(value) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
    timeZone: leaveTimeZone,
  }).format(new Date(value))
}

function makeSubmissionKey() {
  return window.crypto.randomUUID()
}

function createEmptyFormData(isHalfDay = false) {
  const today = indiaToday()
  return {
    leaveTypeId: '',
    startDate: isHalfDay ? today : '',
    endDate: isHalfDay ? today : '',
    isHalfDay,
    halfDayDate: isHalfDay ? today : '',
    halfDaySession: '',
    reason: '',
  }
}

function LeaveApplicationForm({
  actionError,
  formData,
  isSubmitting,
  leaveTypes,
  onCancel,
  onFormChange,
  onSubmit,
}) {
  return (
    <form className="module-form" onSubmit={onSubmit}>
      <label>
        Leave type
        <select required value={formData.leaveTypeId} onChange={(event) => onFormChange('leaveTypeId', event.target.value)}>
          <option value="">Select a leave type</option>
          {leaveTypes.map((type) => <option key={type.id} value={type.id}>{type.name} · {type.classification}</option>)}
        </select>
      </label>
      <div className="module-form-grid">
        <label>
          Start date
          <input type="date" required value={formData.startDate} onChange={(event) => onFormChange('startDate', event.target.value)} />
        </label>
        <label>
          End date
          <input type="date" required value={formData.endDate} onChange={(event) => onFormChange('endDate', event.target.value)} />
        </label>
      </div>
      <label>
        Reason
        <textarea required minLength="1" maxLength="2000" placeholder="Add context for the reviewer" value={formData.reason} onChange={(event) => onFormChange('reason', event.target.value)} />
      </label>
      {actionError && <p className="module-form-error" role="alert">{actionError}</p>}
      <div className="module-form-actions">
        {onCancel && <button className="module-button" type="button" onClick={onCancel} disabled={isSubmitting}>Cancel</button>}
        <button className="module-button module-button-primary" type="submit" disabled={isSubmitting || leaveTypes.length === 0}>
          {isSubmitting ? 'Submitting…' : 'Submit request'}
        </button>
      </div>
    </form>
  )
}

function HalfDayLeaveForm({
  actionError,
  formData,
  isSubmitting,
  leaveTypes,
  onCancel,
  onFormChange,
  onSubmit,
}) {
  const today = indiaToday()
  const tomorrowDate = new Date(`${today}T00:00:00.000Z`)
  tomorrowDate.setUTCDate(tomorrowDate.getUTCDate() + 1)
  const tomorrow = tomorrowDate.toISOString().slice(0, 10)
  const workingWeekdays = countWorkingWeekdays(formData.startDate, formData.endDate)
  const estimatedHalfDayDuration = workingWeekdays === 1
    ? '0.5 day'
    : workingWeekdays === 2
      ? '1.5 days'
      : 'No valid working-day duration'

  return (
    <form className="module-form" onSubmit={onSubmit}>
      <label>
        Leave type
        <select required value={formData.leaveTypeId} onChange={(event) => onFormChange('leaveTypeId', event.target.value)}>
          <option value="">Select a leave type</option>
          {leaveTypes.map((type) => <option key={type.id} value={type.id}>{type.name} · {type.classification}</option>)}
        </select>
      </label>
      <div className="module-form-grid">
        <label>
          Start date
          <input
            type="date"
            required
            min={today}
            max={tomorrow}
            value={formData.startDate}
            onChange={(event) => onFormChange('startDate', event.target.value)}
          />
        </label>
        <label>
          End date
          <input
            type="date"
            required
            min={formData.startDate || today}
            max={tomorrow}
            value={formData.endDate}
            onChange={(event) => onFormChange('endDate', event.target.value)}
          />
        </label>
      </div>
      <div className="module-form-grid">
        <label>
          Date taken as a half day
          <input
            type="date"
            required
            min={formData.startDate || today}
            max={formData.endDate || tomorrow}
            value={formData.halfDayDate}
            onChange={(event) => onFormChange('halfDayDate', event.target.value)}
          />
        </label>
        <label>
          Half-day period
          <select required value={formData.halfDaySession} onChange={(event) => onFormChange('halfDaySession', event.target.value)}>
            <option value="">Select period</option>
            <option value="first_half">First half</option>
            <option value="second_half">Second half</option>
          </select>
        </label>
      </div>
      <p className="leave-admin-help">
        Estimated duration: {estimatedHalfDayDuration} (weekends excluded). Half-day requests are for today or tomorrow; holidays are validated when submitted.
      </p>
      <label>
        Reason
        <textarea required minLength="1" maxLength="2000" placeholder="Add context for the reviewer" value={formData.reason} onChange={(event) => onFormChange('reason', event.target.value)} />
      </label>
      {actionError && <p className="module-form-error" role="alert">{actionError}</p>}
      <div className="module-form-actions">
        <button className="module-button" type="button" onClick={onCancel} disabled={isSubmitting}>Cancel</button>
        <button className="module-button module-button-primary" type="submit" disabled={isSubmitting || leaveTypes.length === 0}>
          {isSubmitting ? 'Submitting…' : 'Submit half-day request'}
        </button>
      </div>
    </form>
  )
}

export default function LeaveManagementPage({
  searchValue = '',
  accessToken,
  user,
}) {
  const isAdministrator = administratorRoles.has(user?.role?.key)
  const canManageLeavePolicies = user?.role?.permissions?.includes('leave:policies:manage')
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [requests, setRequests] = useState([])
  const [approvalQueue, setApprovalQueue] = useState([])
  const [balances, setBalances] = useState([])
  const [leaveTypes, setLeaveTypes] = useState([])
  const [policies, setPolicies] = useState([])
  const [holidays, setHolidays] = useState([])
  const [activeFilter, setActiveFilter] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isHalfDayModalOpen, setIsHalfDayModalOpen] = useState(false)
  const [formData, setFormData] = useState(() => createEmptyFormData())
  const [halfDayFormData, setHalfDayFormData] = useState(() => createEmptyFormData(true))
  const [decisionTarget, setDecisionTarget] = useState(null)
  const [decisionReason, setDecisionReason] = useState('')

  useEffect(() => {
    let active = true
    const year = indiaYear()
    const dataRequests = isAdministrator
      ? Promise.all([
        getLeaveRequests(accessToken),
        getLeaveApprovals(accessToken),
        getLeaveBalances(accessToken),
        getLeaveTypes(accessToken, true),
        getLeaveHolidays(accessToken, `${year}-01-01`, `${year}-12-31`),
        canManageLeavePolicies ? getLeavePolicies(accessToken) : Promise.resolve([]),
      ])
      : Promise.all([
        Promise.resolve([]),
        Promise.resolve([]),
        Promise.resolve([]),
        getLeaveTypes(accessToken),
        Promise.resolve([]),
        Promise.resolve([]),
      ])
    dataRequests.then(([nextRequests, nextApprovals, nextBalances, nextTypes, nextHolidays, nextPolicies]) => {
      if (!active) return
      setRequests(nextRequests)
      setApprovalQueue(nextApprovals)
      setBalances(nextBalances)
      setLeaveTypes(nextTypes)
      setHolidays(nextHolidays)
      setPolicies(nextPolicies)
    }).catch((error) => {
      if (active) setLoadError(error.message)
    }).finally(() => {
      if (active) setIsLoading(false)
    })

    return () => {
      active = false
    }
  }, [accessToken, canManageLeavePolicies, isAdministrator, refreshVersion])

  const visibleRequests = useMemo(() => {
    const byId = new Map(requests.map((request) => [request.id, request]))
    approvalQueue.forEach((request) => byId.set(request.id, request))
    const query = searchValue.trim().toLowerCase()

    return [...byId.values()].filter((request) => {
      const matchesStatus = !activeFilter || request.status === activeFilter
      const matchesSearch = !query
        || `${request.id} ${request.employee?.displayName ?? ''} ${request.employee?.department ?? ''} ${request.leaveType?.name ?? ''}`.toLowerCase().includes(query)
      return matchesStatus && matchesSearch
    })
  }, [activeFilter, approvalQueue, requests, searchValue])

  const counts = useMemo(() => ({
    pending: [...new Map([...requests, ...approvalQueue].map((request) => [request.id, request])).values()]
      .filter((request) => request.status === 'pending').length,
    approved: requests.filter((request) => request.status === 'approved').length,
    rejected: requests.filter((request) => request.status === 'rejected').length,
    onLeaveToday: new Set(requests
      .filter((request) => request.status === 'approved'
        && request.startDate <= indiaToday()
        && request.endDate >= indiaToday())
      .map((request) => request.employee?.id)
      .filter(Boolean)).size,
  }), [approvalQueue, requests])

  function refreshWorkspace() {
    setLoadError('')
    setIsLoading(true)
    setRefreshVersion((version) => version + 1)
  }

  function closeModal() {
    setIsModalOpen(false)
    setActionError('')
    setFormData(createEmptyFormData())
  }

  function closeHalfDayModal() {
    setIsHalfDayModalOpen(false)
    setActionError('')
    setHalfDayFormData(createEmptyFormData(true))
  }

  function updateFormData(field, value) {
    setFormData((current) => ({ ...current, [field]: value }))
  }

  function updateHalfDayFormData(field, value) {
    setHalfDayFormData((current) => ({ ...current, [field]: value }))
  }

  function openFullDayModal() {
    setFormData(createEmptyFormData())
    setActionError('')
    setIsModalOpen(true)
  }

  function openHalfDayModal() {
    setHalfDayFormData(createEmptyFormData(true))
    setActionError('')
    setIsHalfDayModalOpen(true)
  }

  async function submitRequest(event, isHalfDay = false) {
    event.preventDefault()
    setActionError('')
    setNotice('')
    setIsSubmitting(true)
    const requestData = isHalfDay ? halfDayFormData : formData
    try {
      await submitLeaveRequest(accessToken, {
        leaveTypeId: requestData.leaveTypeId,
        startDate: requestData.startDate,
        endDate: requestData.endDate,
        isHalfDay,
        ...(isHalfDay ? {
          halfDayDate: requestData.halfDayDate,
          halfDaySession: requestData.halfDaySession,
        } : {}),
        reason: requestData.reason,
        submissionKey: makeSubmissionKey(),
      })
      if (isHalfDay) {
        closeHalfDayModal()
      } else {
        closeModal()
      }
      setNotice('Leave request submitted for approval.')
      refreshWorkspace()
    } catch (error) {
      setActionError(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function approveRequest(request) {
    setActionError('')
    setNotice('')
    setIsSubmitting(true)
    try {
      await decideLeaveApproval(accessToken, request.approvalId, 'approved')
      setNotice('Leave request approved.')
      refreshWorkspace()
    } catch (error) {
      setActionError(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function rejectRequest(event) {
    event.preventDefault()
    if (!decisionTarget) return
    setActionError('')
    setNotice('')
    setIsSubmitting(true)
    try {
      await decideLeaveApproval(
        accessToken,
        decisionTarget.approvalId,
        'rejected',
        decisionReason,
      )
      setDecisionTarget(null)
      setDecisionReason('')
      setNotice('Leave request rejected.')
      refreshWorkspace()
    } catch (error) {
      setActionError(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function withdrawRequest(request) {
    const actionLabel = request.cancelActionLabel.toLowerCase()
    const actionResult = actionLabel === 'withdraw' ? 'withdrawn' : 'cancelled'
    if (!window.confirm(`${request.cancelActionLabel} the leave request for ${formatRange(request)}?`)) return
    setActionError('')
    setNotice('')
    setIsSubmitting(true)
    try {
      await cancelLeaveRequest(accessToken, request.id)
      setNotice(`Leave request ${actionResult}.`)
      refreshWorkspace()
    } catch (error) {
      setActionError(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="module-page">
      <div className="module-heading-row">
        <div>
          <p className="module-eyebrow">PEOPLE OPERATIONS</p>
          <h1>{isAdministrator ? 'Leave management' : 'Apply for leave'}</h1>
          <p>{isAdministrator ? 'Submit time off, track balances, and review approvals.' : 'Complete this form to submit a leave request for approval.'}</p>
        </div>
        {isAdministrator && <div className="module-actions">
          <button className="module-button" type="button" onClick={refreshWorkspace} disabled={isLoading}>
            <RefreshCw size={15} /> Refresh
          </button>
          <button
            className="module-button module-button-primary"
            type="button"
            onClick={openFullDayModal}
            disabled={leaveTypes.length === 0}
          >
            <Plus size={16} /> New request
          </button>
          <button
            className="module-button"
            type="button"
            onClick={openHalfDayModal}
            disabled={leaveTypes.length === 0}
          >
            <Plus size={16} /> Half-day request
          </button>
        </div>}
      </div>

      {loadError && <div className="module-alert module-alert-error" role="alert">{loadError}</div>}
      {actionError && !isModalOpen && !isHalfDayModalOpen && !decisionTarget && <div className="module-alert module-alert-error" role="alert">{actionError}</div>}
      {notice && <div className="module-alert module-alert-success" role="status">{notice}</div>}
      {!isLoading && !loadError && leaveTypes.length === 0 && (
        <div className="module-alert" role="status">
          Leave applications are not configured for this organization yet. Ask an administrator to activate a leave type and policy.
        </div>
      )}

      {!isAdministrator && leaveTypes.length > 0 && (
        <section className="module-panel" aria-label="Apply for leave">
          <div className="module-panel-heading">
            <div>
              <h2>Full-day leave request</h2>
              <p>Request dates and submission timestamps use India Standard Time (Asia/Kolkata).</p>
            </div>
            <button className="module-button" type="button" onClick={openHalfDayModal} disabled={leaveTypes.length === 0}>
              <Plus size={16} /> Apply for half day
            </button>
          </div>
          <LeaveApplicationForm
            actionError={actionError}
            formData={formData}
            isSubmitting={isSubmitting}
            leaveTypes={leaveTypes}
            onFormChange={updateFormData}
            onSubmit={(event) => submitRequest(event, false)}
          />
        </section>
      )}

      {isAdministrator && <>
      <section className="module-stats" aria-label="Leave request summary">
        <article className="module-stat-card">
          <span className="module-stat-icon module-stat-icon-orange"><Clock3 size={18} /></span>
          <p className="module-stat-label">Pending review</p>
          <div className="module-stat-value-row"><strong className="module-stat-value">{isLoading ? '—' : counts.pending}</strong><span className="module-stat-detail">Approval queue</span></div>
        </article>
        <article className="module-stat-card">
          <span className="module-stat-icon module-stat-icon-green"><CircleCheck size={18} /></span>
          <p className="module-stat-label">Approved</p>
          <div className="module-stat-value-row"><strong className="module-stat-value">{isLoading ? '—' : counts.approved}</strong><span className="module-stat-detail">Requests shown</span></div>
        </article>
        <article className="module-stat-card">
          <span className="module-stat-icon module-stat-icon-purple"><XCircle size={18} /></span>
          <p className="module-stat-label">Rejected</p>
          <div className="module-stat-value-row"><strong className="module-stat-value">{isLoading ? '—' : counts.rejected}</strong><span className="module-stat-detail">Requests shown</span></div>
        </article>
        <article className="module-stat-card">
          <span className="module-stat-icon module-stat-icon-blue"><CalendarDays size={18} /></span>
          <p className="module-stat-label">On leave today</p>
          <div className="module-stat-value-row"><strong className="module-stat-value">{isLoading ? '—' : counts.onLeaveToday}</strong><span className="module-stat-detail">Approved requests</span></div>
        </article>
      </section>

      <section className="module-panel leave-balances-panel" aria-label="Leave balances">
        <div className="module-panel-heading">
          <div>
            <h2>My leave balance</h2>
            <p>Balances are displayed in days. Pending requests are reserved.</p>
          </div>
        </div>
        {balances.length > 0 ? (
          <div className="leave-balance-grid">
            {balances.map((balance) => (
              <article className="leave-balance-card" key={balance.id}>
                <span>{balance.leaveType}</span>
                <strong>{formatDays(balance.availableHalfDayUnits)}</strong>
                <small>{formatDays(balance.pendingHalfDayUnits)} pending · {formatDays(balance.usedHalfDayUnits)} used</small>
                <small>{formatDate(balance.financialYearStart)} – {formatDate(balance.financialYearEnd)}</small>
              </article>
            ))}
          </div>
        ) : (
          <p className="leave-admin-help">
            {isLoading ? 'Loading leave balances…' : 'No paid leave balances are configured for your account yet.'}
          </p>
        )}
      </section>

      <section className="module-panel" aria-label="Leave requests">
        <div className="module-panel-heading">
          <div>
            <h2>Leave requests</h2>
            <p>{isAdministrator ? 'Organization requests and approvals assigned to you.' : 'Your requests and any approvals assigned to you.'}</p>
          </div>
          <span className="leave-period-label">{new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: leaveTimeZone }).format(new Date())} · IST</span>
        </div>
        <div className="module-tabs" role="tablist" aria-label="Filter leave requests">
          {filters.map((filter) => {
            const count = filter.status
              ? requests.filter((request) => request.status === filter.status).length
              : requests.length
            return (
              <button
                className={`module-tab ${activeFilter === filter.status ? 'module-tab-active' : ''}`}
                key={filter.label}
                type="button"
                role="tab"
                aria-selected={activeFilter === filter.status}
                onClick={() => setActiveFilter(filter.status)}
              >
                {filter.label}
                <span className="module-tab-count">{count}</span>
              </button>
            )
          })}
        </div>

        <div className="module-toolbar">
          <span className="module-result-count">{isLoading ? 'Loading requests…' : `${visibleRequests.length} requests`}</span>
          <span className="leave-search-hint">Search by employee, department, or leave type.</span>
        </div>

        <div className="module-table-wrap">
          <table className="module-table">
            <thead>
              <tr>
                <th>EMPLOYEE</th>
                <th>LEAVE TYPE</th>
                <th>DATES</th>
                <th>DURATION</th>
                <th>SUBMITTED</th>
                <th>STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {!isLoading && visibleRequests.map((request) => (
                <tr key={request.id}>
                  <td>
                    <div className="module-person">
                      <span className="module-person-avatar">
                        {(request.employee?.displayName ?? 'Employee').split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}
                      </span>
                      <span className="module-person-copy">
                        <strong>{request.employee?.displayName ?? 'Unknown employee'}</strong>
                        <small>{request.employee?.jobTitle ?? request.employee?.department ?? '—'}</small>
                      </span>
                    </div>
                  </td>
                  <td>{request.leaveType?.name ?? 'Unknown leave type'}</td>
                  <td>{formatRange(request)}{request.isHalfDay && <small className="module-secondary-line">{formatDate(request.halfDayDate)} · {request.halfDaySession?.replace('_', ' ')}</small>}</td>
                  <td>{formatDays(request.requestedHalfDayUnits)}</td>
                  <td>{submittedDate(request.submittedAt)}</td>
                  <td><span className={`module-status module-status-${statusClass(request.status)}`}>{request.status.replaceAll('_', ' ')}</span></td>
                  <td>
                    <div className="module-row-actions">
                      {request.canDecide && (
                        <>
                          <button
                            className="module-row-action module-row-action-approve"
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => approveRequest(request)}
                            aria-label={`Approve ${request.employee?.displayName ?? 'employee'} leave request`}
                          >
                            <Check size={13} /> Approve
                          </button>
                          <button
                            className="module-row-action module-row-action-decline"
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => {
                              setDecisionTarget(request)
                              setDecisionReason('')
                              setActionError('')
                            }}
                            aria-label={`Reject ${request.employee?.displayName ?? 'employee'} leave request`}
                          >
                            <X size={13} /> Reject
                          </button>
                        </>
                      )}
                                  {request.canCancel && (
                        <button
                          className="module-row-action"
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => withdrawRequest(request)}
                        >
                                      {request.cancelActionLabel}
                        </button>
                      )}
                      {!request.canDecide && !request.canCancel && <span className="leave-request-id">{request.id.slice(-8).toUpperCase()}</span>}
                    </div>
                  </td>
                </tr>
              ))}
              {!isLoading && visibleRequests.length === 0 && (
                <tr><td className="module-empty" colSpan="7">No leave requests match this filter.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {canManageLeavePolicies && (
        <LeaveAdminPanel
          accessToken={accessToken}
          leaveTypes={leaveTypes}
          policies={policies}
          holidays={holidays}
          onRefresh={refreshWorkspace}
        />
      )}
      </>}

      {isAdministrator && isModalOpen && (
        <div className="module-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !isSubmitting) closeModal()
        }}>
          <section className="module-modal" role="dialog" aria-modal="true" aria-labelledby="leave-form-title">
            <div className="module-modal-heading">
              <div>
                <h2 id="leave-form-title">New leave request</h2>
                <p>Choose your dates and provide a note for the reviewer. Request timestamps use India Standard Time (Asia/Kolkata).</p>
              </div>
              <button className="icon-button" type="button" aria-label="Close dialog" onClick={closeModal} disabled={isSubmitting}><X size={18} /></button>
            </div>
            <LeaveApplicationForm
              actionError={actionError}
              formData={formData}
              isSubmitting={isSubmitting}
              leaveTypes={leaveTypes}
              onCancel={closeModal}
              onFormChange={updateFormData}
              onSubmit={(event) => submitRequest(event, false)}
            />
          </section>
        </div>
      )}

      {isHalfDayModalOpen && (
        <div className="module-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !isSubmitting) closeHalfDayModal()
        }}>
          <section className="module-modal" role="dialog" aria-modal="true" aria-labelledby="half-day-form-title">
            <div className="module-modal-heading">
              <div>
                <h2 id="half-day-form-title">Half-day leave request</h2>
                <p>Submit a separate half-day request for today or tomorrow. Choose 0.5 or 1.5 working days.</p>
              </div>
              <button className="icon-button" type="button" aria-label="Close dialog" onClick={closeHalfDayModal} disabled={isSubmitting}><X size={18} /></button>
            </div>
            <HalfDayLeaveForm
              actionError={actionError}
              formData={halfDayFormData}
              isSubmitting={isSubmitting}
              leaveTypes={leaveTypes}
              onCancel={closeHalfDayModal}
              onFormChange={updateHalfDayFormData}
              onSubmit={(event) => submitRequest(event, true)}
            />
          </section>
        </div>
      )}

      {decisionTarget && (
        <div className="module-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !isSubmitting) setDecisionTarget(null)
        }}>
          <section className="module-modal" role="dialog" aria-modal="true" aria-labelledby="leave-decision-title">
            <div className="module-modal-heading">
              <div>
                <h2 id="leave-decision-title">Reject leave request</h2>
                <p>{decisionTarget.employee?.displayName} · {formatRange(decisionTarget)}</p>
              </div>
              <button className="icon-button" type="button" aria-label="Close dialog" onClick={() => setDecisionTarget(null)} disabled={isSubmitting}><X size={18} /></button>
            </div>
            <form className="module-form" onSubmit={rejectRequest}>
              <label>
                Reason for rejection
                <textarea required minLength="1" maxLength="2000" value={decisionReason} onChange={(event) => setDecisionReason(event.target.value)} />
              </label>
              {actionError && <p className="module-form-error" role="alert">{actionError}</p>}
              <div className="module-form-actions">
                <button className="module-button" type="button" onClick={() => setDecisionTarget(null)} disabled={isSubmitting}>Cancel</button>
                <button className="module-button module-button-primary" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving…' : 'Confirm rejection'}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  )
}
