import { io, type Socket } from 'socket.io-client';
import type { RoomPublicInfo } from '../types';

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

const SESSION_PREFIX = 'midnight_island_room_v2_';
const LAST_ROOM_KEY = 'midnight_island_last_room_v2';

export interface SavedSession {
  room: string;
  token: string;
  seat: 0 | 1;
  role: 'boyfriend' | 'girlfriend';
}

// Persistent localStorage keyed by roomId so page refreshes & reopening the link restore exact identity!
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
  const match = trimmed.match(/\/join\/([a-zA-Z0-9_-]+)/i);
  if (match) return match[1].toUpperCase();
  return trimmed.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase().slice(0, 32);
}

export function buildInviteUrl(roomId: string): string {
  return `${window.location.origin}/join/${encodeURIComponent(roomId)}`;
}
