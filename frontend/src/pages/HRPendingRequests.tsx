import { useState, useEffect } from 'react'
import { Check, X, Clock, AlertCircle, Loader, Heart } from 'lucide-react'
import api from '../api'

interface PendingDependent {
  id: number
  name: string
  relation: string
  dob?: string
  gender?: string
  policyId?: number | null
  policy?: { id: number; name: string; policyNumber: string } | null
  employeeId: number
  employee?: { user?: { name: string; email: string } }
  createdAt: string
}

export default function HRPendingRequests() {
  const [requests, setRequests] = useState<PendingDependent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedForApproval, setSelectedForApproval] = useState<Set<number>>(new Set())
  const [rejectingId, setRejectingId] = useState<number | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)

  async function loadPendingRequests() {
    try {
      setLoading(true)
      setError(null)
      const res = await api.getPendingDependents()
      setRequests(Array.isArray(res) ? res : [])
    } catch (err: any) {
      console.error('Error loading pending requests:', err)
      setError(err.message || 'Failed to load pending requests')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadPendingRequests()
  }, [])

  const toggleSelectRequest = (id: number) => {
    const newSelected = new Set(selectedForApproval)
    if (newSelected.has(id)) newSelected.delete(id)
    else newSelected.add(id)
    setSelectedForApproval(newSelected)
  }

  async function approveOne(id: number) {
    await api.setDependentStatus(id, 'APPROVED')
    setRequests(prev => prev.filter(r => r.id !== id))
    setSelectedForApproval(prev => { const s = new Set(prev); s.delete(id); return s })
  }

  const handleApproveRequest = async (id: number) => {
    try {
      setIsProcessing(true)
      await approveOne(id)
    } catch (err: any) {
      setError(err.message || 'Failed to approve request')
    } finally {
      setIsProcessing(false)
    }
  }

  const approveAllSelected = async () => {
    try {
      setIsProcessing(true)
      for (const id of Array.from(selectedForApproval)) {
        await approveOne(id)
      }
    } catch (err: any) {
      setError(`Error approving requests: ${err.message}`)
    } finally {
      setIsProcessing(false)
    }
  }

  const handleRejectRequest = async (id: number) => {
    if (!rejectReason.trim()) {
      setError('Please provide a rejection reason')
      return
    }
    try {
      setIsProcessing(true)
      await api.setDependentStatus(id, 'REJECTED', rejectReason)
      setRequests(prev => prev.filter(r => r.id !== id))
      setSelectedForApproval(prev => { const s = new Set(prev); s.delete(id); return s })
      setRejectingId(null)
      setRejectReason('')
    } catch (err: any) {
      setError(err.message || 'Failed to reject request')
    } finally {
      setIsProcessing(false)
    }
  }

  const getDaysAgo = (dateStr: string) => {
    const date = new Date(dateStr)
    const now = new Date()
    const days = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24))
    return days <= 0 ? 'Today' : `${days} day${days > 1 ? 's' : ''} ago`
  }

  return (
    <div style={{ backgroundColor: '#f8fafc', minHeight: '100vh' }}>
      <div style={{
        background: 'linear-gradient(135deg, var(--primary, #0f3d5c) 0%, var(--primary-dark, #0a2a40) 100%)',
        color: '#fff',
        padding: '32px 24px'
      }}>
        <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
          <h1 style={{ fontSize: '32px', fontWeight: '700', margin: '0 0 8px 0' }}>Pending Requests</h1>
          <p style={{ fontSize: '16px', opacity: 0.9, margin: 0 }}>
            Dependents awaiting HR review, and policy requests employees have submitted for their dependents
          </p>
        </div>
      </div>

      <div style={{ maxWidth: '1400px', margin: '0 auto', padding: '32px 24px' }}>
        {error && (
          <div style={{
            backgroundColor: '#fee2e2', border: '1px solid #fecaca', color: '#991b1b',
            padding: '16px', borderRadius: '8px', marginBottom: '24px'
          }}>
            {error}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '32px' }}>
          <div style={{ backgroundColor: '#fff', borderRadius: '12px', padding: '20px', border: '1px solid #e5e7eb', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
              <Clock size={20} style={{ color: '#f59e0b' }} />
              <span style={{ fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>Total Pending</span>
            </div>
            <p style={{ fontSize: '28px', fontWeight: '700', color: '#111827', margin: 0 }}>{loading ? '—' : requests.length}</p>
          </div>
        </div>

        {selectedForApproval.size > 0 && (
          <div style={{ marginBottom: '16px' }}>
            <button
              onClick={approveAllSelected}
              disabled={isProcessing}
              style={{
                padding: '8px 16px', backgroundColor: '#10b981', color: '#fff', border: 'none',
                borderRadius: '8px', fontSize: '14px', fontWeight: '600',
                cursor: isProcessing ? 'not-allowed' : 'pointer', opacity: isProcessing ? 0.5 : 1
              }}
            >
              {isProcessing ? 'Processing...' : `Approve All (${selectedForApproval.size})`}
            </button>
          </div>
        )}

        <div style={{ backgroundColor: '#fff', borderRadius: '12px', border: '1px solid #e5e7eb', overflow: 'hidden' }}>
          {loading ? (
            <div style={{ padding: '48px 24px', textAlign: 'center' }}>
              <Loader size={32} className="animate-spin" style={{ margin: '0 auto 16px', color: '#9ca3af' }} />
              <p style={{ color: '#6b7280', margin: 0 }}>Loading pending requests...</p>
            </div>
          ) : requests.length === 0 ? (
            <div style={{ padding: '48px 24px', textAlign: 'center' }}>
              <AlertCircle size={48} style={{ margin: '0 auto 16px', color: '#d1d5db' }} />
              <p style={{ fontSize: '16px', color: '#6b7280', margin: 0 }}>No pending requests at this time</p>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead style={{ backgroundColor: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
                  <tr>
                    <th style={{ padding: '12px 16px', textAlign: 'left' }}>
                      <input
                        type="checkbox"
                        checked={selectedForApproval.size === requests.length && requests.length > 0}
                        onChange={() => {
                          setSelectedForApproval(selectedForApproval.size === requests.length ? new Set() : new Set(requests.map(r => r.id)))
                        }}
                      />
                    </th>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>Employee</th>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>Dependent</th>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>Requested Policy</th>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>Submitted</th>
                    <th style={{ padding: '12px 16px', textAlign: 'right', fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((request) => (
                    <tr key={request.id} style={{
                      borderBottom: '1px solid #e5e7eb',
                      backgroundColor: selectedForApproval.has(request.id) ? '#f0f9ff' : 'transparent',
                    }}>
                      <td style={{ padding: '16px', textAlign: 'center' }}>
                        <input type="checkbox" checked={selectedForApproval.has(request.id)} onChange={() => toggleSelectRequest(request.id)} />
                      </td>
                      <td style={{ padding: '16px' }}>
                        <p style={{ fontSize: '14px', fontWeight: '600', color: '#111827', margin: 0 }}>{request.employee?.user?.name || 'Unknown'}</p>
                        <p style={{ fontSize: '12px', color: '#6b7280', margin: '4px 0 0 0' }}>{request.employee?.user?.email || 'N/A'}</p>
                      </td>
                      <td style={{ padding: '16px', fontSize: '14px', color: '#374151' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <Heart size={14} style={{ color: '#0f6b5c' }} />
                          {request.name} ({request.relation})
                        </div>
                      </td>
                      <td style={{ padding: '16px', fontSize: '14px', color: '#374151' }}>
                        {request.policy ? `${request.policy.name} (${request.policy.policyNumber})` : 'No policy requested'}
                      </td>
                      <td style={{ padding: '16px', fontSize: '14px', color: '#6b7280' }}>{getDaysAgo(request.createdAt)}</td>
                      <td style={{ padding: '16px', textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                          <button
                            onClick={() => handleApproveRequest(request.id)}
                            disabled={isProcessing}
                            style={{
                              display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px',
                              backgroundColor: '#d1fae5', color: '#065f46', border: 'none', borderRadius: '6px',
                              fontSize: '13px', fontWeight: '600', cursor: isProcessing ? 'not-allowed' : 'pointer',
                              opacity: isProcessing ? 0.5 : 1
                            }}
                          >
                            <Check size={16} /> Approve
                          </button>
                          <button
                            onClick={() => setRejectingId(request.id)}
                            disabled={isProcessing}
                            style={{
                              display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px',
                              backgroundColor: '#fee2e2', color: '#991b1b', border: 'none', borderRadius: '6px',
                              fontSize: '13px', fontWeight: '600', cursor: isProcessing ? 'not-allowed' : 'pointer',
                              opacity: isProcessing ? 0.5 : 1
                            }}
                          >
                            <X size={16} /> Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {rejectingId !== null && (
        <div
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}
          onClick={e => { if (e.target === e.currentTarget) setRejectingId(null) }}
        >
          <div style={{ backgroundColor: '#fff', borderRadius: '12px', padding: '24px', width: '90%', maxWidth: '400px' }}>
            <h3 style={{ fontSize: '18px', fontWeight: '700', color: '#111827', margin: '0 0 16px 0' }}>Reject Request</h3>
            <p style={{ fontSize: '14px', color: '#6b7280', marginBottom: '16px' }}>Please provide a reason for rejection:</p>
            <textarea
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              placeholder="Reason for rejection..."
              style={{ width: '100%', padding: '12px', border: '1px solid #d1d5db', borderRadius: '8px', fontSize: '14px', fontFamily: 'inherit', resize: 'vertical', marginBottom: '16px' }}
              rows={4}
            />
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={() => { setRejectingId(null); setRejectReason('') }}
                style={{ flex: 1, padding: '10px 16px', backgroundColor: '#f3f4f6', color: '#374151', border: 'none', borderRadius: '8px', fontSize: '14px', fontWeight: '600', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                onClick={() => handleRejectRequest(rejectingId)}
                disabled={isProcessing || !rejectReason.trim()}
                style={{
                  flex: 1, padding: '10px 16px', backgroundColor: '#ef4444', color: '#fff', border: 'none', borderRadius: '8px',
                  fontSize: '14px', fontWeight: '600', cursor: isProcessing || !rejectReason.trim() ? 'not-allowed' : 'pointer',
                  opacity: isProcessing || !rejectReason.trim() ? 0.5 : 1
                }}
              >
                {isProcessing ? 'Processing...' : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
