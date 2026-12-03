import { ArrowUpRight, ChevronDown } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const headcountData = [
  { month: 'Jun', employees: 1068 },
  { month: 'Jul', employees: 1095 },
  { month: 'Aug', employees: 1110 },
  { month: 'Sep', employees: 1158 },
  { month: 'Oct', employees: 1202 },
  { month: 'Nov', employees: 1284 },
]

const departments = [
  { name: 'Engineering', value: 38, color: '#6558e8' },
  { name: 'Product & Design', value: 24, color: '#8b7df4' },
  { name: 'Sales & Marketing', value: 21, color: '#b5aaf9' },
  { name: 'People & Operations', value: 17, color: '#ded9ff' },
]

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) {
    return null
  }

  return (
    <div className="chart-tooltip">
      <strong>{label} 2026</strong>
      <span>{payload[0].value.toLocaleString()} employees</span>
    </div>
  )
}

function HeadcountChart() {
  return (
    <article className="panel headcount-panel">
      <div className="panel-heading">
        <div>
          <h2>Workforce overview</h2>
          <p>Track your team&apos;s growth over time</p>
        </div>
        <button className="select-button">
          Last 6 months <ChevronDown size={15} />
        </button>
      </div>
      <div className="chart-summary">
        <strong>1,284</strong>
        <span className="chart-summary-label">Total employees</span>
        <span className="chart-summary-change"><ArrowUpRight size={14} /> 8.2%</span>
      </div>
      <div className="headcount-chart" role="img" aria-label="Employee headcount has increased from 1,068 in June to 1,284 in November">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={headcountData} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="headcountFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7769ec" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#7769ec" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="#edf0f5" strokeDasharray="4 5" />
            <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#8b91a1', fontSize: 12 }} dy={12} />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#a0a5b2', fontSize: 11 }}
              domain={[1000, 1300]}
              ticks={[1000, 1100, 1200, 1300]}
              tickFormatter={(value) => `${value / 1000}k`}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#c9c4fa', strokeDasharray: '4 4' }} />
            <Area
              type="monotone"
              dataKey="employees"
              stroke="#7163e9"
              strokeWidth={2.5}
              fill="url(#headcountFill)"
              activeDot={{ r: 5, fill: '#7163e9', stroke: '#fff', strokeWidth: 3 }}
              dot={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="chart-footer">
        <span className="legend-dot" />
        <span>Active employees</span>
        <span className="chart-footer-note">Updated just now</span>
      </div>
    </article>
  )
}

function DepartmentPanel() {
  return (
    <article className="panel department-panel">
      <div className="panel-heading">
        <div>
          <h2>Team distribution</h2>
          <p>People across departments</p>
        </div>
        <button className="icon-button panel-more" aria-label="More team distribution options">
          <span className="more-dots">···</span>
        </button>
      </div>
      <div className="department-chart-wrap">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={departments}
              dataKey="value"
              nameKey="name"
              innerRadius={55}
              outerRadius={76}
              paddingAngle={3}
              stroke="none"
            >
              {departments.map((department) => (
                <Cell key={department.name} fill={department.color} />
              ))}
            </Pie>
            <Tooltip formatter={(value) => [`${value}%`, 'Team']} />
          </PieChart>
        </ResponsiveContainer>
        <div className="department-chart-center">
          <strong>1,284</strong>
          <span>People</span>
        </div>
      </div>
      <div className="department-legend">
        {departments.map((department) => (
          <div className="department-legend-item" key={department.name}>
            <span className="department-color" style={{ backgroundColor: department.color }} />
            <span>{department.name}</span>
            <strong>{department.value}%</strong>
          </div>
        ))}
      </div>
    </article>
  )
}

export default function DashboardCharts() {
  return (
    <section className="dashboard-grid dashboard-grid-top" aria-label="Workforce analytics">
      <HeadcountChart />
      <DepartmentPanel />
    </section>
  )
}
