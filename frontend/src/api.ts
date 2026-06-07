// API client for Sana Bıraktığım Zaman
import { storage } from "@/src/utils/storage";

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL || "";

export type Capsule = {
  id: string;
  type: "date" | "hidden";
  title: string;
  unlock_date?: string | null;
  trigger_label?: string | null;
  order: number;
  is_unlocked: boolean;
  has_video: boolean;
  mini_game_type?: string | null;
};

export type CapsuleFull = Capsule & {
  body: string;
  video_base64?: string | null;
  force_unlocked?: boolean;
  created_at?: string;
};

export async function listCapsules(): Promise<Capsule[]> {
  const res = await fetch(`${BASE}/api/capsules`);
  if (!res.ok) throw new Error("Couldn't load capsules");
  return res.json();
}

export async function getCapsule(id: string): Promise<CapsuleFull> {
  const res = await fetch(`${BASE}/api/capsules/${id}`);
  if (res.status === 423) throw new Error("It's not time yet");
  if (!res.ok) throw new Error("Couldn't open capsule");
  return res.json();
}

// Admin
const TOKEN_KEY = "admin_token";

export async function getAdminToken(): Promise<string | null> {
  return storage.secureGet(TOKEN_KEY, "");
}

export async function adminLogin(password: string): Promise<string> {
  const res = await fetch(`${BASE}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) throw new Error("Wrong password");
  const j = await res.json();
  await storage.secureSet(TOKEN_KEY, j.token);
  return j.token;
}

export async function adminLogout() {
  await storage.secureRemove(TOKEN_KEY);
}

async function authHeaders() {
  const token = await getAdminToken();
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

export async function adminListCapsules(): Promise<CapsuleFull[]> {
  const res = await fetch(`${BASE}/api/admin/capsules`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error("Couldn't load list");
  return res.json();
}

export async function adminCreate(payload: Partial<CapsuleFull>): Promise<CapsuleFull> {
  const res = await fetch(`${BASE}/api/admin/capsules`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Couldn't create");
  return res.json();
}

export async function adminUpdate(id: string, payload: Partial<CapsuleFull>): Promise<CapsuleFull> {
  const res = await fetch(`${BASE}/api/admin/capsules/${id}`, {
    method: "PUT",
    headers: await authHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Couldn't update");
  return res.json();
}

export async function adminDelete(id: string): Promise<void> {
  const res = await fetch(`${BASE}/api/admin/capsules/${id}`, {
    method: "DELETE",
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error("Couldn't delete");
}
