/**
 * Editor top bar: back navigation, board name (inline rename), save
 * state, presence avatars, share dialog, export/import menu, presenter
 * mode entry.
 */
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  Download,
  FileJson,
  FileText,
  Image as ImageIcon,
  Loader2,
  Play,
  Share2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import type Konva from 'konva';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ThemeMenu } from '@/features/dashboard/TopNav';
import { apiErrorMessage } from '@/services/api/client';
import { boardsApi } from '@/services/api/boards.api';
import type { Board } from '@/types/api';
import type { CanvasElement } from '@/types/element';
import { useCanvasStore } from './store/canvasStore';
import { exportJson, exportMarkdown, exportPng, exportSvg, generateSql, parseSceneJson } from './utils/exporters';
import { createImage } from './utils/elementFactory';

interface Props {
  board: Board;
  stageRef: React.RefObject<Konva.Stage | null>;
  onPresent: () => void;
}

export function EditorTopBar({ board, stageRef, onPresent }: Props) {
  const [name, setName] = useState(board.name);
  const [shareOpen, setShareOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isDirty = useCanvasStore((s) => s.isDirty);
  const collaborators = useCanvasStore((s) => s.collaborators);

  const renameMutation = useMutation({
    mutationFn: (newName: string) => boardsApi.update(board.id, { name: newName }),
    onError: (err) => toast.error(apiErrorMessage(err)),
  });

  const elements = (): CanvasElement[] => Object.values(useCanvasStore.getState().elements);

  const handleExportSql = (): void => {
    const sql = generateSql(elements());
    if (!sql) {
      toast.info('Add ER tables to generate SQL');
      return;
    }
    void navigator.clipboard.writeText(sql);
    toast.success('SQL copied to clipboard');
  };

  const handleImport = (file: File): void => {
    const reader = new FileReader();
    if (file.type === 'application/json') {
      reader.onload = () => {
        try {
          const scene = parseSceneJson(String(reader.result));
          useCanvasStore.getState().upsertElements(scene);
          toast.success(`Imported ${scene.length} elements`);
        } catch (err) {
          toast.error(apiErrorMessage(err));
        }
      };
      reader.readAsText(file);
    } else if (file.type.startsWith('image/')) {
      reader.onload = () => {
        const src = String(reader.result);
        const img = new window.Image();
        img.onload = () => {
          const { viewport } = useCanvasStore.getState();
          const x = (window.innerWidth / 2 - viewport.x) / viewport.scale - img.width / 4;
          const y = (window.innerHeight / 2 - viewport.y) / viewport.scale - img.height / 4;
          useCanvasStore.getState().upsertElements([createImage(x, y, src, img.width / 2, img.height / 2)]);
        };
        img.src = src;
      };
      reader.readAsDataURL(file);
    }
  };

  const unique = [...new Map(collaborators.map((c) => [c.userId, c])).values()];

  return (
    <>
      <div className="glass absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-2 rounded-xl px-2 py-1.5">
        <Button variant="ghost" size="icon-sm" asChild aria-label="Back to dashboard">
          <Link to="/"><ArrowLeft /></Link>
        </Button>

        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => name.trim() && name !== board.name && renameMutation.mutate(name.trim())}
          className="h-7 w-44 border-none bg-transparent text-center text-sm font-semibold shadow-none focus-visible:ring-1"
        />

        <span className="flex w-5 items-center justify-center text-muted-foreground" title={isDirty ? 'Saving…' : 'Saved'}>
          {isDirty ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
        </span>

        <div className="flex -space-x-1.5">
          {unique.slice(0, 5).map((c) => (
            <Avatar key={c.userId} className="size-6 border-2 border-card" title={c.name}>
              <AvatarFallback style={{ background: `${c.color}30`, color: c.color }}>
                {c.name.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
          ))}
        </div>

        <Button variant="ghost" size="sm" onClick={() => setShareOpen(true)}>
          <Share2 /> Share
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Export"><Download /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Export</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => stageRef.current && exportPng(stageRef.current, elements(), board.name)}>
              <ImageIcon /> PNG image
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => exportSvg(elements(), board.name)}>
              <ImageIcon /> SVG vector
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => exportJson(elements(), board.name)}>
              <FileJson /> JSON scene
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => exportMarkdown(elements(), board.name)}>
              <FileText /> Markdown
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleExportSql}>
              <FileText /> SQL (from ER tables)
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Import</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => fileInputRef.current?.click()}>
              <Upload /> JSON / image file
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <ThemeMenu />

        <Button size="sm" onClick={onPresent}>
          <Play /> Present
        </Button>
      </div>

      <input ref={fileInputRef} type="file" accept="application/json,image/*" className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleImport(file);
          e.target.value = '';
        }} />

      <ShareDialog board={board} open={shareOpen} onOpenChange={setShareOpen} />
    </>
  );
}

/** Invite collaborators by email with a role. */
function ShareDialog({
  board,
  open,
  onOpenChange,
}: {
  board: Board;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'editor' | 'viewer'>('editor');

  const inviteMutation = useMutation({
    mutationFn: () => boardsApi.invite(board.id, email.trim(), role),
    onSuccess: () => {
      toast.success(`Invitation sent to ${email}`);
      setEmail('');
      onOpenChange(false);
    },
    onError: (err) => toast.error(apiErrorMessage(err)),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share "{board.name}"</DialogTitle>
          <DialogDescription>Invite teammates by email. Editors can modify the board; viewers can only look.</DialogDescription>
        </DialogHeader>
        <div className="flex gap-2">
          <Input placeholder="teammate@company.com" type="email" value={email}
            onChange={(e) => setEmail(e.target.value)} className="flex-1" />
          <Select value={role} onValueChange={(v) => setRole(v as 'editor' | 'viewer')}>
            <SelectTrigger className="h-9 w-24"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="editor">Editor</SelectItem>
              <SelectItem value="viewer">Viewer</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <DialogFooter>
          <Button onClick={() => inviteMutation.mutate()} disabled={!email.trim() || inviteMutation.isPending}>
            Send invite
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
