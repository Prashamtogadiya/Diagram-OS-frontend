/**
 * API resource types — mirrors backend DTOs.
 */
import type { CanvasElement } from './element';

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  isEmailVerified: boolean;
  provider: string;
  createdAt: string;
}

export interface Board {
  id: string;
  name: string;
  description?: string;
  owner: string;
  members: { user: string; role: 'owner' | 'editor' | 'viewer' }[];
  folder?: string;
  tags: string[];
  isStarred: boolean;
  isArchived: boolean;
  isLocked: boolean;
  thumbnailUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Comment {
  _id: string;
  board: string;
  author: { _id: string; name: string; email: string; avatarUrl?: string };
  parent?: string | null;
  elementId?: string;
  /** World-space canvas pin position (top-level pins only). */
  x?: number;
  y?: number;
  body: string;
  isResolved: boolean;
  createdAt: string;
}

export interface Version {
  _id: string;
  board: string;
  author: { _id: string; name: string; avatarUrl?: string };
  label: string;
  elementCount: number;
  createdAt: string;
}

export interface VersionDiff {
  added: number;
  removed: number;
  changed: number;
  versionCount: number;
  currentCount: number;
}

export interface BoardAnalytics {
  totalElements: number;
  elementsByType: { type: string; count: number }[];
  collaborators: number;
  comments: number;
  openComments: number;
  versions: number;
  activity: { user: string; action: string; at: string }[];
}

export interface Invitation {
  _id: string;
  board: { _id: string; name: string };
  invitedBy: { _id: string; name: string; avatarUrl?: string };
  role: 'editor' | 'viewer';
}

export interface NotificationItem {
  _id: string;
  actor: { _id: string; name: string; avatarUrl?: string };
  kind: 'mention' | 'comment' | 'invite' | 'share';
  board?: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface Template {
  _id: string;
  name: string;
  description?: string;
  category: string;
  isPublic: boolean;
  createdAt: string;
}

export type Scene = CanvasElement[];
