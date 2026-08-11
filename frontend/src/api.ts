const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:5000'

async function request(path: string, opts: RequestInit = {}){
  const headers = opts.headers ? new Headers(opts.headers as any) : new Headers()
  const token = localStorage.getItem('token')
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const res = await fetch(API_BASE + path, {...opts, headers})
  const text = await res.text()

  // Handle unauthorized / forbidden centrally: clear token and notify app
  if (res.status === 401 || res.status === 403) {
    // Only clear token and redirect on actual auth failures (not on resource access issues)
    // Check if this is truly an authentication error vs authorization error
    const isAuthFailure = res.status === 401 || (res.status === 403 && path !== '/me' && !path.includes('dependents'))

    if (isAuthFailure) {
      localStorage.removeItem('token')
      localStorage.removeItem('role')
      localStorage.removeItem('employeeId')
      window.dispatchEvent(new Event('auth-change'))
    }

    // Try to parse JSON error body to surface a readable message
    try {
      const parsed = JSON.parse(text)
      const msg = parsed && (parsed.error || parsed.message) ? (parsed.error || parsed.message) : text
      throw new Error(msg)
    } catch {
      throw new Error(text || 'Access denied')
    }
  }
  try { return JSON.parse(text) } catch { return text }
}

// Single unified login — role is derived server-side from the account, never sent by the client.
export async function login(emailOrId:string, password:string){
  return request('/auth/login', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ emailOrId, password }) })
}

export async function getPolicies(){
  return request('/policies')
}

export async function getPolicy(id:number){
  return request(`/policies/${id}`)
}

export async function createPolicy(payload:{policyNumber:string,name:string,description?:string}){
  return request('/policies', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
}

export async function updatePolicy(id:number, payload:{policyNumber?:string,name?:string,description?:string}){
  return request(`/policies/${id}`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
}

export async function deletePolicy(id:number){
  return request(`/policies/${id}`, { method: 'DELETE' })
}

export async function getMe(){
  return request('/me')
}

export async function updateProfile(payload:any){
  return request('/me', { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
}

export async function changePassword(payload:{currentPassword:string,newPassword:string}){
  return request('/auth/change-password', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
}

// Employee management (ADMIN / SUPER_MANAGER / MANAGER) — all hit the single
// consolidated /employees resource on the backend.
export async function hrListEmployees(){
  return request('/employees')
}

export async function hrGetEmployee(id:number){
  return request(`/employees/${id}`)
}

export async function getDependents(employeeId?:number){
  const q = employeeId ? `?employeeId=${employeeId}` : ''
  return request('/dependents' + q)
}

export async function hrCreateEmployee(payload:any){
  return request('/employees', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
}

export async function hrUpdateEmployee(id:number, payload:any){
  return request(`/employees/${id}`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
}

export async function hrBulkCreate(payload:any[]){
  return request('/employees/bulk', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
}

export async function getEmployees(){
  return request('/employees')
}

export async function getEmployeeById(id:number){
  return request(`/employees/${id}`)
}

export async function deleteEmployee(id:number){
  return request(`/employees/${id}`, { method: 'DELETE' })
}

export async function hrDeleteEmployee(id:number){
  return request(`/employees/${id}`, { method: 'DELETE' })
}

export async function createDependent(employeeId:number, payload:any){
  return request('/dependents', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({...payload, employeeId}) })
}

export async function updateDependent(dependentId:number, payload:any){
  return request(`/dependents/${dependentId}`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
}

export async function deleteDependent(dependentId:number, employeeId:number){
  return request(`/dependents/${dependentId}`, { method: 'DELETE', headers: {'Content-Type':'application/json'}, body: JSON.stringify({employeeId}) })
}

export async function updateEmployee(id:number, payload:any){
  return request(`/employees/${id}`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
}

export async function assignPolicy(dependentId:number, payload:{policyId:string|number}){
  // Dependent policy request: management assigns immediately, an employee's
  // own request lands as PENDING until HR approves it (see backend /dependents/:id/policy).
  return request(`/dependents/${dependentId}/policy`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ policyId: payload.policyId }) })
}

export async function assignPolicyToEmployees(policyId:number, employeeIds:number[]){
  return request(`/policies/${policyId}/assign`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ employeeIds }) })
}

export async function setDependentStatus(dependentId:number, status:'APPROVED'|'REJECTED', rejectionReason?:string){
  return request(`/dependents/${dependentId}/status`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ status, rejectionReason }) })
}

export async function getPendingDependents(){
  return request('/dependents?status=PENDING')
}

export async function getRecentActivity(){
  return request('/activity')
}

export async function getCompany(){
  return request('/company')
}

export async function saveCompany(payload:any){
  return request('/company', { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) })
}

// User account / role management (ADMIN only)
export async function listUsers(){
  return request('/users')
}

export async function updateUserRole(id:number, role:string){
  return request(`/users/${id}/role`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ role }) })
}

// Premium payments (IdemFlow integration) — the calling employee's own
// policy enrollments, each paid/settled asynchronously via IdemFlow.
export async function getMyPolicies(){
  return request('/me/policies')
}

export async function payPremium(employeePolicyId:number, amount:number){
  return request(`/employee-policies/${employeePolicyId}/pay`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ amount }) })
}

export async function getPayments(employeePolicyId:number){
  return request(`/employee-policies/${employeePolicyId}/payments`)
}

export default { request, login, getPolicies, getPolicy, createPolicy, updatePolicy, deletePolicy, getMe, updateProfile, changePassword, hrListEmployees, hrGetEmployee, getDependents, hrCreateEmployee, hrUpdateEmployee, hrDeleteEmployee, createDependent, updateDependent, deleteDependent, hrBulkCreate, updateEmployee, assignPolicy, assignPolicyToEmployees, setDependentStatus, getPendingDependents, getRecentActivity, getCompany, saveCompany, getEmployees, getEmployeeById, deleteEmployee, listUsers, updateUserRole, getMyPolicies, payPremium, getPayments }
