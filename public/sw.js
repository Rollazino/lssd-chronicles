self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {};
  }

  const title = typeof payload.title === "string" ? payload.title : "Novinka na webu LSSD";
  const options = {
    body: typeof payload.body === "string" ? payload.body : "Na webu přibyl nový obsah.",
    icon: "/images/lssd-logo.png",
    badge: "/favicon.ico",
    tag: typeof payload.tag === "string" ? payload.tag : undefined,
    data: { url: typeof payload.url === "string" ? payload.url : "/" },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const requestedUrl = event.notification.data?.url;
  const targetUrl = new URL(typeof requestedUrl === "string" ? requestedUrl : "/", self.location.origin);
  const safeUrl = targetUrl.origin === self.location.origin ? targetUrl.href : self.location.origin;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          void client.navigate(safeUrl);
          return client.focus();
        }
      }
      return self.clients.openWindow(safeUrl);
    }),
  );
});
