// 离线缓存：地铁、地下车库、电梯里没信号时，页面还能打开
// 策略是「先给缓存的旧版本，同时后台偷偷更新」，
// 所以更新 index.html 之后，她第二次打开才是新的（第一次仍在跑旧缓存）。
const CACHE = "nav4her-v1";
const ASSETS = ["./", "./index.html", "./icon-180.png", "./manifest.webmanifest"];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS))
      .catch(() => {})              // 某个资源 404 也不影响安装
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  // 只接管自己的页面资源；高德/苹果/百度的链接不拦
  if (url.origin !== self.location.origin) return;

  // 云配置文件永远走网络，否则会拿到旧配置（这个文件就是靠它更新地点的）
  if (url.pathname.endsWith("cloud.json")) return;

  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      const network = fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => hit);
      return hit || network;
    })
  );
});
