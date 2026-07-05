/**
 * Board editor route: loads board + scene, wires realtime, autosave and
 * shortcuts, and composes the canvas with its floating UI (toolbars,
 * docks, minimap, context menu, presentation overlay).
 */
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type Konva from 'konva';
import {
  Copy, ClipboardPaste, CopyPlus, Group, Lock, Trash2, Ungroup,
} from 'lucide-react';
import {
  ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator,
  ContextMenuShortcut, ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { boardsApi } from '@/services/api/boards.api';
import { useAuthStore } from '@/store/authStore';
import { CanvasStage } from './canvas/CanvasStage';
import { Minimap } from './canvas/Minimap';
import { EditorTopBar } from './EditorTopBar';
import { PresentationMode } from './presentation/PresentationMode';
import { SidePanel } from './sidebar/SidePanel';
import { DrawOptionsPanel } from './toolbar/DrawOptionsPanel';
import { StylePanel } from './toolbar/StylePanel';
import { Toolbar } from './toolbar/Toolbar';
import { ZoomControls } from './toolbar/ZoomControls';
import { useAutosave } from './hooks/useAutosave';
import { useCanvasShortcuts } from './hooks/useCanvasShortcuts';
import { useRealtime } from './hooks/useRealtime';
import { useCanvasStore } from './store/canvasStore';
import { seedZ } from './utils/elementFactory';

export function EditorPage() {
  const { boardId } = useParams<{ boardId: string }>();
  const stageRef = useRef<Konva.Stage | null>(null);
  const [presenting, setPresenting] = useState(false);
  const user = useAuthStore((s) => s.user);

  const { data: board } = useQuery({
    queryKey: ['board', boardId],
    queryFn: () => boardsApi.get(boardId as string),
    enabled: Boolean(boardId),
  });

  const { data: scene, isLoading: sceneLoading } = useQuery({
    queryKey: ['scene', boardId],
    queryFn: () => boardsApi.getScene(boardId as string),
    enabled: Boolean(boardId),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  // Load the scene into the canvas store exactly once per board visit.
  useEffect(() => {
    if (boardId && scene) {
      useCanvasStore.getState().loadScene(boardId, scene);
      seedZ(scene);
    }
    return () => useCanvasStore.getState().reset();
  }, [boardId, scene]);

  const myRole = board?.members.find((m) => m.user === user?.id)?.role ??
    (board?.owner === user?.id ? 'owner' : 'viewer');
  const readOnly = myRole === 'viewer' || Boolean(board?.isLocked && myRole !== 'owner');

  useRealtime(boardId);
  useAutosave(boardId, !readOnly);
  useCanvasShortcuts(!presenting && !readOnly);

  const tool = useCanvasStore((s) => s.tool);
  const isDrawTool = tool === 'pencil' || tool === 'highlighter' || tool === 'brush';

  if (!board || sceneLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-canvas">
        <div className="space-y-3">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-40 w-96" />
        </div>
      </div>
    );
  }

  const store = useCanvasStore.getState();

  return (
    <div className="relative h-screen w-screen overflow-hidden">
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <div className="absolute inset-0">
            <CanvasStage readOnly={readOnly} stageRef={stageRef} />
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onClick={() => store.copySelection()}>
            <Copy /> Copy <ContextMenuShortcut>⌘C</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem onClick={() => store.paste()}>
            <ClipboardPaste /> Paste <ContextMenuShortcut>⌘V</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem onClick={() => store.duplicateSelection()}>
            <CopyPlus /> Duplicate <ContextMenuShortcut>⌘D</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem onClick={() => store.groupSelection()}>
            <Group /> Group <ContextMenuShortcut>⌘G</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem onClick={() => store.ungroupSelection()}>
            <Ungroup /> Ungroup <ContextMenuShortcut>⇧⌘G</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem onClick={() => store.setLocked(useCanvasStore.getState().selectedIds, true)}>
            <Lock /> Lock <ContextMenuShortcut>⇧⌘L</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem className="text-destructive"
            onClick={() => store.deleteElements(useCanvasStore.getState().selectedIds)}>
            <Trash2 /> Delete <ContextMenuShortcut>⌫</ContextMenuShortcut>
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>

      {!presenting && (
        <>
          <EditorTopBar board={board} stageRef={stageRef} onPresent={() => setPresenting(true)} />
          <SidePanel boardId={board.id} />
          {!readOnly && <Toolbar />}
          {!readOnly && (isDrawTool ? <DrawOptionsPanel /> : <StylePanel />)}
          <ZoomControls />
          <Minimap />
        </>
      )}

      {presenting && <PresentationMode onExit={() => setPresenting(false)} />}
    </div>
  );
}
