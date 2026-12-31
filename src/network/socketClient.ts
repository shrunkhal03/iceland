import { io, type Socket } from 'socket.io-client';
import type { CinemaState, CinemaVideoItem, MemoryCategory, MemoryPhoto, MemoryReactionType, RoomPublicInfo } from '../types';

const SERVER_URL = import.meta.env.VITE_SERVER_URL || '';

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(SERVER_URL || window.location.origin, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 700,
      reconnectionDelayMax: 4000,
    });
  }
  return socketInstance;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}

export function getApiBase(): string {
  return SERVER_URL || window.location.origin;
}

export function resolveMediaUrl(url?: string, roomToken?: string): string {
  if (!url) return '';
  const base = url.startsWith('http') || url.startsWith('data:') ? url : `${getApiBase()}${url}`;
  if (!roomToken || url.startsWith('data:') || url.includes('token=')) return base;
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}token=${encodeURIComponent(roomToken)}`;
}

export async function fetchRoomInfo(roomId: string): Promise<RoomPublicInfo | null> {
  try {
    const res = await fetch(`${getApiBase()}/api/rooms/${encodeURIComponent(roomId)}`);
    if (!res.ok) return null;
    return (await res.json()) as RoomPublicInfo;
  } catch {
    return null;
  }
}

export async function uploadRoomAudio(
  roomId: string,
  file: File
): Promise<{ track?: { id: string; title: string; kind: 'upload'; url: string }; error?: string }> {
  try {
    const res = await fetch(
      `${getApiBase()}/api/rooms/${encodeURIComponent(roomId)}/audio?name=${encodeURIComponent(file.name)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'audio/mpeg',
        },
        body: file,
      }
    );
    return (await res.json()) as {
      track?: { id: string; title: string; kind: 'upload'; url: string };
      error?: string;
    };
  } catch {
    return { error: 'Upload failed. Please try a smaller MP3 file.' };
  }
}

export async function uploadCouplePhoto(
  roomId: string,
  token: string,
  file: File
): Promise<{ url?: string; error?: string }> {
  try {
    const res = await fetch(
      `${getApiBase()}/api/rooms/${encodeURIComponent(roomId)}/couple-photo?name=${encodeURIComponent(file.name)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'image/jpeg',
          'x-island-token': token,
        },
        body: file,
      }
    );
    return (await res.json()) as { url?: string; error?: string };
  } catch {
    return { error: 'Photo upload failed. Please try a smaller image.' };
  }
}

// High-quality client-side image compression before uploading (preserves crispness & cuts mobile upload size!)
export async function compressImageFile(file: File, maxDim = 1600, quality = 0.86): Promise<Blob> {
  return new Promise((resolve) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(file);
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => resolve(blob || file),
        file.type === 'image/png' ? 'image/webp' : 'image/jpeg',
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      resolve(file);
    };
    img.src = objUrl;
  });
}

export async function uploadCinemaVideo(
  roomId: string,
  token: string,
  file: File,
  title: string
): Promise<{ video?: CinemaVideoItem; cinema?: CinemaState; error?: string }> {
  try {
    const params = new URLSearchParams({ name: file.name, title });
    const res = await fetch(
      `${getApiBase()}/api/rooms/${encodeURIComponent(roomId)}/video?${params.toString()}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'video/mp4',
          'x-island-token': token,
        },
        body: file,
      }
    );
    return (await res.json()) as { video?: CinemaVideoItem; cinema?: CinemaState; error?: string };
  } catch {
    return { error: 'Video upload failed. Please try an MP4/WebM file under 60 MB.' };
  }
}

export async function uploadMemoryPhoto(
  roomId: string,
  token: string,
  file: File | Blob,
  meta: { title: string; caption: string; date: string; category?: MemoryCategory; fileName?: string }
): Promise<{ memory?: MemoryPhoto; error?: string }> {
  try {
    const payload = file instanceof File ? await compressImageFile(file) : file;
    const params = new URLSearchParams({
      name: meta.fileName || (file instanceof File ? file.name : 'memory.jpg'),
      title: meta.title,
      caption: meta.caption,
      date: meta.date,
      category: meta.category || 'dates',
    });
    const res = await fetch(
      `${getApiBase()}/api/rooms/${encodeURIComponent(roomId)}/memories?${params.toString()}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': payload.type || 'image/jpeg',
          'x-island-token': token,
        },
        body: payload,
      }
    );
    return (await res.json()) as { memory?: MemoryPhoto; error?: string };
  } catch {
    return { error: 'Memory upload failed. Please try a smaller image.' };
  }
}

export async function updateMemoryPhoto(
  roomId: string,
  token: string,
  photoId: string,
  patch: { title?: string; caption?: string; date?: string; category?: MemoryCategory }
): Promise<{ memory?: MemoryPhoto; error?: string }> {
  try {
    const res = await fetch(
      `${getApiBase()}/api/rooms/${encodeURIComponent(roomId)}/memories/${encodeURIComponent(photoId)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-island-token': token,
        },
        body: JSON.stringify(patch),
      }
    );
    return (await res.json()) as { memory?: MemoryPhoto; error?: string };
  } catch {
    return { error: 'Could not update memory.' };
  }
}

export async function deleteMemoryPhoto(
  roomId: string,
  token: string,
  photoId: string
): Promise<{ ok?: boolean; error?: string }> {
  try {
    const res = await fetch(
      `${getApiBase()}/api/rooms/${encodeURIComponent(roomId)}/memories/${encodeURIComponent(photoId)}`,
      {
        method: 'DELETE',
        headers: {
          'x-island-token': token,
        },
      }
    );
    return (await res.json()) as { ok?: boolean; error?: string };
  } catch {
    return { error: 'Could not delete photo.' };
  }
}

export async function reactMemoryPhoto(
  roomId: string,
  token: string,
  photoId: string,
  reaction: MemoryReactionType
): Promise<{ memory?: MemoryPhoto; error?: string }> {
  try {
    const res = await fetch(
      `${getApiBase()}/api/rooms/${encodeURIComponent(roomId)}/memories/${encodeURIComponent(photoId)}/react`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-island-token': token,
        },
        body: JSON.stringify({ reaction }),
      }
    );
    return (await res.json()) as { memory?: MemoryPhoto; error?: string };
  } catch {
    return { error: 'Could not save reaction.' };
  }
}

const SESSION_PREFIX = 'midnight_island_room_v2_';
const LAST_ROOM_KEY = 'midnight_island_last_room_v2';

export interface SavedSession {
  room: string;
  token: string;
  seat: 0 | 1;
  role: 'boyfriend' | 'girlfriend';
}

export function saveRoomSession(session: SavedSession) {
  try {
    const key = SESSION_PREFIX + session.room.toUpperCase();
    localStorage.setItem(key, JSON.stringify(session));
    localStorage.setItem(LAST_ROOM_KEY, session.room.toUpperCase());
  } catch {
    // ignore storage errors
  }
}

export function loadRoomSession(roomId?: string): SavedSession | null {
  try {
    const id = roomId?.toUpperCase() || localStorage.getItem(LAST_ROOM_KEY) || '';
    if (!id) return null;
    const raw = localStorage.getItem(SESSION_PREFIX + id);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedSession;
    if (!parsed?.room || !parsed?.token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearRoomSession(roomId?: string) {
  try {
    if (roomId) {
      localStorage.removeItem(SESSION_PREFIX + roomId.toUpperCase());
    }
    localStorage.removeItem(LAST_ROOM_KEY);
  } catch {
    // ignore
  }
}

export function extractRoomIdFromInput(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/(?:join|island)\/([a-zA-Z0-9_-]+)/i);
  if (match) return match[1].toUpperCase();
  return trimmed.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase().slice(0, 32);
}

export function buildInviteUrl(roomId: string): string {
  return `${window.location.origin}/island/${encodeURIComponent(roomId)}`;
}
