import { Route, Routes } from 'react-router-dom'
import AuthLayout from './layouts/AuthLayout'
import DashboardLayout from './layouts/DashboardLayout'
import Dashboard from './pages/Dashboard'
import ForgotPassword from './pages/ForgotPassword'
import Landing from './pages/Landing'
import Login from './pages/Login'
import MyFiles from './pages/MyFiles'
import NotFound from './pages/NotFound'
import Profile from './pages/Profile'
import Register from './pages/Register'
import ResetPassword from './pages/ResetPassword'
import SharedByMe from './pages/SharedByMe'
import SharedWithMe from './pages/SharedWithMe'
import Trash from './pages/Trash'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminSettings from './pages/admin/AdminSettings'
import AdminUsers from './pages/admin/AdminUsers'
import { AdminRoute, ProtectedRoute, PublicOnlyRoute } from './routes/guards'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />

      {/* Login and register: only for people who are not signed in */}
      <Route element={<PublicOnlyRoute />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>
      </Route>

      {/* Password reset works whether or not someone is signed in */}
      <Route element={<AuthLayout />}>
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
      </Route>

      {/* Everything below needs a signed-in user */}
      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/files" element={<MyFiles />} />
          <Route path="/files/folder/:folderId" element={<MyFiles />} />
          <Route path="/shared-with-me" element={<SharedWithMe />} />
          <Route path="/shared-by-me" element={<SharedByMe />} />
          <Route path="/trash" element={<Trash />} />
          <Route path="/profile" element={<Profile />} />

          {/* Admin pages (the API also checks the role on every request) */}
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/users" element={<AdminUsers />} />
            <Route path="/admin/settings" element={<AdminSettings />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
