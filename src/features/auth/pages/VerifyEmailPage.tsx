/**
 * Email verification landing page — consumes the token from the link.
 */
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { authApi } from '@/services/api/auth.api';
import { AuthLayout } from '../AuthLayout';

type Status = 'verifying' | 'success' | 'error';

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const [status, setStatus] = useState<Status>('verifying');

  useEffect(() => {
    const token = params.get('token');
    if (!token) {
      setStatus('error');
      return;
    }
    authApi
      .verifyEmail(token)
      .then(() => setStatus('success'))
      .catch(() => setStatus('error'));
  }, [params]);

  return (
    <AuthLayout title="Email verification" subtitle="One moment…">
      <div className="flex flex-col items-center gap-4 rounded-lg border p-8 text-center">
        {status === 'verifying' && <Loader2 className="size-8 animate-spin text-primary" />}
        {status === 'success' && (
          <>
            <CheckCircle2 className="size-8 text-emerald-500" />
            <p className="text-sm">Your email is verified. Welcome aboard!</p>
          </>
        )}
        {status === 'error' && (
          <>
            <XCircle className="size-8 text-destructive" />
            <p className="text-sm">This verification link is invalid or expired.</p>
          </>
        )}
        <Button asChild variant="outline"><Link to="/">Go to dashboard</Link></Button>
      </div>
    </AuthLayout>
  );
}
