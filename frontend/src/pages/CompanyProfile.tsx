import React, { useEffect, useState } from 'react'
import api from '../api'

const EMPTY_COMPANY = { name: '', address: '', phone: '', email: '', taxId: '', hrContactName: '', hrContactEmail: '' }

export default function CompanyProfile(){
  const [company, setCompany] = useState<any>(null)
  const [form, setForm] = useState<any>(EMPTY_COMPANY)
  const [editing, setEditing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function load() {
    try {
      setLoading(true)
      setError('')
      const data = await api.getCompany()
      setCompany(data)
      setForm(data ? { ...EMPTY_COMPANY, ...data } : EMPTY_COMPANY)
      if (!data) setEditing(true)
    } catch (err: any) {
      setError(err.message || 'Failed to load company profile')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  async function save() {
    if (!form.name.trim()) {
      setError('Company name is required')
      return
    }
    try {
      setSaving(true)
      setError('')
      const saved = await api.saveCompany(form)
      setCompany(saved)
      setForm({ ...EMPTY_COMPANY, ...saved })
      setEditing(false)
    } catch (err: any) {
      setError(err.message || 'Failed to save company profile')
    } finally {
      setSaving(false)
    }
  }

  function exportData() {
    if (!company) return
    const blob = new Blob([JSON.stringify(company, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `company-profile-${company.id || 'data'}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  function importData(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result))
        setForm({ ...EMPTY_COMPANY, ...parsed })
        setEditing(true)
      } catch {
        setError('Invalid JSON file')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  if (loading) {
    return <div className="main-area"><div style={{ padding: 24 }}>Loading company profile...</div></div>
  }

  return (
    <div className="main-area">
      <header className="page-header">
        <div className="left-banner"><div className="sub">Company</div><h1>Company Profile</h1></div>
        <div className="actions">
          {!editing && company && (
            <button className="btn-primary" onClick={() => setEditing(true)}>Edit</button>
          )}
        </div>
      </header>

      {error && (
        <div style={{ background: '#fee2e2', border: '1px solid #fecaca', color: '#991b1b', padding: '12px 16px', borderRadius: 8, marginBottom: 16 }}>
          {error}
        </div>
      )}

      <div className="content-grid">
        <div className="center-panel">
          <div className="card">
            {editing ? (
              <div>
                <label>Company Name *</label>
                <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                <label>Address</label>
                <input value={form.address || ''} onChange={e => setForm({ ...form, address: e.target.value })} />
                <label>Phone</label>
                <input value={form.phone || ''} onChange={e => setForm({ ...form, phone: e.target.value })} />
                <label>Company Email</label>
                <input value={form.email || ''} onChange={e => setForm({ ...form, email: e.target.value })} />
                <label>Tax / Registration ID</label>
                <input value={form.taxId || ''} onChange={e => setForm({ ...form, taxId: e.target.value })} />
                <label>HR Contact Name</label>
                <input value={form.hrContactName || ''} onChange={e => setForm({ ...form, hrContactName: e.target.value })} />
                <label>HR Contact Email</label>
                <input value={form.hrContactEmail || ''} onChange={e => setForm({ ...form, hrContactEmail: e.target.value })} />
                <div className="row">
                  <button className="btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
                  {company && (
                    <button className="btn-ghost" onClick={() => { setForm({ ...EMPTY_COMPANY, ...company }); setEditing(false); setError('') }}>Cancel</button>
                  )}
                </div>
              </div>
            ) : (
              <div>
                <h2>{company.name}</h2>
                <div className="muted-small">{company.address || 'No address on file'}</div>
                <hr />
                <h4>Contact</h4>
                <div>{company.phone || 'No phone on file'}</div>
                <div>{company.email || 'No company email on file'}</div>
                <hr />
                <h4>HR Contact</h4>
                <div>{company.hrContactName || 'Not set'}</div>
                <div>{company.hrContactEmail || 'Not set'}</div>
              </div>
            )}
          </div>
        </div>

        <div className="right-panel">
          <div className="card">
            <h4>Quick Actions</h4>
            <div className="row">
              <button className="btn-ghost" onClick={exportData} disabled={!company}>Export Data</button>
              <label className="btn-ghost" style={{ cursor: 'pointer', display: 'inline-block' }}>
                Import
                <input type="file" accept="application/json" onChange={importData} style={{ display: 'none' }} />
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
