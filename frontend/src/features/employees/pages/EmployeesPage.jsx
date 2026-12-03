import { useEffect, useState } from 'react'
import { CircleCheck, Search, UserRound, Users } from 'lucide-react'
import { getEmployees } from '../api/employeeApi.js'
import '../../shared/module-pages.css'

const pageSize = 50
const statusLabels = {
  active: 'Active',
  on_leave: 'On leave',
  terminated: 'Terminated',
}

function initials(name) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

function statusClass(status) {
  if (status === 'active') return 'approved'
  if (status === 'on_leave') return 'on-leave'
  return 'declined'
}

function formatHireDate(value) {
  const date = new Date(`${value.slice(0, 10)}T00:00:00`)
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date)
}

export default function EmployeesPage({ searchValue, accessToken }) {
  const [employees, setEmployees] = useState([])
  const [departments, setDepartments] = useState([])
  const [departmentFilter, setDepartmentFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [pageSelection, setPageSelection] = useState({ filterKey: '', page: 1 })
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 })
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadCount, setReloadCount] = useState(0)
  const filterKey = JSON.stringify([departmentFilter, searchValue, statusFilter])
  const page = pageSelection.filterKey === filterKey ? pageSelection.page : 1

  useEffect(() => {
    let isCurrent = true
    const timeoutId = window.setTimeout(async () => {
      setIsLoading(true)
      setError('')
      try {
        const result = await getEmployees(accessToken, {
          page,
          limit: pageSize,
          search: searchValue.trim(),
          department: departmentFilter,
          status: statusFilter,
        })
        if (!isCurrent) return
        setEmployees(result.employees)
        setDepartments(result.departments)
        setPagination(result.pagination)
      } catch (requestError) {
        if (isCurrent) setError(requestError.message)
      } finally {
        if (isCurrent) setIsLoading(false)
      }
    }, 120)

    return () => {
      isCurrent = false
      window.clearTimeout(timeoutId)
    }
  }, [accessToken, departmentFilter, page, reloadCount, searchValue, statusFilter])

  const activeCount = employees.filter((employee) => employee.employmentStatus === 'active').length
  const totalPages = Math.max(pagination.totalPages, 1)

  return (
    <section className="module-page">
      <div className="module-heading-row">
        <div>
          <p className="module-eyebrow">PEOPLE DIRECTORY</p>
          <h1>Employees</h1>
          <p>Employee records for your organization, including reporting relationships.</p>
        </div>
      </div>

      <section className="module-stats" aria-label="Employee summary">
        <article className="module-stat-card">
          <span className="module-stat-icon module-stat-icon-purple"><Users size={18} /></span>
          <p className="module-stat-label">Directory records</p>
          <div className="module-stat-value-row"><strong className="module-stat-value">{pagination.total}</strong><span className="module-stat-detail">Matching filters</span></div>
        </article>
        <article className="module-stat-card">
          <span className="module-stat-icon module-stat-icon-green"><CircleCheck size={18} /></span>
          <p className="module-stat-label">Active on this page</p>
          <div className="module-stat-value-row"><strong className="module-stat-value">{activeCount}</strong><span className="module-stat-detail">Of {employees.length} shown</span></div>
        </article>
        <article className="module-stat-card">
          <span className="module-stat-icon module-stat-icon-blue"><UserRound size={18} /></span>
          <p className="module-stat-label">Departments</p>
          <div className="module-stat-value-row"><strong className="module-stat-value">{departments.length}</strong><span className="module-stat-detail">In this organization</span></div>
        </article>
        <article className="module-stat-card">
          <span className="module-stat-icon module-stat-icon-orange"><Search size={18} /></span>
          <p className="module-stat-label">Current page</p>
          <div className="module-stat-value-row"><strong className="module-stat-value">{pagination.page}</strong><span className="module-stat-detail">Of {totalPages}</span></div>
        </article>
      </section>

      <section className="module-panel" aria-label="Employee directory">
        <div className="module-panel-heading">
          <div>
            <h2>All employee details</h2>
            <p>Search by name, employee number, email, department, or job title.</p>
          </div>
        </div>
        <div className="module-toolbar">
          <div className="module-filter-controls" aria-label="Employee directory filters">
            <select
              className="module-control"
              aria-label="Filter by department"
              value={departmentFilter}
              onChange={(event) => setDepartmentFilter(event.target.value)}
            >
              <option value="">All departments</option>
              {departments.map((department) => <option key={department} value={department}>{department}</option>)}
            </select>
            <select
              className="module-control"
              aria-label="Filter employees by status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">All statuses</option>
              {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <span className="module-result-count">{pagination.total} employees</span>
        </div>

        {error && (
          <div className="module-form-error" role="alert">
            <span>{error}</span>
            <button className="module-button" onClick={() => setReloadCount((count) => count + 1)}>Retry</button>
          </div>
        )}

        <div className="module-table-wrap">
          <table className="module-table">
            <thead>
              <tr>
                <th>EMPLOYEE</th>
                <th>EMPLOYEE ID</th>
                <th>WORK EMAIL</th>
                <th>DEPARTMENT</th>
                <th>JOB TITLE</th>
                <th>STATUS</th>
                <th>HIRE DATE</th>
                <th>MANAGER</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td className="module-empty" colSpan="8" role="status">Loading employee records…</td></tr>
              ) : employees.map((employee) => (
                <tr key={employee.id}>
                  <td>
                    <div className="module-person">
                      <span className="module-person-avatar">{initials(employee.displayName)}</span>
                      <span className="module-person-copy"><strong>{employee.displayName}</strong></span>
                    </div>
                  </td>
                  <td>{employee.employeeNumber}</td>
                  <td><a href={`mailto:${employee.workEmail}`}>{employee.workEmail}</a></td>
                  <td>{employee.department}</td>
                  <td>{employee.jobTitle}</td>
                  <td><span className={`module-status module-status-${statusClass(employee.employmentStatus)}`}>{statusLabels[employee.employmentStatus]}</span></td>
                  <td>{formatHireDate(employee.hireDate)}</td>
                  <td>{employee.manager?.displayName ?? '—'}</td>
                </tr>
              ))}
              {!isLoading && !error && employees.length === 0 && (
                <tr><td className="module-empty" colSpan="8">No employees match these filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="module-toolbar">
          <span className="module-result-count">Showing {employees.length} of {pagination.total} matching employees</span>
          <div className="module-filter-controls">
            <button className="module-button" disabled={isLoading || page <= 1} onClick={() => setPageSelection({ filterKey, page: page - 1 })}>Previous</button>
            <button className="module-button" disabled={isLoading || page >= totalPages} onClick={() => setPageSelection({ filterKey, page: page + 1 })}>Next</button>
          </div>
        </div>
      </section>
      <p className="module-data-note">Employee details are loaded from this organization’s database. Personal information not stored in the employee model is not displayed.</p>
    </section>
  )
}
