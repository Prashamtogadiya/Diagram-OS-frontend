/**
 * Auth gate: a modal (not a full-page redirect) shown when a guest tries
 * to save, share, or download. Signing in here keeps them on the canvas —
 * their local work is migrated to a real board afterwards by
 * useGuestMigration. Email/password logins skip the usual post-login
 * navigation so the migration effect controls where they land.
 */
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2 } from 'lucide-react';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { OAuthButtons } from './OAuthButtons';
import { useAuth, apiErrorMessage } from './useAuth';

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
            <LoginForm />
          </TabsContent>
          <TabsContent value="signup" className="mt-4">
            <SignupForm />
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

const loginSchema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});
type LoginValues = z.infer<typeof loginSchema>;

function LoginForm() {
  const { login } = useAuth();
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginValues): Promise<void> => {
    setServerError('');
    try {
      await login(values.email, values.password, { redirect: false });
    } catch (err) {
      setServerError(apiErrorMessage(err));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="gate-email">Email</Label>
        <Input id="gate-email" type="email" placeholder="you@company.com" {...register('email')} />
        {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="gate-password">Password</Label>
        <Input id="gate-password" type="password" placeholder="••••••••" {...register('password')} />
        {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
      </div>
      {serverError && <p className="text-sm text-destructive">{serverError}</p>}
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" />} Sign in & save
      </Button>
    </form>
  );
}

const signupSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  email: z.string().email('Enter a valid email'),
  password: z.string().min(8, 'At least 8 characters'),
});
type SignupValues = z.infer<typeof signupSchema>;

function SignupForm() {
  const { signup } = useAuth();
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({ resolver: zodResolver(signupSchema) });

  const onSubmit = async (values: SignupValues): Promise<void> => {
    setServerError('');
    try {
      await signup(values.name, values.email, values.password, { redirect: false });
    } catch (err) {
      setServerError(apiErrorMessage(err));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="gate-name">Name</Label>
        <Input id="gate-name" placeholder="Ada Lovelace" {...register('name')} />
        {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="gate-signup-email">Email</Label>
        <Input id="gate-signup-email" type="email" placeholder="you@company.com" {...register('email')} />
        {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="gate-signup-password">Password</Label>
        <Input id="gate-signup-password" type="password" placeholder="••••••••" {...register('password')} />
        {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
      </div>
      {serverError && <p className="text-sm text-destructive">{serverError}</p>}
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" />} Create account & save
      </Button>
    </form>
  );
}
