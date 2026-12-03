import { useEffect, useMemo, useState } from 'react'
import { Check, CircleCheck, Clock3, Download, Plus, Wallet, X } from 'lucide-react'
import '../../shared/module-pages.css'

const initialRuns = [
  { id: 'PR-2026-11', period: 'November 2026', payDate: 'Nov 30, 2026', employees: 1284, grossPay: '$4,862,400', status: 'Approved' },
  { id: 'PR-2026-10', period: 'October 2026', payDate: 'Oct 30, 2026', employees: 1276, grossPay: '$4,819,200', status: 'Paid' },
  { id: 'PR-2026-09', period: 'September 2026', payDate: 'Sep 30, 2026', employees: 1268, grossPay: '$4,784,800', status: 'Paid' },
  { id: 'PR-2026-08', period: 'August 2026', payDate: 'Aug 31, 2026', employees: 1259, grossPay: '$4,741,300', status: 'Paid' },
]

function statusClass(status) {
  if (status === 'Paid' || status === 'Approved') return 'approved'
  if (status === 'Processing') return 'on-leave'
  return 'pending'
}

function formatMonth(value) {
  if (!value) return ''
  const [year, month] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, 1))
}

function formatDate(value) {
  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(year, month - 1, day))
}

function exportRuns(runs) {
  const rows = [
    ['Run ID', 'Pay period', 'Pay date', 'Employees', 'Gross pay', 'Status'],
    ...runs.map((run) => [run.id, run.period, run.payDate, run.employees, run.grossPay, run.status]),
  ]
  const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'rmcs-payroll-runs.csv'
  link.click()
  URL.revokeObjectURL(url)
}

export default function PayrollPage({ searchValue }) {
  const [runs, setRuns] = useState(initialRuns)
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [formData, setFormData] = useState({ period: '', payDate: '' })
  const [formError, setFormError] = useState('')
  const [toast, setToast] = useState('')

  const filteredRuns = useMemo(() => {
    const query = searchValue.trim().toLowerCase()
    return runs.filter((run) => {
      const matchesSearch = !query
        || `${run.id} ${run.period} ${run.status}`.toLowerCase().includes(query)
      const matchesStatus = statusFilter === 'All statuses' || run.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [runs, searchValue, statusFilter])

  useEffect(() => {
    if (!toast) return undefined
    const timeoutId = window.setTimeout(() => setToast(''), 2600)
    return () => window.clearTimeout(timeoutId)
  }, [toast])

  function closeModal() {
    setIsModalOpen(false)
    setFormError('')
  }

  function createRun(event) {
    event.preventDefault()
    const duplicate = runs.some((run) => run.period.toLowerCase() === formatMonth(formData.period).toLowerCase())
    if (duplicate) {
      setFormError('A payroll run already exists for this period.')
      return
    }

    const run = {
      id: `PR-${formData.period}`,
      period: formatMonth(formData.period),
      payDate: formatDate(formData.payDate),
      employees: 1284,
      grossPay: '$4,862,400',
      status: 'Draft',
    }
    setRuns((current) => [run, ...current])
    setFormData({ period: '', payDate: '' })
    setStatusFilter('All statuses')
    closeModal()
    setToast('Payroll run created as a draft for review.')
  }

  function updateRun(run, status) {
    setRuns((current) => current.map((item) => item.id === run.id ? { ...item, status } : item))
    setToast(`${run.period} payroll marked ${status.toLowerCase()}.`)
  }

  const readyCount = runs.filter((run) => run.status === 'Draft' || run.status === 'Ready for review').length
  const paidCount = runs.filter((run) => run.status === 'Paid').length

  return (
    <section className="module-page">
      <div className="module-heading-row">
        <div>
          <p className="module-eyebrow">PAY & BENEFITS</p>
          <h1>Payroll</h1>
          <p>Review sample payroll runs and their approval status.</p>
        </div>
        <div className="module-actions">
          <button className="module-button" onClick={() => exportRuns(filteredRuns)}><Download size={16} /> Export</button>
          <button className="module-button module-button-primary" onClick={() => setIsModalOpen(true)}><Plus size={16} /> Create run</button>
        </div>
      </div>

      <section className="module-stats" aria-label="Payroll summary">
        <article className="module-stat-card">
          <span className="module-stat-icon module-stat-icon-purple"><Wallet size={18} /></span>
          <p className="module-stat-label">Sample gross payroll</p>
          <div className="module-stat-value-row"><strong className="module-stat-value">$4.86m</strong><span className="module-stat-detail">Latest run</span></div>
        </article>
        <article className="module-stat-card">
          <span className="module-stat-icon module-stat-icon-orange"><Clock3 size={18} /></span>
          <p className="module-stat-label">Needs review</p>
          <div className="module-stat-value-row"><strong className="module-stat-value">{readyCount}</strong><span className="module-stat-detail">Draft runs</span></div>
        </article>
        <article className="module-stat-card">
          <span className="module-stat-icon module-stat-icon-blue"><Wallet size={18} /></span>
          <p className="module-stat-label">Employees covered</p>
          <div className="module-stat-value-row"><strong className="module-stat-value">1,284</strong><span className="module-stat-detail">Sample workforce</span></div>
        </article>
        <article className="module-stat-card">
          <span className="module-stat-icon module-stat-icon-green"><CircleCheck size={18} /></span>
          <p className="module-stat-label">Completed runs</p>
          <div className="module-stat-value-row"><strong className="module-stat-value">{paidCount}</strong><span className="module-stat-detail">In this sample</span></div>
        </article>
      </section>

      <section className="module-panel" aria-label="Payroll run history">
        <div className="module-panel-heading">
          <div><h2>Payroll runs</h2><p>Approve drafts and track completed sample periods.</p></div>
          <span className="leave-period-label">USD · Monthly</span>
        </div>
        <div className="module-toolbar">
          <span className="module-result-count">{filteredRuns.length} payroll runs</span>
          <div className="module-filter-controls">
            <select className="module-control" aria-label="Filter payroll runs by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option>All statuses</option><option>Draft</option><option>Approved</option><option>Paid</option>
            </select>
          </div>
        </div>
        <div className="module-table-wrap">
          <table className="module-table">
            <thead><tr><th>RUN</th><th>PAY DATE</th><th>EMPLOYEES</th><th>GROSS PAY</th><th>STATUS</th><th>ACTION</th></tr></thead>
            <tbody>
              {filteredRuns.map((run) => (
                <tr key={run.id}>
                  <td><span className="module-person-copy"><strong>{run.period}</strong><small>{run.id}</small></span></td>
                  <td>{run.payDate}</td>
                  <td>{run.employees.toLocaleString('en-US')}</td>
                  <td className="module-amount">{run.grossPay}</td>
                  <td><span className={`module-status module-status-${statusClass(run.status)}`}>{run.status}</span></td>
                  <td>
                    {run.status === 'Draft' || run.status === 'Ready for review'
                      ? <button className="module-row-action module-row-action-approve" onClick={() => updateRun(run, 'Approved')}>Approve <Check size={13} /></button>
                      : run.status === 'Approved'
                        ? <button className="module-row-action module-row-action-approve" onClick={() => updateRun(run, 'Paid')}>Mark paid <Check size={13} /></button>
                        : <span className="module-data-note-inline">Complete</span>}
                  </td>
                </tr>
              ))}
              {filteredRuns.length === 0 && <tr><td className="module-empty" colSpan="6">No payroll runs match these filters.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <p className="module-data-note">Sample payroll figures only · Demo actions reset on reload and never transfer real payments.</p>

      {isModalOpen && (
        <div className="module-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeModal()
        }}>
          <section className="module-modal" role="dialog" aria-modal="true" aria-labelledby="payroll-form-title">
            <div className="module-modal-heading">
              <div><h2 id="payroll-form-title">Create payroll run</h2><p>Set up a sample run for review.</p></div>
              <button className="icon-button" aria-label="Close dialog" onClick={closeModal}><X size={18} /></button>
            </div>
            <form className="module-form" onSubmit={createRun}>
              <label>Pay period<input required type="month" value={formData.period} onChange={(event) => setFormData({ ...formData, period: event.target.value })} /></label>
              <label>Pay date<input required type="date" value={formData.payDate} onChange={(event) => setFormData({ ...formData, payDate: event.target.value })} /></label>
              {formError && <p className="module-form-error" role="alert">{formError}</p>}
              <div className="module-form-actions">
                <button className="module-button" type="button" onClick={closeModal}>Cancel</button>
                <button className="module-button module-button-primary" type="submit">Create draft</button>
              </div>
            </form>
          </section>
        </div>
      )}
      {toast && <div className="module-toast" role="status"><CircleCheck size={16} />{toast}</div>}
    </section>
  )
}
