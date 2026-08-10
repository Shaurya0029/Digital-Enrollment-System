import { useEffect, useState } from 'react'
import { Loader, UserCog } from 'lucide-react'
import api from '../api'
import { ROLE_VALUES, ROLE_LABELS, type Role } from '../constants/roles'
import { useAuth } from '../context/AuthContext'

interface UserRow {
  id: number
  name: string
  email: string
  role: Role
  createdAt: string
}

export default function ManageUsers() {
  const { user: currentUser } = useAuth()
  const [users, setUsers] = useState<UserRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [savingId, setSavingId] = useState<number | null>(null)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    setError(null)
    try {
      const data = await api.listUsers()
      setUsers(data)
    } catch (e: any) {
      setError(e?.message || 'Failed to load users')
    }
  }

  async function handleRoleChange(id: number, role: string) {
    setSavingId(id)
    setError(null)
    try {
      await api.updateUserRole(id, role)
      setUsers((prev) => (prev ? prev.map((u) => (u.id === id ? { ...u, role: role as Role } : u)) : prev))
    } catch (e: any) {
      setError(e?.message || 'Failed to update role')
    } finally {
      setSavingId(null)
    }
  }

  return (
    <div className="p-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
          <UserCog className="w-5 h-5 text-blue-600" />
        </div>
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Manage Users</h1>
          <p className="text-sm text-slate-500">Assign roles to user accounts. Admin only.</p>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
      )}

      {!users ? (
        <div className="flex items-center justify-center py-20 text-slate-500">
          <Loader className="w-5 h-5 animate-spin mr-2" /> Loading users...
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-100 border-b-2 border-slate-300">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 uppercase">Name</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 uppercase">Email</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 uppercase">Created</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 uppercase">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 text-sm text-slate-900">{u.name}</td>
                  <td className="px-4 py-3 text-sm text-slate-600">{u.email}</td>
                  <td className="px-4 py-3 text-sm text-slate-600">
                    {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '-'}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <select
                      className="border border-slate-300 rounded-md px-2 py-1.5 text-sm text-slate-900 disabled:opacity-50"
                      value={u.role}
                      disabled={savingId === u.id || u.id === currentUser?.id}
                      onChange={(e) => handleRoleChange(u.id, e.target.value)}
                    >
                      {ROLE_VALUES.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABELS[r]}
                        </option>
                      ))}
                    </select>
                    {u.id === currentUser?.id && (
                      <span className="ml-2 text-xs text-slate-400">(you)</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
