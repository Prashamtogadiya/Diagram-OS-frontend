/**
 * Dashboard header: brand, search, notifications + invitations, theme
 * switcher and the profile menu (with avatar upload dialog).
 */
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell, Check, LogOut, Moon, MoonStar, Palette, PenTool, Search, Sun, SunMoon, User, X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Kbd } from '@/components/ui/kbd';
import { Label } from '@/components/ui/label';
import { ACCENTS, useTheme } from '@/components/theme/ThemeProvider';
import { apiErrorMessage } from '@/services/api/client';
import { authApi } from '@/services/api/auth.api';
import { boardsApi } from '@/services/api/boards.api';
import { useAuthStore } from '@/store/authStore';
import { useAuth } from '@/features/auth/useAuth';

export function TopNav({ search, onSearch }: { search: string; onSearch: (q: string) => void }) {
  const user = useAuthStore((s) => s.user);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur">
      <div className="flex items-center gap-2 font-bold">
        <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <PenTool className="size-3.5" />
        </span>
        <span className="hidden sm:inline">DiagramOS</span>
      </div>

      <div className="relative mx-auto w-full max-w-md">
        <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Search boards…" value={search} onChange={(e) => onSearch(e.target.value)}
          className="pl-8 pr-14" />
        <Kbd className="absolute right-2.5 top-1/2 -translate-y-1/2">⌘K</Kbd>
      </div>

      <NotificationsMenu />
      <ThemeToggle />
      <AccentMenu />
      {user && <ProfileMenu />}
    </header>
  );
}

function NotificationsMenu() {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: boardsApi.notifications,
    refetchInterval: 30_000,
  });
  const { data: invitations = [] } = useQuery({
    queryKey: ['invitations'],
    queryFn: boardsApi.myInvitations,
    refetchInterval: 30_000,
  });

  const navigate = useNavigate();
  const respond = useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) =>
      boardsApi.respondToInvitation(id, accept),
    onSuccess: (result, { accept }) => {
      void queryClient.invalidateQueries({ queryKey: ['invitations'] });
      void queryClient.invalidateQueries({ queryKey: ['boards'] });
      if (accept) navigate(`/board/${result.boardId}`);
    },
    onError: (err) => toast.error(apiErrorMessage(err)),
  });

  const markRead = useMutation({
    mutationFn: boardsApi.markNotificationsRead,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const unread = (data?.unread ?? 0) + invitations.length;

  return (
    <DropdownMenu onOpenChange={(open) => open && data?.unread ? markRead.mutate() : undefined}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Notifications" className="relative">
          <Bell />
          {unread > 0 && (
            <Badge className="absolute -right-0.5 -top-0.5 size-4 justify-center p-0 text-[9px]">{unread}</Badge>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        {invitations.length > 0 && (
          <>
            <DropdownMenuLabel>Invitations</DropdownMenuLabel>
            {invitations.map((inv) => (
              <div key={inv._id} className="flex items-center gap-2 px-2 py-1.5 text-sm">
                <span className="flex-1 truncate">
                  <b>{inv.invitedBy.name}</b> invited you to <b>{inv.board.name}</b>
                </span>
                <Button size="icon-sm" variant="ghost" aria-label="Accept"
                  onClick={() => respond.mutate({ id: inv._id, accept: true })}><Check /></Button>
                <Button size="icon-sm" variant="ghost" aria-label="Decline"
                  onClick={() => respond.mutate({ id: inv._id, accept: false })}><X /></Button>
              </div>
            ))}
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuLabel>Notifications</DropdownMenuLabel>
        {(data?.items ?? []).length === 0 && (
          <p className="px-2 py-4 text-center text-xs text-muted-foreground">All caught up 🎉</p>
        )}
        {(data?.items ?? []).slice(0, 10).map((n) => (
          <div key={n._id} className="px-2 py-1.5 text-sm">
            <b>{n.actor.name}</b> {n.message}
            <div className="text-[10px] text-muted-foreground">{new Date(n.createdAt).toLocaleString()}</div>
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Binary light/dark switch. Clicking reveals the new theme as a circle
 * expanding from the click point (see `toggleTheme` in ThemeProvider,
 * built on the View Transition API — https://beui.dev/components/motion/theme-toggle).
 */
export function ThemeToggle() {
  const { isDark, toggleTheme } = useTheme();

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      onClick={(e) => toggleTheme({ x: e.clientX, y: e.clientY })}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={isDark ? 'dark' : 'light'}
          initial={{ rotate: -90, opacity: 0, scale: 0.5 }}
          animate={{ rotate: 0, opacity: 1, scale: 1 }}
          exit={{ rotate: 90, opacity: 0, scale: 0.5 }}
          transition={{ duration: 0.25, ease: 'easeInOut' }}
          className="flex"
        >
          {isDark ? <Moon /> : <Sun />}
        </motion.span>
      </AnimatePresence>
    </Button>
  );
}

/** Dropdown for the non-binary theme variants (black / system) + accent color. */
export function AccentMenu() {
  const { theme, accent, setTheme, setAccent } = useTheme();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Theme colors">
          <Palette />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem onClick={() => setTheme('black')}>
          <MoonStar /> Black {theme === 'black' && <Check className="ml-auto size-3.5" />}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme('system')}>
          <SunMoon /> System {theme === 'system' && <Check className="ml-auto size-3.5" />}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs text-muted-foreground">Accent color</DropdownMenuLabel>
        <div className="grid grid-cols-4 gap-1.5 px-2 pb-2 pt-1">
          {ACCENTS.map((a) => (
            <button
              key={a.id}
              aria-label={`${a.label} accent`}
              title={a.label}
              className={`flex size-8 items-center justify-center rounded-full transition-transform hover:scale-110 ${
                accent === a.id ? 'ring-2 ring-ring ring-offset-2 ring-offset-popover' : ''
              }`}
              style={{ background: a.color }}
              onClick={() => setAccent(a.id)}
            >
              {accent === a.id && <Check className="size-4 text-white" />}
            </button>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ProfileMenu() {
  const user = useAuthStore((s) => s.user);
  const { logout } = useAuth();
  const [profileOpen, setProfileOpen] = useState(false);

  if (!user) return null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button aria-label="Profile menu">
            <Avatar>
              <AvatarImage src={user.avatarUrl} />
              <AvatarFallback>{user.name.slice(0, 2).toUpperCase()}</AvatarFallback>
            </Avatar>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuLabel>
            <div className="truncate">{user.name}</div>
            <div className="truncate text-xs font-normal text-muted-foreground">{user.email}</div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setProfileOpen(true)}><User /> Profile</DropdownMenuItem>
          <DropdownMenuItem onClick={() => void logout()}><LogOut /> Sign out</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ProfileDialog open={profileOpen} onOpenChange={setProfileOpen} />
    </>
  );
}

/** Edit display name + upload avatar (stored on Google Drive). */
function ProfileDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const [name, setName] = useState(user?.name ?? '');
  const fileRef = useRef<HTMLInputElement>(null);

  const save = useMutation({
    mutationFn: () => authApi.updateProfile({ name: name.trim() }),
    onSuccess: (updated) => {
      setUser(updated);
      onOpenChange(false);
      toast.success('Profile updated');
    },
    onError: (err) => toast.error(apiErrorMessage(err)),
  });

  const upload = useMutation({
    mutationFn: (file: File) => authApi.uploadAvatar(file),
    onSuccess: (updated) => {
      setUser(updated);
      toast.success('Avatar updated');
    },
    onError: (err) => toast.error(apiErrorMessage(err)),
  });

  if (!user) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Profile</DialogTitle>
          <DialogDescription>
            {user.isEmailVerified ? 'Email verified ✓' : 'Email not verified yet'}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-4">
          <button onClick={() => fileRef.current?.click()} aria-label="Change avatar"
            className="rounded-full ring-offset-2 transition-shadow hover:ring-2 hover:ring-ring">
            <Avatar className="size-16">
              <AvatarImage src={user.avatarUrl} />
              <AvatarFallback className="text-lg">{user.name.slice(0, 2).toUpperCase()}</AvatarFallback>
            </Avatar>
          </button>
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="profile-name">Name</Label>
            <Input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) upload.mutate(file);
          }} />

        {!user.isEmailVerified && (
          <Button variant="outline" size="sm"
            onClick={() => authApi.resendVerification().then(() => toast.success('Verification email sent'))}>
            Resend verification email
          </Button>
        )}

        <DialogFooter>
          <Button onClick={() => save.mutate()} disabled={!name.trim() || save.isPending}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
