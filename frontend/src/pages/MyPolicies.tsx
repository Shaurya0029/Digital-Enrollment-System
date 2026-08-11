import React, { useEffect, useState } from 'react'
import api from '../api'
import { CreditCard, CheckCircle, Clock, XCircle, Loader } from 'lucide-react'

interface Payment {
  id: number
  amount: number
  status: 'PENDING' | 'PAID' | 'FAILED'
  createdAt: string
  paidAt: string | null
}

interface Enrollment {
  id: number
  policy: { id: number; name: string; policyNumber: string; description?: string }
  latestPayment: Payment | null
}

const DEFAULT_PREMIUM = 99.99

function StatusPill({ status }: { status: string }) {
  if (status === 'PAID') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-green-50 text-green-700">
        <CheckCircle size={14} /> Paid
      </span>
    )
  }
  if (status === 'PENDING') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-amber-50 text-amber-700">
        <Clock size={14} className="animate-pulse" /> Processing…
      </span>
    )
  }
  if (status === 'FAILED') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-red-50 text-red-700">
        <XCircle size={14} /> Failed
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-slate-100 text-slate-600">
      Unpaid
    </span>
  )
}

export default function MyPolicies() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [payingId, setPayingId] = useState<number | null>(null)

  async function load() {
    try {
      setError('')
      const data = await api.getMyPolicies()
      setEnrollments(Array.isArray(data) ? data : [])
    } catch (err: any) {
      setError(err.message || 'Failed to load your policies')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // Poll so a payment that IdemFlow is still processing flips from
    // "Processing…" to "Paid" on screen without a manual refresh — the
    // same pattern IdemFlow's own dashboard uses.
    const id = setInterval(load, 2500)
    return () => clearInterval(id)
  }, [])

  async function handlePay(enrollment: Enrollment) {
    setPayingId(enrollment.id)
    try {
      await api.payPremium(enrollment.id, DEFAULT_PREMIUM)
      await load()
    } catch (err: any) {
      alert(`Failed to start payment: ${err.message}`)
    } finally {
      setPayingId(null)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900">My Policies</h1>
        <p className="text-slate-600 mt-2">
          Pay your premium for each enrolled policy. Payments are processed by{' '}
          <span className="font-mono text-sm bg-slate-100 px-1.5 py-0.5 rounded">IdemFlow</span>{' '}
          — safe to click Pay more than once, it will never charge you twice.
        </p>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">{error}</div>
      )}

      {enrollments.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center text-slate-600">
          You're not enrolled in any policy yet.
        </div>
      ) : (
        <div className="grid gap-4">
          {enrollments.map((e) => {
            const status = e.latestPayment?.status || 'UNPAID'
            const isPending = status === 'PENDING'
            const isPaid = status === 'PAID'
            return (
              <div
                key={e.id}
                className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex items-center justify-between"
              >
                <div>
                  <div className="font-semibold text-slate-900 text-lg">{e.policy.name}</div>
                  <div className="text-sm text-slate-600 mt-1 font-mono">{e.policy.policyNumber}</div>
                  <div className="mt-3">
                    <StatusPill status={status} />
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-slate-900 mb-3">${DEFAULT_PREMIUM.toFixed(2)}/mo</div>
                  <button
                    onClick={() => handlePay(e)}
                    disabled={payingId === e.id || isPending || isPaid}
                    className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white rounded-lg font-medium transition-colors"
                  >
                    {payingId === e.id ? <Loader size={18} className="animate-spin" /> : <CreditCard size={18} />}
                    {isPaid ? 'Paid' : isPending ? 'Processing…' : payingId === e.id ? 'Submitting…' : 'Pay Premium'}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
