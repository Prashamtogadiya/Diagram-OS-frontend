/**
 * Request-flow simulation state — deliberately separate from the canvas
 * store so playback never touches element history, autosave or realtime.
 * It's view-only ephemeral state: nothing here is persisted or broadcast.
 */
import { create } from 'zustand';

const SPEEDS = [0.5, 1, 2] as const;

interface FlowState {
  /** Whether the flow animation is currently playing. */
  active: boolean;
  /** Playback speed multiplier. */
  speed: number;
  toggle: () => void;
  stop: () => void;
  cycleSpeed: () => void;
}

export const useFlowStore = create<FlowState>((set, get) => ({
  active: false,
  speed: 1,
  toggle: () => set({ active: !get().active }),
  stop: () => set({ active: false }),
  cycleSpeed: () =>
    set({ speed: SPEEDS[(SPEEDS.indexOf(get().speed as (typeof SPEEDS)[number]) + 1) % SPEEDS.length] }),
}));
