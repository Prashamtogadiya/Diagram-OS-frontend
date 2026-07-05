/**
 * OAuth callback — exchanges the provider `code` for our token pair.
 */
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Loader2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { authApi } from '@/services/api/auth.api';
import { apiErrorMessage } from '@/services/api/client';
import { useAuthStore } from '@/store/authStore';
import { googleRedirectUri } from '../OAuthButtons';
import { getPendingInvite } from '../pendingInvite';

export function OAuthCallbackPage() {
  const { provider } = useParams<{ provider: string }>();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const exchanged = useRef(false); // StrictMode double-run guard — codes are single-use

  useEffect(() => {
    const code = params.get('code');
    if (!code || exchanged.current) return;
    exchanged.current = true;

    const exchange =
      provider === 'google'
        ? authApi.oauthGoogle(code, googleRedirectUri())
        : authApi.oauthGithub(code);

    exchange
      .then(({ user, accessToken }) => {
        useAuthStore.getState().setAuth(user, accessToken);
        // Resume accepting whatever invite sent them through OAuth in the
        // first place — the invite page's own effect does the actual
        // accept once it sees `user` set, so just return them there.
        const pendingInvite = getPendingInvite();
        navigate(pendingInvite ? `/invite/${pendingInvite}` : '/');
      })
      .catch((err) => setError(apiErrorMessage(err)));
  }, [provider, params, navigate]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      {error ? (
        <>
          <XCircle className="size-8 text-destructive" />
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button asChild variant="outline"><Link to="/login">Back to sign in</Link></Button>
        </>
      ) : (
        <>
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Completing sign in with {provider}…</p>
        </>
      )}
    </div>
  );
}
