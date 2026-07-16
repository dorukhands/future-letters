/* Service Worker for Push Notifications
   Registered by /src/utils/push.ts on web only.
*/

self.addEventListener("push", function (event) {
  let data = { title: "💌 Yeni bir mektup", body: "Sana bıraktığım bir şey açıldı", url: "/timeline" };
  if (event.data) {
    try {
      data = { ...data, ...event.data.json() };
    } catch (e) {
      // Fallback if payload isn't JSON
      try {
        data.body = event.data.text();
      } catch (_) {}
    }
  }

  const options = {
    body: data.body,
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    vibrate: [200, 100, 200],
    tag: "capsule-unlock",
    renotify: true,
    data: { url: data.url || "/" },
  };

  event.waitUntil(self.registration.showNotification(data.title, options));
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
      for (const c of list) {
        if ("focus" in c) {
          c.navigate(target);
          return c.focus();
        }
      }
      if (clients.openWindow) return clients.openWindow(target);
    })
  );
});

self.addEventListener("install", function () {
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(clients.claim());
});
