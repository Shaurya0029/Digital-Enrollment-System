import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api'

function EmployeeProfileContent() {
  const navigate = useNavigate()
  const [employee, setEmployee] = useState<any>(null)
  const [companyName, setCompanyName] = useState('Your Company')
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [error, setError] = useState('')
  const [formData, setFormData] = useState<any>({})

  function toFormData(data: any) {
    const emp = data?.employee || {}
    return {
      name: data?.user?.name || '',
      phone: emp.phone || '',
      address: emp.address || '',
      maritalStatus: emp.maritalStatus || '',
      gender: emp.gender || '',
      dob: emp.dob ? String(emp.dob).split('T')[0] : ''
    }
  }

  useEffect(() => {
    const fetchEmployee = async () => {
      try {
        setLoading(true)
        const data = await api.getMe()
        setEmployee(data)
        setFormData(toFormData(data))
      } catch (err: any) {
        setError('Failed to load employee profile')
        console.error('Profile load error:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchEmployee()

    api.getCompany().then((c: any) => { if (c?.name) setCompanyName(c.name) }).catch(() => {})
  }, [])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData((prev: any) => ({ ...prev, [name]: value }))
  }

  const handleSave = async () => {
    try {
      setIsSubmitting(true)
      setError('')
      setSuccessMessage('')

      if (!formData.name.trim()) {
        setError('Name is required')
        return
      }

      const empId = employee?.employee?.id
      if (!empId) {
        setError('Employee ID not found')
        return
      }

      await api.updateEmployee(empId, {
        name: formData.name,
        phone: formData.phone,
        address: formData.address,
        maritalStatus: formData.maritalStatus,
        gender: formData.gender,
        dob: formData.dob || null,
      })

      const updatedEmployee = await api.getMe()
      setEmployee(updatedEmployee)
      setFormData(toFormData(updatedEmployee))

      setSuccessMessage('Profile updated successfully!')
      setEditing(false)
      setTimeout(() => setSuccessMessage(''), 3000)
    } catch (err: any) {
      console.error('Error updating profile:', err)
      setError(err.message || 'Failed to update profile')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCancel = () => {
    setFormData(toFormData(employee))
    setEditing(false)
    setError('')
    setSuccessMessage('')
  }

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
        padding: '24px',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center'
      }}>
        <div style={{ background: 'white', borderRadius: '12px', padding: '40px', textAlign: 'center', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
          <div style={{ fontSize: '16px', color: '#6b7280' }}>Loading profile...</div>
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)', padding: '24px' }}>
      <div style={{ marginBottom: '24px', fontSize: '14px', color: '#6b7280' }}>
        <button
          onClick={() => navigate('/employee/dashboard')}
          style={{ background: 'none', border: 'none', color: 'var(--primary, #0e4a72)', cursor: 'pointer', textDecoration: 'underline' }}
        >
          Dashboard
        </button>
        <span style={{ margin: '0 8px' }}>/</span>
        <span style={{ fontWeight: '500', color: '#0f172a' }}>Profile</span>
      </div>

      <div style={{ maxWidth: '900px', margin: '0 auto' }}>
        <div style={{ background: 'white', borderRadius: '12px', padding: '32px', boxShadow: '0 2px 8px rgba(0,0,0,0.08)', border: '1px solid #e5e7eb', marginBottom: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <div>
              <h1 style={{ margin: '0 0 8px 0', fontSize: '28px', fontWeight: '700', color: '#0f172a' }}>My Profile</h1>
              <p style={{ margin: 0, fontSize: '14px', color: '#6b7280' }}>Manage your personal information</p>
            </div>
            {!editing && (
              <button
                onClick={() => setEditing(true)}
                style={{
                  padding: '10px 20px', background: 'linear-gradient(135deg, var(--primary, #0e4a72), var(--primary-dark, #082f4a))',
                  color: 'white', border: 'none', borderRadius: '8px', fontWeight: '500', cursor: 'pointer', fontSize: '14px'
                }}
              >
                Edit Profile
              </button>
            )}
          </div>

          {successMessage && (
            <div style={{ background: '#d1fae5', border: '1px solid #a7f3d0', borderRadius: '8px', padding: '12px 16px', marginBottom: '16px', color: '#065f46', fontSize: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>✓ {successMessage}</span>
              <button onClick={() => setSuccessMessage('')} style={{ background: 'none', border: 'none', color: '#065f46', cursor: 'pointer', fontSize: '18px' }}>✕</button>
            </div>
          )}

          {error && (
            <div style={{ background: '#fee2e2', border: '1px solid #fecaca', borderRadius: '8px', padding: '12px 16px', marginBottom: '16px', color: '#991b1b', fontSize: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>{error}</span>
              <button onClick={() => setError('')} style={{ background: 'none', border: 'none', color: '#991b1b', cursor: 'pointer', fontSize: '18px' }}>✕</button>
            </div>
          )}

          {!editing && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginBottom: '24px' }}>
              <div style={{ padding: '16px', background: '#f9fafb', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
                <h3 style={{ margin: '0 0 16px 0', fontSize: '14px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>Account Information</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Email</div>
                    <div style={{ fontSize: '14px', color: '#0f172a', fontWeight: '500' }}>{employee?.user?.email || 'N/A'}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Employee ID</div>
                    <div style={{ fontSize: '14px', color: '#0f172a', fontWeight: '500' }}>{employee?.employee?.id || 'N/A'}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Company</div>
                    <div style={{ fontSize: '14px', color: '#0f172a', fontWeight: '500' }}>{companyName}</div>
                  </div>
                </div>
              </div>

              <div style={{ padding: '16px', background: '#f9fafb', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
                <h3 style={{ margin: '0 0 16px 0', fontSize: '14px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>Personal Information</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Full Name</div>
                    <div style={{ fontSize: '14px', color: '#0f172a', fontWeight: '500' }}>{formData.name}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Phone</div>
                    <div style={{ fontSize: '14px', color: '#0f172a', fontWeight: '500' }}>{formData.phone || 'Not provided'}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Date of Birth</div>
                    <div style={{ fontSize: '14px', color: '#0f172a', fontWeight: '500' }}>
                      {formData.dob ? new Date(formData.dob).toLocaleDateString() : 'Not provided'}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Marital Status</div>
                    <div style={{ fontSize: '14px', color: '#0f172a', fontWeight: '500' }}>{formData.maritalStatus || 'Not provided'}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {editing && (
            <form onSubmit={(e) => { e.preventDefault(); handleSave() }} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '6px' }}>Full Name *</label>
                <input type="text" name="name" value={formData.name} onChange={handleInputChange} required
                  style={{ width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '14px', boxSizing: 'border-box' }} />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '6px' }}>Phone</label>
                <input type="tel" name="phone" value={formData.phone} onChange={handleInputChange}
                  style={{ width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '14px', boxSizing: 'border-box' }} />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '6px' }}>Date of Birth</label>
                <input type="date" name="dob" value={formData.dob} onChange={handleInputChange}
                  style={{ width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '14px', boxSizing: 'border-box' }} />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '6px' }}>Gender</label>
                <select name="gender" value={formData.gender} onChange={handleInputChange}
                  style={{ width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '14px', boxSizing: 'border-box' }}>
                  <option value="">Select Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '6px' }}>Marital Status</label>
                <select name="maritalStatus" value={formData.maritalStatus} onChange={handleInputChange}
                  style={{ width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '14px', boxSizing: 'border-box' }}>
                  <option value="">Select Status</option>
                  <option value="Single">Single</option>
                  <option value="Married">Married</option>
                  <option value="Divorced">Divorced</option>
                  <option value="Widowed">Widowed</option>
                </select>
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', color: '#374151', marginBottom: '6px' }}>Address</label>
                <input type="text" name="address" value={formData.address} onChange={handleInputChange}
                  style={{ width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '14px', boxSizing: 'border-box' }} />
              </div>

              <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '16px' }}>
                <button type="button" onClick={handleCancel} disabled={isSubmitting}
                  style={{ padding: '10px 20px', background: '#f3f4f6', color: '#374151', border: '1px solid #d1d5db', borderRadius: '8px', fontWeight: '500', cursor: 'pointer', fontSize: '14px', opacity: isSubmitting ? 0.6 : 1 }}>
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting}
                  style={{ padding: '10px 20px', background: 'linear-gradient(135deg, #10b981, #059669)', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '500', cursor: 'pointer', fontSize: '14px', opacity: isSubmitting ? 0.7 : 1 }}>
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          )}

          {!editing && (
            <div style={{ padding: '16px', background: '#f9fafb', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
              <h3 style={{ margin: '0 0 16px 0', fontSize: '14px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase' }}>Address</h3>
              <div style={{ fontSize: '14px', color: '#0f172a', fontWeight: '500' }}>{formData.address || 'Not provided'}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function EmployeeProfile() {
  return <EmployeeProfileContent />
}
