import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api'
import {
  Users,
  Shield,
  UserCheck,
  AlertCircle,
  Bell,
  FileText,
  ArrowRight,
  Loader,
} from 'lucide-react'
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'

const ACTIVITY_ICONS: Record<string, any> = {
  employee_added: Users,
  dependent_added: UserCheck,
  dependent_pending: AlertCircle,
  policy_assigned: Shield,
}

function timeAgo(iso: string) {
  const ms = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(ms / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins} min${mins > 1 ? 's' : ''} ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`
  const days = Math.floor(hours / 24)
  return `${days} day${days > 1 ? 's' : ''} ago`
}

export default function HRDashboard() {
  const navigate = useNavigate()
  const [employees, setEmployees] = useState<any[]>([])
  const [policies, setPolicies] = useState<any[]>([])
  const [dependents, setDependents] = useState<any[]>([])
  const [pendingCount, setPendingCount] = useState(0)
  const [activity, setActivity] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    try {
      setLoading(true)
      setError(null)

      const [empRes, polRes, depRes, pendingRes, activityRes] = await Promise.all([
        api.hrListEmployees().catch((err) => { console.error('Failed to load employees:', err); return [] }),
        api.getPolicies().catch((err) => { console.error('Failed to load policies:', err); return [] }),
        api.getDependents().catch((err) => { console.error('Failed to load dependents:', err); return [] }),
        api.getPendingDependents().catch((err) => { console.error('Failed to load pending requests:', err); return [] }),
        api.getRecentActivity().catch((err) => { console.error('Failed to load activity:', err); return [] }),
      ])

      setEmployees(Array.isArray(empRes) ? empRes : empRes?.data || [])
      setPolicies(Array.isArray(polRes) ? polRes : polRes?.data || [])
      setDependents(Array.isArray(depRes) ? depRes : depRes?.data || [])
      setPendingCount(Array.isArray(pendingRes) ? pendingRes.length : 0)
      setActivity(Array.isArray(activityRes) ? activityRes : [])
    } catch (error) {
      console.error('Error loading dashboard data:', error)
      setError('Failed to load dashboard data. Please try refreshing the page.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  // Calculate metrics from real data
  const totalEmployees = employees.length
  const activePolicies = policies.length

  // Enrolled members = count of dependents with an approved policy assignment
  const enrolledMembers = dependents.filter(d => d.policyId && d.status !== 'REJECTED').length

  // Pending actions = dependent enrollment/policy requests actually awaiting HR review
  const pendingActions = pendingCount

  // Policy distribution — real counts of how many employees are on each policy,
  // built from each employee's actual EmployeePolicy assignments.
  const policyDistribution = (() => {
    const counts = new Map<string, number>()
    let unassigned = 0
    for (const emp of employees) {
      const assigned = Array.isArray(emp.policies) ? emp.policies : []
      if (assigned.length === 0) {
        unassigned++
        continue
      }
      for (const ep of assigned) {
        const name = ep.policy?.name || 'Unknown Policy'
        counts.set(name, (counts.get(name) || 0) + 1)
      }
    }
    const entries = Array.from(counts.entries()).map(([name, value]) => ({ name, value }))
    if (unassigned > 0) entries.push({ name: 'Unassigned', value: unassigned })
    return entries.length > 0 ? entries : [{ name: 'No employees yet', value: 1 }]
  })()

  // Monthly employee enrollment trend — real counts of employees whose
  // record was created in each of the last 6 months.
  const monthlyData = (() => {
    const now = new Date()
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1)
      return { key: `${d.getFullYear()}-${d.getMonth()}`, month: d.toLocaleDateString('en-US', { month: 'short' }) }
    })
    const counts = new Map(months.map(m => [m.key, 0]))
    for (const emp of employees) {
      if (!emp.createdAt) continue
      const d = new Date(emp.createdAt)
      const key = `${d.getFullYear()}-${d.getMonth()}`
      if (counts.has(key)) counts.set(key, (counts.get(key) || 0) + 1)
    }
    return months.map(m => ({ month: m.month, enrollments: counts.get(m.key) || 0 }))
  })()

  const COLORS = ['#0f6b5c', '#0e4a72', '#e0a94e', '#94a3b8', '#a8371f']

  if (loading) {
    return (
        <div className="flex items-center justify-center h-screen">
          <div className="text-center">
            <Loader className="w-12 h-12 animate-spin mx-auto mb-4 text-blue-600" />
            <p className="text-slate-600">Loading dashboard...</p>
          </div>
        </div>
    )
  }

  return (
      <div className="hr-dashboard-container">
        {error && (
          <div className="mx-6 mt-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
            {error}
          </div>
        )}
        {/* Header */}
        <div className="dashboard-header">
          <div className="header-gradient">
            <div className="header-content">
              <div className="header-left">
                <h1 className="header-title">HR Dashboard</h1>
                <p className="header-subtitle">Overview of employees and insurance activity</p>
              </div>
              <div className="header-actions">
                <button className="action-btn">
                  <FileText size={18} />
                  <span>Reports</span>
                </button>
                <button className="action-btn notification-btn" onClick={() => navigate('/management/pending-requests')}>
                  <Bell size={18} />
                  {pendingCount > 0 && <span className="badge">{pendingCount}</span>}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="kpi-cards-grid">
          {/* Total Employees */}
          <div
            className="kpi-card cursor-pointer hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1"
            onClick={() => navigate('/management/employees-overview')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && navigate('/management/employees-overview')}
          >
            <div className="kpi-icon employees-icon">
              <Users size={24} />
            </div>
            <div className="kpi-content">
              <div className="kpi-value">{totalEmployees}</div>
              <div className="kpi-label">Total Employees</div>
            </div>
            <div className="kpi-trend">
              <ArrowRight size={16} className="inline" /> Manage
            </div>
          </div>

          {/* Active Policies */}
          <div
            className="kpi-card cursor-pointer hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1"
            onClick={() => navigate('/management/policies')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && navigate('/management/policies')}
          >
            <div className="kpi-icon policies-icon">
              <Shield size={24} />
            </div>
            <div className="kpi-content">
              <div className="kpi-value">{activePolicies}</div>
              <div className="kpi-label">Active Policies</div>
            </div>
            <div className="kpi-trend">
              <ArrowRight size={16} className="inline" /> View
            </div>
          </div>

          {/* Enrolled Members */}
          <div
            className="kpi-card cursor-pointer hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1"
            onClick={() => navigate('/management/members')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && navigate('/management/members')}
          >
            <div className="kpi-icon members-icon">
              <UserCheck size={24} />
            </div>
            <div className="kpi-content">
              <div className="kpi-value">{enrolledMembers}</div>
              <div className="kpi-label">Insurance Members</div>
            </div>
            <div className="kpi-trend">
              <ArrowRight size={16} className="inline" /> Manage
            </div>
          </div>

          {/* Pending Actions */}
          <div
            className="kpi-card cursor-pointer hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1"
            onClick={() => navigate('/management/pending-requests')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && navigate('/management/pending-requests')}
          >
            <div className="kpi-icon pending-icon">
              <AlertCircle size={24} />
            </div>
            <div className="kpi-content">
              <div className="kpi-value">{pendingActions}</div>
              <div className="kpi-label">Pending Actions</div>
            </div>
            <div className="kpi-trend warning">
              <ArrowRight size={16} className="inline" /> Review
            </div>
          </div>
        </div>

        {/* Charts Section */}
        <div className="charts-section">
          {/* Department Distribution Pie Chart */}
          <div className="chart-card">
            <div className="chart-header">
              <h3>Employees by Policy</h3>
              <p className="chart-subtitle">Real enrollment split across active policies</p>
            </div>
            <div className="chart-container">
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={policyDistribution}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, value }) => `${name}: ${value}`}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {policyDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => `${value} employees`} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Monthly Enrollments Bar Chart */}
          <div className="chart-card">
            <div className="chart-header">
              <h3>Monthly Employee Growth</h3>
              <p className="chart-subtitle">New employees added over the last 6 months</p>
            </div>
            <div className="chart-container">
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" />
                  <XAxis dataKey="month" stroke="#64748b" />
                  <YAxis stroke="#64748b" />
                  <Tooltip
                    contentStyle={{
                      background: '#fff',
                      border: '1px solid #e2e8f0',
                      borderRadius: '8px',
                    }}
                  />
                  <Bar dataKey="enrollments" fill="#0e4a72" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Recent Activity Section */}
        <div className="recent-activity-section">
          <div className="activity-header">
            <h3>Recent Activity</h3>
          </div>

          {activity.length === 0 ? (
            <p style={{ color: '#64748b', padding: '16px 0' }}>No recent activity yet.</p>
          ) : (
            <div className="activity-timeline">
              {activity.map((item, index) => {
                const IconComponent = ACTIVITY_ICONS[item.type] || FileText
                return (
                  <div key={item.id} className="activity-item">
                    <div className="activity-indicator">
                      <div className="activity-dot"></div>
                      {index < activity.length - 1 && <div className="activity-line"></div>}
                    </div>
                    <div className="activity-content">
                      <div className="activity-header-row">
                        <div className="activity-icon-wrapper">
                          <IconComponent size={16} />
                        </div>
                        <div className="activity-info">
                          <p className="activity-description">{item.description}</p>
                        </div>
                      </div>
                      <div className="activity-timestamp">{timeAgo(item.timestamp)}</div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
  )
}
