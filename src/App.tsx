import { Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './context/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { CreateEventPage } from './pages/CreateEventPage';
import { OrganizerEventPage } from './pages/OrganizerEventPage';
import { InviteClaimPage } from './pages/InviteClaimPage';
import { ParticipantEventPage } from './pages/ParticipantEventPage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/eventos/nuevo"
        element={
          <ProtectedRoute>
            <CreateEventPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/eventos/:eventId/admin"
        element={
          <ProtectedRoute>
            <OrganizerEventPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/p/:token"
        element={
          <ProtectedRoute>
            <InviteClaimPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/eventos/:eventId/participar"
        element={
          <ProtectedRoute>
            <ParticipantEventPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
