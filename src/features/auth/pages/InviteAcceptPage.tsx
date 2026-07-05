/**
 * Landing page for the invite email's link (/invite/:invitationId).
 * Public route — shows a preview ("X invited you to Y") without
 * requiring sign-in first, so a brand-new invitee understands what
 * they're being asked to log into. Once `user` is set (immediately if
 * already signed in, or right after the inline login/signup/OAuth
 * completes), the invitation is accepted automatically and the visitor
 * lands on the board itself — not just the homepage.
 */
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AuthLayout } from '../AuthLayout';
import { GateLoginForm, GateSignupForm } from '../GateAuthForms';
import { OAuthButtons } from '../OAuthButtons';
import { apiErrorMessage } from '../useAuth';
import { clearPendingInvite, setPendingInvite } from '../pendingInvite';
import { boardsApi } from '@/services/api/boards.api';
import { useAuthStore } from '@/store/authStore';

export function InviteAcceptPage() {
  const { invitationId } = useParams<{ invitationId: string }>();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isBootstrapping = useAuthStore((s) => s.isBootstrapping);
  const [acceptError, setAcceptError] = useState('');
  const accepting = useRef(false);

  const { data: preview, isLoading, error: previewError } = useQuery({
    queryKey: ['invitation-preview', invitationId],
    queryFn: () => boardsApi.previewInvitation(invitationId as string),
    enabled: Boolean(invitationId),
    retry: false,
  });

  // Remember this invite so it survives an OAuth full-page redirect.
  useEffect(() => {
    if (invitationId && !user) setPendingInvite(invitationId);
  }, [invitationId, user]);

  // Auto-accept the moment we have a signed-in user — whether they were
  // already logged in or just finished signing in on this same page.
  useEffect(() => {
    if (!user || !invitationId || accepting.current) return;
    accepting.current = true;

    boardsApi
      .respondToInvitation(invitationId, true)
      .then(({ boardId }) => {
        clearPendingInvite();
        navigate(`/board/${boardId}`, { replace: true });
      })
      .catch((err) => {
        accepting.current = false;
        setAcceptError(apiErrorMessage(err));
      });
  }, [user, invitationId, navigate]);

  if (isLoading || isBootstrapping) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  if (previewError || !preview) {
    return (
      <AuthLayout title="Invitation not found" subtitle="This link may have expired or already been used.">
        <div className="flex flex-col items-center gap-3 text-center">
          <AlertCircle className="size-8 text-destructive" />
          <Button asChild variant="outline"><Link to="/">Go to DiagramOS</Link></Button>
        </div>
      </AuthLayout>
    );
  }

  if (preview.status !== 'pending') {
    return (
      <AuthLayout title="Invitation already used" subtitle={`This invitation was already ${preview.status}.`}>
        <Button asChild className="w-full"><Link to="/">Go to DiagramOS</Link></Button>
      </AuthLayout>
    );
  }

  if (user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3">
        <Loader2 className="size-6 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">
          {acceptError ? acceptError : `Joining "${preview.boardName}"…`}
        </p>
        {acceptError && (
          <Button asChild variant="outline"><Link to="/">Go to DiagramOS</Link></Button>
        )}
      </div>
    );
  }

  return (
    <AuthLayout
      title={`${preview.inviterName} invited you`}
      subtitle={`Sign in with ${preview.email} to join "${preview.boardName}"`}
    >
      <Tabs defaultValue="login">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="login">Sign in</TabsTrigger>
          <TabsTrigger value="signup">Create account</TabsTrigger>
        </TabsList>
        <TabsContent value="login" className="mt-4">
          <GateLoginForm submitLabel="Sign in & join board" />
        </TabsContent>
        <TabsContent value="signup" className="mt-4">
          <GateSignupForm submitLabel="Create account & join board" />
        </TabsContent>
      </Tabs>
      <div className="mt-4">
        <OAuthButtons />
      </div>
      <p className="text-center text-[11px] text-muted-foreground">
        Use the email address the invite was sent to ({preview.email}) so it matches automatically.
      </p>
    </AuthLayout>
  );
}
