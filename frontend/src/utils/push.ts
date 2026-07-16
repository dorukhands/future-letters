// Push notification client — web only (iOS 16.4+ Safari PWA supported)
import { Platform } from "react-native";

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL || "";

// Convert base64url VAPID key to Uint8Array (required by PushManager)
function urlB64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  // @ts-ignore - web
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function isPushSupported(): boolean {
  if (Platform.OS !== "web") return false;
  // @ts-ignore
  return typeof window !== "undefined"
    // @ts-ignore
    && "serviceWorker" in navigator
    // @ts-ignore
    && "PushManager" in window
    // @ts-ignore
    && "Notification" in window;
}

export function currentPermission(): NotificationPermission | "unsupported" {
  if (!isPushSupported()) return "unsupported";
  // @ts-ignore
  return Notification.permission;
}

async function getRegistration(): Promise<ServiceWorkerRegistration> {
  // @ts-ignore
  const existing = await navigator.serviceWorker.getRegistration("/sw.js");
  if (existing) return existing;
  // @ts-ignore
  return navigator.serviceWorker.register("/sw.js");
}

/**
 * Ask for notification permission, subscribe to push, send subscription to backend.
 * Returns "granted" | "denied" | "unsupported" | "error"
 */
export async function subscribeToPush(): Promise<string> {
  if (!isPushSupported()) return "unsupported";

  try {
    // @ts-ignore
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return permission;

    // Get VAPID public key from backend
    const keyRes = await fetch(`${BASE}/api/push/public-key`);
    const { key } = await keyRes.json();
    if (!key) throw new Error("no vapid key");

    const registration = await getRegistration();
    // Small delay to let the SW become active
    await new Promise((r) => setTimeout(r, 300));

    const sub = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlB64ToUint8Array(key),
    });

    // Send subscription to backend
    const subJson = sub.toJSON();
    await fetch(`${BASE}/api/push/subscribe`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(subJson),
    });

    return "granted";
  } catch (e) {
    console.warn("push subscribe error", e);
    return "error";
  }
}
