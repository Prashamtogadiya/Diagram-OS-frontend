/**
 * Route guard: waits for session bootstrap, then either renders the
 * child route or redirects to login.
 */
import { Navigate, Outlet } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';

export function ProtectedRoute() {
  const user = useAuthStore((s) => s.user);
  const isBootstrapping = useAuthStore((s) => s.isBootstrapping);

  if (isBootstrapping) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  // Not signed in → send home (dashboard when authed, guest editor when
  // not) instead of a forced login page.
  return user ? <Outlet /> : <Navigate to="/" replace />;
}
