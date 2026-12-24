// 오프라인에서도 열리게 파일을 저장해 둡니다. 새 버전이 올라오면 다음 실행 때 바뀝니다.
const CACHE = "gagyebu-v0.1.2";
const FILES = ["./", "index.html", "app.css", "js/parser.js", "js/categorize.js", "js/demo.js", "js/app.js", "manifest.json", "icon.svg", "icon-180.png", "icon-192.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))); self.clients.claim(); });
// 네트워크 먼저, 안 되면 저장본
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
