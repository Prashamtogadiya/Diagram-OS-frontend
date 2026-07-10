/**
 * Board editor route: loads board + scene, wires realtime, autosave and
 * shortcuts, and composes the canvas with its floating UI (toolbars,
 * docks, minimap, context menu, presentation overlay).
 *
 * Also serves logged-out guests: with `guest`, it runs against a local
 * scratch board persisted in localStorage (no queries, no realtime), and
 * gates save/share/download behind a sign-in modal.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import type Konva from 'konva';
import {
  Copy, ClipboardPaste, CopyPlus, Group, Lock, Trash2, Type, Ungroup,
} from 'lucide-react';
import {
  ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator,
  ContextMenuShortcut, ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { AuthGateDialog } from '@/features/auth/AuthGateDialog';
import { modKey } from '@/lib/platform';
import { boardsApi } from '@/services/api/boards.api';
import { useAuthStore } from '@/store/authStore';
import type { Board } from '@/types/api';
import { CanvasStage } from './canvas/CanvasStage';
import { CanvasComments } from './canvas/CanvasComments';
import { Minimap } from './canvas/Minimap';
import { Rulers } from './canvas/Rulers';
import { EditorTopBar } from './EditorTopBar';
import { PresentationMode } from './presentation/PresentationMode';
import { SidePanel } from './sidebar/SidePanel';
import { DrawOptionsPanel } from './toolbar/DrawOptionsPanel';
import { SimulationControl } from './toolbar/SimulationControl';
import { StylePanel } from './toolbar/StylePanel';
import { Toolbar } from './toolbar/Toolbar';
import { ZoomControls } from './toolbar/ZoomControls';
import { useAutosave } from './hooks/useAutosave';
import { useCanvasShortcuts } from './hooks/useCanvasShortcuts';
import { useRealtime } from './hooks/useRealtime';
import { useCanvasStore } from './store/canvasStore';
import { useFlowStore } from './store/flowStore';
import { seedZ } from './utils/elementFactory';
import { convertSelectionToText } from './utils/handwritingToText';
import { LOCAL_BOARD_ID, loadGuestName, loadGuestScene, saveGuestName, setPendingMigrate } from './utils/guestBoard';

/** Synthetic board object for the logged-out local scratch board. */
const guestBoard = (name: string): Board => ({
  id: LOCAL_BOARD_ID,
  name,
  owner: '',
  members: [],
  tags: [],
  isStarred: false,
  isArchived: false,
  isLocked: false,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

export function EditorPage({ guest = false }: { guest?: boolean } = {}) {
  const { boardId } = useParams<{ boardId: string }>();
  const stageRef = useRef<Konva.Stage | null>(null);
  const [presenting, setPresenting] = useState(false);
  // World point where the comment tool asked to drop a pin (opens composer).
  const [pendingComment, setPendingComment] = useState<{ x: number; y: number } | null>(null);
  const [gateOpen, setGateOpen] = useState(false);
  const [gateReason, setGateReason] = useState('save');
  const [guestName, setGuestName] = useState(loadGuestName);
  const user = useAuthStore((s) => s.user);

  const { data: fetchedBoard } = useQuery({
    queryKey: ['board', boardId],
    queryFn: () => boardsApi.get(boardId as string),
    enabled: Boolean(boardId) && !guest,
  });

  const { data: scene, isLoading: sceneLoading } = useQuery({
    queryKey: ['scene', boardId],
    queryFn: () => boardsApi.getScene(boardId as string),
    enabled: Boolean(boardId) && !guest,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  const board = guest ? guestBoard(guestName) : fetchedBoard;

  // Load the scene into the canvas store exactly once per board visit.
  useEffect(() => {
    if (guest) {
      const local = loadGuestScene();
      useCanvasStore.getState().loadScene(LOCAL_BOARD_ID, local);
      seedZ(local);
      // Guests draw on a dark canvas — default the pencil to white so
      // strokes are visible out of the box.
      useCanvasStore.getState().setDrawPreset({ stroke: '#ffffff' });
      return () => useCanvasStore.getState().reset();
    }
    if (boardId && scene) {
      useCanvasStore.getState().loadScene(boardId, scene);
      seedZ(scene);
    }
    return () => useCanvasStore.getState().reset();
  }, [guest, boardId, scene]);

  const myRole = board?.members.find((m) => m.user === user?.id)?.role ??
    (board?.owner === user?.id ? 'owner' : 'viewer');
  const readOnly = guest ? false : (myRole === 'viewer' || Boolean(board?.isLocked && myRole !== 'owner'));

  useRealtime(guest ? undefined : boardId);
  useAutosave(boardId, !readOnly, guest);
  useCanvasShortcuts(!presenting && !readOnly);

  // Stop any running flow simulation when leaving the board (the flow store
  // is a module singleton, so it would otherwise persist across boards).
  useEffect(() => () => useFlowStore.getState().stop(), []);

  const tool = useCanvasStore((s) => s.tool);
  const isDrawTool = tool === 'pencil' || tool === 'highlighter' || tool === 'fade' || tool === 'brush';
  const inkSelected = useCanvasStore((s) =>
    s.selectedIds.some((id) => s.elements[id]?.type === 'draw' && !s.elements[id].locked),
  );

  /** Open the sign-in gate and remember to migrate local work afterwards. */
  const requireAuth = useMemo(
    () => (reason: string) => {
      setPendingMigrate(true);
      setGateReason(reason);
      setGateOpen(true);
    },
    [],
  );

  const renameGuest = (name: string): void => {
    const next = name.trim() || 'Untitled board';
    setGuestName(next);
    saveGuestName(next);
  };

  if (!guest && (!board || sceneLoading)) {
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
            <CanvasStage readOnly={readOnly} stageRef={stageRef} onPlaceComment={setPendingComment} />
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onClick={() => store.copySelection()}>
            <Copy /> Copy <ContextMenuShortcut>{modKey}C</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem onClick={() => store.paste()}>
            <ClipboardPaste /> Paste <ContextMenuShortcut>{modKey}V</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem onClick={() => store.duplicateSelection()}>
            <CopyPlus /> Duplicate <ContextMenuShortcut>{modKey}D</ContextMenuShortcut>
          </ContextMenuItem>
          {inkSelected && (
            <ContextMenuItem onClick={() => void convertSelectionToText()}>
              <Type /> Convert to text
            </ContextMenuItem>
          )}
          <ContextMenuSeparator />
          <ContextMenuItem onClick={() => store.groupSelection()}>
            <Group /> Group <ContextMenuShortcut>{modKey}G</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem onClick={() => store.ungroupSelection()}>
            <Ungroup /> Ungroup <ContextMenuShortcut>⇧{modKey}G</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem onClick={() => store.setLocked(useCanvasStore.getState().selectedIds, true)}>
            <Lock /> Lock <ContextMenuShortcut>⇧{modKey}L</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem className="text-destructive"
            onClick={() => store.deleteElements(useCanvasStore.getState().selectedIds)}>
            <Trash2 /> Delete <ContextMenuShortcut>⌫</ContextMenuShortcut>
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>

      {!presenting && board && (
        <>
          <EditorTopBar
            board={board}
            stageRef={stageRef}
            onPresent={() => {
              useFlowStore.getState().stop();
              setPresenting(true);
            }}
            guest={guest}
            onRequireAuth={requireAuth}
            onRenameGuest={renameGuest}
          />
          <SidePanel boardId={board.id} guest={guest} />
          {!guest && (
            <CanvasComments
              boardId={board.id}
              // Only surface the composer while the comment tool is active;
              // switching tools discards an unplaced pin.
              pending={tool === 'comment' ? pendingComment : null}
              onClearPending={() => setPendingComment(null)}
            />
          )}
          {!readOnly && <Toolbar />}
          {!readOnly && (isDrawTool ? <DrawOptionsPanel /> : <StylePanel />)}
          <SimulationControl />
          <ZoomControls />
          <Minimap />
          <Rulers />
        </>
      )}

      {presenting && <PresentationMode onExit={() => setPresenting(false)} />}

      <AuthGateDialog open={gateOpen} onOpenChange={setGateOpen} reason={gateReason} />
    </div>
  );
}
