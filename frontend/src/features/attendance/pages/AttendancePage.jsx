import { useMemo, useState } from 'react'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock3,
  Download,
  UserRoundX,
} from 'lucide-react'
import '../../shared/module-pages.css'

const sampleAttendance = [
  { name: 'Sofia Martinez', role: 'Product Designer', department: 'Product & Design', initials: 'SM', checkIn: '08:53 AM', checkOut: '05:36 PM', hours: '8h 43m', status: 'Present' },
  { name: 'Ethan Chen', role: 'Software Engineer', department: 'Engineering', initials: 'EC', checkIn: '09:18 AM', checkOut: '—', hours: 'In progress', status: 'Late' },
  { name: 'Amara Okafor', role: 'People Partner', department: 'People & Operations', initials: 'AO', checkIn: '—', checkOut: '—', hours: '—', status: 'On leave' },
  { name: 'Lucas Bernard', role: 'Account Executive', department: 'Sales & Marketing', initials: 'LB', checkIn: '08:42 AM', checkOut: '05:29 PM', hours: '8h 47m', status: 'Present' },
  { name: 'Priya Sharma', role: 'Data Analyst', department: 'Engineering', initials: 'PS', checkIn: '09:26 AM', checkOut: '—', hours: 'In progress', status: 'Late' },
  { name: 'Oliver James', role: 'Product Manager', department: 'Product & Design', initials: 'OJ', checkIn: '—', checkOut: '—', hours: '—', status: 'Absent' },
  { name: 'Grace Kim', role: 'People Operations Lead', department: 'People & Operations', initials: 'GK', checkIn: '08:47 AM', checkOut: '05:31 PM', hours: '8h 44m', status: 'Present' },
  { name: 'Daniel Costa', role: 'Marketing Manager', department: 'Sales & Marketing', initials: 'DC', checkIn: '08:58 AM', checkOut: '05:40 PM', hours: '8h 42m', status: 'Present' },
]

const attendanceMetrics = [
  { label: 'Present today', value: '1,243', detail: '96.8% of workforce', icon: CircleCheck, tone: 'green' },
  { label: 'Late arrivals', value: '28', detail: '2.1% of workforce', icon: Clock3, tone: 'orange' },
  { label: 'Absent', value: '13', detail: '0.9% of workforce', icon: UserRoundX, tone: 'purple' },
  { label: 'On leave', value: '18', detail: 'Approved time off', icon: CalendarDays, tone: 'blue' },
]

function formatDate(date) {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}

function saveCsv(records) {
  const rows = [
    ['Employee', 'Department', 'Check-in', 'Check-out', 'Hours', 'Status'],
    ...records.map((record) => [
      record.name,
      record.department,
      record.checkIn,
      record.checkOut,
      record.hours,
      record.status,
    ]),
  ]
  const csv = rows
    .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(','))
    .join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'rmcs-attendance.csv'
  link.click()
  URL.revokeObjectURL(url)
}

function statusClass(status) {
  return status.toLowerCase().replaceAll(' ', '-')
}

export default function AttendancePage({ searchValue }) {
  const [selectedDate, setSelectedDate] = useState(() => new Date())
  const [statusFilter, setStatusFilter] = useState('All statuses')

  const filteredAttendance = useMemo(() => {
    const query = searchValue.trim().toLowerCase()

    return sampleAttendance.filter((record) => {
      const matchesSearch = !query
        || `${record.name} ${record.role} ${record.department}`.toLowerCase().includes(query)
      const matchesStatus = statusFilter === 'All statuses' || record.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [searchValue, statusFilter])

  function moveDate(days) {
    setSelectedDate((currentDate) => {
      const nextDate = new Date(currentDate)
      nextDate.setDate(nextDate.getDate() + days)
      return nextDate
    })
  }

  return (
    <section className="module-page">
      <div className="module-heading-row">
        <div>
          <p className="module-eyebrow">{formatDate(selectedDate)}</p>
          <h1>Attendance</h1>
          <p>Monitor daily attendance and keep track of your team&apos;s time.</p>
        </div>
        <div className="module-actions">
          <button className="module-button" onClick={() => saveCsv(filteredAttendance)}>
            <Download size={16} /> Export
          </button>
        </div>
      </div>

      <section className="module-stats" aria-label="Attendance summary">
        {attendanceMetrics.map((metric) => {
          const Icon = metric.icon
          return (
            <article className="module-stat-card" key={metric.label}>
              <span className={`module-stat-icon module-stat-icon-${metric.tone}`}><Icon size={18} /></span>
              <p className="module-stat-label">{metric.label}</p>
              <div className="module-stat-value-row">
                <strong className="module-stat-value">{metric.value}</strong>
                <span className="module-stat-detail">{metric.detail}</span>
              </div>
            </article>
          )
        })}
      </section>

      <section className="module-panel" aria-label="Daily attendance records">
        <div className="module-panel-heading">
          <div>
            <h2>Daily attendance</h2>
            <p>Review check-in times and attendance status.</p>
          </div>
          <div className="module-date-switcher">
            <button className="module-button" aria-label="Previous day" onClick={() => moveDate(-1)}>
              <ChevronLeft size={17} />
            </button>
            <span>{new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(selectedDate)}</span>
            <button className="module-button" aria-label="Next day" onClick={() => moveDate(1)}>
              <ChevronRight size={17} />
            </button>
            <button className="module-button module-today-button" onClick={() => setSelectedDate(new Date())}>Today</button>
          </div>
        </div>

        <div className="module-toolbar">
          <span className="module-result-count">{filteredAttendance.length} team members</span>
          <div className="module-filter-controls">
            <select
              className="module-control"
              aria-label="Filter by attendance status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option>All statuses</option>
              <option>Present</option>
              <option>Late</option>
              <option>On leave</option>
              <option>Absent</option>
            </select>
          </div>
        </div>

        <div className="module-table-wrap">
          <table className="module-table">
            <thead>
              <tr>
                <th>EMPLOYEE</th>
                <th>DEPARTMENT</th>
                <th>CHECK-IN</th>
                <th>CHECK-OUT</th>
                <th>HOURS</th>
                <th>STATUS</th>
              </tr>
            </thead>
            <tbody>
              {filteredAttendance.map((record) => (
                <tr key={record.name}>
                  <td>
                    <div className="module-person">
                      <span className="module-person-avatar">{record.initials}</span>
                      <span className="module-person-copy">
                        <strong>{record.name}</strong>
                        <small>{record.role}</small>
                      </span>
                    </div>
                  </td>
                  <td>{record.department}</td>
                  <td>{record.checkIn}</td>
                  <td>{record.checkOut}</td>
                  <td>{record.hours}</td>
                  <td><span className={`module-status module-status-${statusClass(record.status)}`}>{record.status}</span></td>
                </tr>
              ))}
              {filteredAttendance.length === 0 && (
                <tr>
                  <td className="module-empty" colSpan="6">No attendance records match these filters.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <p className="module-data-note">Sample attendance data · No backend connection is configured yet.</p>
    </section>
  )
}
