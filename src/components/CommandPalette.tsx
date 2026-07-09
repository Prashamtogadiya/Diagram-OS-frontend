/**
 * Global command palette (Ctrl/Cmd+K): navigate boards, switch tools,
 * toggle canvas settings, change theme.
 */
import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Grid3X3, Hand, LayoutDashboard, Magnet, Moon, MousePointer2, Plus,
  Presentation, Square, Sun, SunMoon, Type,
} from 'lucide-react';
import {
  CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut,
} from '@/components/ui/command';
import { useTheme } from '@/components/theme/ThemeProvider';
import { modKey } from '@/lib/platform';
import { boardsApi } from '@/services/api/boards.api';
import { useAuthStore } from '@/store/authStore';
import { useCanvasStore } from '@/features/editor/store/canvasStore';

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { setTheme } = useTheme();
  const user = useAuthStore((s) => s.user);
  const inEditor = location.pathname.startsWith('/board/');

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      // e.key is undefined for some synthetic events (autofill, IME).
      if (e.key?.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const { data: boards = [] } = useQuery({
    queryKey: ['boards', false],
    queryFn: () => boardsApi.list(false),
    enabled: open && Boolean(user),
  });

  const run = (fn: () => void) => () => {
    fn();
    setOpen(false);
  };

  const canvasActions = useMemo(() => {
    if (!inEditor) return [];
    const store = useCanvasStore.getState();
    return [
      { icon: <MousePointer2 />, label: 'Tool: Select', shortcut: 'V', action: () => store.setTool('select') },
      { icon: <Hand />, label: 'Tool: Hand', shortcut: 'H', action: () => store.setTool('hand') },
      { icon: <Square />, label: 'Tool: Rectangle', shortcut: 'R', action: () => store.setTool('rect') },
      { icon: <Type />, label: 'Tool: Text', shortcut: 'T', action: () => store.setTool('text') },
      { icon: <Grid3X3 />, label: 'Toggle grid', shortcut: `${modKey}'`, action: () => store.toggleGrid() },
      { icon: <Magnet />, label: 'Toggle snap to grid', shortcut: '', action: () => store.toggleSnap() },
    ];
  }, [inEditor, open]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Search boards, commands…" />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        <CommandGroup heading="Navigation">
          <CommandItem onSelect={run(() => navigate('/'))}>
            <LayoutDashboard /> Dashboard
          </CommandItem>
          <CommandItem onSelect={run(() => navigate('/?create=1'))}>
            <Plus /> New board
          </CommandItem>
        </CommandGroup>

        {boards.length > 0 && (
          <CommandGroup heading="Boards">
            {boards.slice(0, 8).map((board) => (
              <CommandItem key={board.id} onSelect={run(() => navigate(`/board/${board.id}`))}>
                <Presentation /> {board.name}
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {canvasActions.length > 0 && (
          <CommandGroup heading="Canvas">
            {canvasActions.map((cmd) => (
              <CommandItem key={cmd.label} onSelect={run(cmd.action)}>
                {cmd.icon} {cmd.label}
                {cmd.shortcut && <CommandShortcut>{cmd.shortcut}</CommandShortcut>}
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        <CommandGroup heading="Theme">
          <CommandItem onSelect={run(() => setTheme('light'))}><Sun /> Light</CommandItem>
          <CommandItem onSelect={run(() => setTheme('dark'))}><Moon /> Dark</CommandItem>
          <CommandItem onSelect={run(() => setTheme('system'))}><SunMoon /> System</CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
