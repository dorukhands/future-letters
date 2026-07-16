// Runtime PWA head injection — works in both dev preview AND production export.
// Fixes: apple-touch-icon, manifest, service worker registration.
import { useEffect } from "react";
import { Platform } from "react-native";

export default function useWebPWA() {
  useEffect(() => {
    if (Platform.OS !== "web") return;
    // @ts-ignore
    if (typeof document === "undefined") return;

    const ensure = (
      selector: string,
      tag: string,
      attrs: Record<string, string>,
    ) => {
      // @ts-ignore
      let el = document.querySelector(selector);
      if (!el) {
        // @ts-ignore
        el = document.createElement(tag);
        // @ts-ignore
        document.head.appendChild(el);
      }
      Object.entries(attrs).forEach(([k, v]) => {
        // @ts-ignore
        el.setAttribute(k, v);
      });
    };

    // Title
    // @ts-ignore
    document.title = "Дарья";

    // PWA & iOS meta
    ensure('meta[name="theme-color"]', "meta", { name: "theme-color", content: "#050505" });
    ensure('meta[name="apple-mobile-web-app-capable"]', "meta", {
      name: "apple-mobile-web-app-capable",
      content: "yes",
    });
    ensure('meta[name="mobile-web-app-capable"]', "meta", {
      name: "mobile-web-app-capable",
      content: "yes",
    });
    ensure('meta[name="apple-mobile-web-app-status-bar-style"]', "meta", {
      name: "apple-mobile-web-app-status-bar-style",
      content: "black-translucent",
    });
    ensure('meta[name="apple-mobile-web-app-title"]', "meta", {
      name: "apple-mobile-web-app-title",
      content: "Дарья",
    });

    // Icons
    ensure('link[rel="apple-touch-icon"]', "link", {
      rel: "apple-touch-icon",
      href: "/apple-touch-icon.png",
    });
    ensure('link[rel="icon"][sizes="192x192"]', "link", {
      rel: "icon",
      type: "image/png",
      sizes: "192x192",
      href: "/icon-192.png",
    });

    // Manifest
    ensure('link[rel="manifest"]', "link", { rel: "manifest", href: "/manifest.json" });

    // Register service worker
    // @ts-ignore
    if ("serviceWorker" in navigator) {
      // @ts-ignore
      navigator.serviceWorker.register("/sw.js").catch((e: any) => {
        console.warn("sw registration failed", e);
      });
    }
  }, []);
}
