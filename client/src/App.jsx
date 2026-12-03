import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './components/ToastProvider';
import Join from './pages/Join';
import Play from './pages/Play';
import Auth from './pages/Auth';
import HostQuizzes from './pages/HostQuizzes';
import Builder from './pages/Builder';
import HostGame from './pages/HostGame';
import Report from './pages/Report';
import Library from './pages/Library';
import Admin from './pages/Admin';

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 font-semibold text-slate-500">
        Loading session...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/host/quizzes" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            {/* Public / Player Routes */}
            <Route path="/" element={<Join />} />
            <Route path="/join/:pin" element={<Join />} />
            <Route path="/play" element={<Play />} />
            <Route path="/login" element={<Auth mode="login" />} />
            <Route path="/register" element={<Auth mode="register" />} />

            {/* Host Routes */}
            <Route
              path="/host/quizzes"
              element={
                <ProtectedRoute roles={['HOST', 'ADMIN']}>
                  <HostQuizzes />
                </ProtectedRoute>
              }
            />
            <Route
              path="/host/quizzes/:id/edit"
              element={
                <ProtectedRoute roles={['HOST', 'ADMIN']}>
                  <Builder />
                </ProtectedRoute>
              }
            />
            <Route
              path="/host/game/:pin"
              element={
                <ProtectedRoute roles={['HOST', 'ADMIN']}>
                  <HostGame />
                </ProtectedRoute>
              }
            />
            <Route
              path="/host/reports/:gameId"
              element={
                <ProtectedRoute roles={['HOST', 'ADMIN']}>
                  <Report />
                </ProtectedRoute>
              }
            />
            <Route
              path="/library"
              element={
                <ProtectedRoute roles={['HOST', 'ADMIN']}>
                  <Library />
                </ProtectedRoute>
              }
            />

            {/* Admin Route */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute roles={['ADMIN']}>
                  <Admin />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
