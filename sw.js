// Centro de Mando · Service Worker (V24): abre la app sin internet
const CACHE = "cm-shell-v24";
const SHELL = ["./", "./index.html"];
const SWR_HOSTS = ["www.gstatic.com", "fonts.googleapis.com", "fonts.gstatic.com"];

const FIREBASE = [
  "https://www.gstatic.com/firebasejs/10.13.1/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/10.13.1/firebase-auth-compat.js",
  "https://www.gstatic.com/firebasejs/10.13.1/firebase-firestore-compat.js",
];
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) =>
      Promise.all(
        SHELL.map((u) => c.add(u).catch(() => {})).concat(FIREBASE.map((u) => c.add(new Request(u, { mode: "no-cors" })).catch(() => {})))
      )
    ).then(() => self.skipWaiting())
  );
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

function withTimeout(p, ms) {
  return new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error("timeout")), ms);
    p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); });
  });
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // La página: red primero (siempre la versión nueva), caché si no hay internet.
  if (req.mode === "navigate") {
    e.respondWith(
      withTimeout(fetch(req), 6000)
        .then((res) => {
          if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put("./index.html", copy)); }
          return res;
        })
        .catch(() => caches.open(CACHE).then((c) => c.match("./index.html").then((m) => m || c.match("./"))))
    );
    return;
  }

  // Firebase SDK y fuentes: caché primero y se actualiza de fondo.
  if (url.origin === self.location.origin || SWR_HOSTS.indexOf(url.hostname) !== -1) {
    e.respondWith(
      caches.open(CACHE).then((c) =>
        c.match(req).then((cached) => {
          const net = fetch(req)
            .then((res) => { if (res && (res.ok || res.type === "opaque")) c.put(req, res.clone()); return res; })
            .catch(() => cached);
          return cached || net;
        })
      )
    );
  }
});
