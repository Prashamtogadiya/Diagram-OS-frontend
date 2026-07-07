/**
 * Board / scene / comments / versions / analytics API calls.
 */
import { api } from './client';
import type {
  Board,
  BoardAnalytics,
  Comment,
  Invitation,
  NotificationItem,
  Scene,
  Template,
  Version,
  VersionDiff,
} from '@/types/api';

const unwrap = <T>(res: { data: { data: T } }): T => res.data.data;

export const boardsApi = {
  list: (archived = false) =>
    api.get<{ data: Board[] }>('/boards', { params: { archived } }).then(unwrap),
  search: (q: string) => api.get<{ data: Board[] }>('/boards/search', { params: { q } }).then(unwrap),
  get: (id: string) => api.get<{ data: Board }>(`/boards/${id}`).then(unwrap),
  create: (input: { name: string; description?: string; folder?: string; tags?: string[] }) =>
    api.post<{ data: Board }>('/boards', input).then(unwrap),
  update: (id: string, input: Partial<Pick<Board, 'name' | 'description' | 'folder' | 'tags' | 'isLocked'>>) =>
    api.patch<{ data: Board }>(`/boards/${id}`, input).then(unwrap),
  archive: (id: string, archived: boolean) =>
    api.post<{ data: Board }>(`/boards/${id}/archive`, { archived }).then(unwrap),
  uploadThumbnail: (id: string, file: File) => {
    const form = new FormData();
    form.append('thumbnail', file);
    return api.post<{ data: Board }>(`/boards/${id}/thumbnail`, form).then(unwrap);
  },
  star: (id: string) => api.post<{ data: Board }>(`/boards/${id}/star`).then(unwrap),
  duplicate: (id: string) => api.post<{ data: Board }>(`/boards/${id}/duplicate`).then(unwrap),
  remove: (id: string) => api.delete(`/boards/${id}`),

  invite: (id: string, email: string, role: 'editor' | 'viewer') =>
    api.post(`/boards/${id}/invite`, { email, role }),
  myInvitations: () => api.get<{ data: Invitation[] }>('/boards/invitations/me').then(unwrap),
  respondToInvitation: (id: string, accept: boolean) =>
    api.post<{ data: { boardId: string } }>(`/boards/invitations/${id}/respond`, { accept }).then(unwrap),
  previewInvitation: (id: string) =>
    api
      .get<{ data: { boardName: string; inviterName: string; email: string; status: string } }>(
        `/boards/invitations/${id}/preview`,
      )
      .then(unwrap),

  getScene: (id: string) => api.get<{ data: Scene }>(`/boards/${id}/elements`).then(unwrap),
  syncScene: (id: string, elements: Scene) => api.put(`/boards/${id}/elements`, { elements }),

  comments: (id: string) => api.get<{ data: Comment[] }>(`/boards/${id}/comments`).then(unwrap),
  addComment: (
    id: string,
    input: { body: string; parent?: string; elementId?: string; x?: number; y?: number; mentions?: string[] },
  ) => api.post<{ data: Comment }>(`/boards/${id}/comments`, input).then(unwrap),
  resolveComment: (id: string, commentId: string, isResolved: boolean) =>
    api.patch<{ data: Comment }>(`/boards/${id}/comments/${commentId}/resolve`, { isResolved }).then(unwrap),
  moveComment: (id: string, commentId: string, x: number, y: number) =>
    api.patch<{ data: Comment }>(`/boards/${id}/comments/${commentId}/position`, { x, y }).then(unwrap),
  deleteComment: (id: string, commentId: string) => api.delete(`/boards/${id}/comments/${commentId}`),

  versions: (id: string) => api.get<{ data: Version[] }>(`/boards/${id}/versions`).then(unwrap),
  createVersion: (id: string, label: string) =>
    api.post<{ data: Version }>(`/boards/${id}/versions`, { label }).then(unwrap),
  restoreVersion: (id: string, versionId: string) =>
    api.post<{ data: Scene }>(`/boards/${id}/versions/${versionId}/restore`).then(unwrap),
  diffVersion: (id: string, versionId: string) =>
    api.get<{ data: VersionDiff }>(`/boards/${id}/versions/${versionId}/diff`).then(unwrap),

  analytics: (id: string) => api.get<{ data: BoardAnalytics }>(`/boards/${id}/analytics`).then(unwrap),

  notifications: () =>
    api.get<{ data: { items: NotificationItem[]; unread: number } }>('/notifications').then(unwrap),
  markNotificationsRead: () => api.post('/notifications/read-all'),

  templates: () => api.get<{ data: Template[] }>('/templates').then(unwrap),
  instantiateTemplate: (templateId: string) =>
    api.post<{ data: Board }>(`/templates/${templateId}/instantiate`).then(unwrap),
  saveAsTemplate: (input: { boardId: string; name: string; description?: string; category?: string }) =>
    api.post('/templates', input),
};
