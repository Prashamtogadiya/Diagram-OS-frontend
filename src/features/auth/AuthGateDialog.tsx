/**
 * Auth gate: a modal (not a full-page redirect) shown when a guest tries
 * to save, share, or download. Signing in here keeps them on the canvas —
 * their local work is migrated to a real board afterwards by
 * useGuestMigration.
 */
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { GateLoginForm, GateSignupForm } from './GateAuthForms';
import { OAuthButtons } from './OAuthButtons';

const REASONS: Record<string, string> = {
  save: 'Sign in to save this board to your workspace.',
  share: 'Sign in to share this board with collaborators.',
  download: 'Sign in to export and download your work.',
};

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reason?: keyof typeof REASONS | string;
}

export function AuthGateDialog({ open, onOpenChange, reason = 'save' }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Keep your work</DialogTitle>
          <DialogDescription>{REASONS[reason] ?? REASONS.save}</DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="login" className="mt-2">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="login">Sign in</TabsTrigger>
            <TabsTrigger value="signup">Create account</TabsTrigger>
          </TabsList>
          <TabsContent value="login" className="mt-4">
            <GateLoginForm submitLabel="Sign in & save" />
          </TabsContent>
          <TabsContent value="signup" className="mt-4">
            <GateSignupForm submitLabel="Create account & save" />
          </TabsContent>
        </Tabs>

        <div className="mt-2">
          <OAuthButtons />
        </div>
        <p className="text-center text-[11px] text-muted-foreground">
          Your current board stays open and is saved once you sign in.
        </p>
      </DialogContent>
    </Dialog>
  );
}
