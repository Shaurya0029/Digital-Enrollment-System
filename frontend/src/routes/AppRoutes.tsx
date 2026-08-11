import { Routes, Route, Navigate } from 'react-router-dom'
import Login from '../pages/Login'
import HRDashboard from '../pages/HRDashboard'
import HRManagement from '../pages/HRManagement'
import PolicyList from '../pages/PolicyList'
import PolicyDetails from '../pages/PolicyDetails'
import HRPendingRequests from '../pages/HRPendingRequests'
import HRReports from '../pages/HRReports'
import InsuranceMembers from '../pages/InsuranceMembers'
import EmployeesPage from '../pages/EmployeesPage'
import SingleEntry from '../pages/SingleEntry'
import BulkImport from '../pages/BulkImport'
import BulkSuccess from '../pages/BulkSuccess'
import EmployeeDashboard from '../pages/EmployeeDashboard'
import EmployeeDependents from '../pages/EmployeeDependents'
import MyPolicies from '../pages/MyPolicies'
import EmployeeProfile from '../pages/EmployeeProfile'
import CompanyProfile from '../pages/CompanyProfile'
import ManageUsers from '../pages/ManageUsers'
import Unauthorized from '../pages/Unauthorized'
import Layout from '../components/Layout'
import RoleGuard from '../components/RoleGuard'

const MANAGEMENT_ROLES = ['ADMIN', 'SUPER_MANAGER', 'MANAGER'] as const

export default function AppRoutes(){
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/login" element={<Login/>} />
      <Route path="/unauthorized" element={<Unauthorized/>} />
      <Route path="/" element={<Navigate to="/login" replace />} />

      {/* Management routes: ADMIN / SUPER_MANAGER / MANAGER */}
      <Route element={<RoleGuard allowedRoles={[...MANAGEMENT_ROLES]} />}>
        <Route path="/management/dashboard" element={
          <Layout><HRDashboard/></Layout>
        } />

        <Route path="/management/employees-overview" element={
          <Layout><HRManagement/></Layout>
        } />

        <Route path="/management/employees" element={
          <Layout><EmployeesPage/></Layout>
        } />

        <Route path="/management/employees/single" element={
          <Layout><SingleEntry/></Layout>
        } />

        <Route path="/management/employees/bulk" element={
          <Layout><BulkImport/></Layout>
        } />

        <Route path="/management/employees/bulk/success" element={
          <Layout><BulkSuccess/></Layout>
        } />

        <Route path="/management/policies" element={
          <Layout><PolicyList/></Layout>
        } />

        <Route path="/management/policies/:id" element={
          <Layout><PolicyDetails/></Layout>
        } />

        <Route path="/management/members" element={
          <Layout><InsuranceMembers/></Layout>
        } />

        <Route path="/management/pending-requests" element={
          <Layout><HRPendingRequests/></Layout>
        } />

        <Route path="/management/reports" element={
          <Layout><HRReports/></Layout>
        } />

        <Route path="/management/company" element={
          <Layout><CompanyProfile/></Layout>
        } />
      </Route>

      {/* Admin-only: user account / role management */}
      <Route element={<RoleGuard allowedRoles={['ADMIN']} />}>
        <Route path="/management/users" element={
          <Layout><ManageUsers/></Layout>
        } />
      </Route>

      {/* Employee self-service routes */}
      <Route element={<RoleGuard allowedRoles={['EMPLOYEE']} />}>
        <Route path="/employee/dashboard" element={
          <Layout><EmployeeDashboard/></Layout>
        } />

        <Route path="/employee/profile" element={
          <Layout><EmployeeProfile/></Layout>
        } />

        <Route path="/employee" element={
          <Layout><EmployeeProfile/></Layout>
        } />

        <Route path="/employee/dependents" element={
          <Layout><EmployeeDependents/></Layout>
        } />

        <Route path="/employee/policies" element={
          <Layout><PolicyList/></Layout>
        } />

        <Route path="/employee/my-policies" element={
          <Layout><MyPolicies/></Layout>
        } />
      </Route>

      {/* Catch-all - Redirect to login */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
