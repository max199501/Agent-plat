// AI Agent平台 - Service Worker
// 提供PWA离线缓存支持

const CACHE_NAME = 'ai-agent-platform-v1';
const STATIC_CACHE = 'static-v1';
const API_CACHE = 'api-v1';

// 需要缓存的静态资源
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/static/'
];

// 安装事件 - 预缓存关键资源
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then((cache) => {
        return cache.addAll(PRECACHE_URLS);
      })
      .then(() => {
        return self.skipWaiting();
      })
  );
});

// 激活事件 - 清理旧缓存
self.addEventListener('activate', (event) => {
  const cacheWhitelist = [CACHE_NAME, STATIC_CACHE, API_CACHE];

  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheWhitelist.indexOf(cacheName) === -1) {
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      return self.clients.claim();
    })
  );
});

// 网络请求拦截
self.addEventListener('fetch', (event) => {
  const requestUrl = new URL(event.request.url);

  // API请求 - 网络优先，失败时使用缓存
  if (requestUrl.pathname.includes('/cloudfunctions/')) {
    event.respondWith(networkFirstStrategy(event.request));
    return;
  }

  // 静态资源 - 缓存优先
  if (
    requestUrl.pathname.match(/\.(js|css|png|jpg|jpeg|gif|svg|ico|woff2?)$/) ||
    requestUrl.pathname.startsWith('/static/')
  ) {
    event.respondWith(cacheFirstStrategy(event.request));
    return;
  }

  // 页面导航 - 网络优先
  if (event.request.mode === 'navigate') {
    event.respondWith(networkFirstStrategy(event.request));
    return;
  }

  // 其他请求
  event.respondWith(networkFirstStrategy(event.request));
});

/**
 * 网络优先策略
 */
async function networkFirstStrategy(request) {
  try {
    const networkResponse = await fetch(request);
    if (networkResponse && networkResponse.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, networkResponse.clone());
      return networkResponse;
    }
    throw new Error('Network response was not ok');
  } catch (error) {
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }
    // 返回离线页面
    return new Response('离线模式 - 部分功能不可用', {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
}

/**
 * 缓存优先策略
 */
async function cacheFirstStrategy(request) {
  const cachedResponse = await caches.match(request);
  if (cachedResponse) {
    return cachedResponse;
  }

  try {
    const networkResponse = await fetch(request);
    if (networkResponse && networkResponse.ok) {
      const cache = await caches.open(STATIC_CACHE);
      cache.put(request, networkResponse.clone());
      return networkResponse;
    }
  } catch (error) {
    console.error('Fetch failed:', error);
  }

  return cachedResponse;
}

// 监听消息
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  // 缓存最近20条对话记录
  if (event.data && event.data.type === 'CACHE_CONVERSATION') {
    const { conversationId, messages } = event.data;
    if (conversationId && messages) {
      caches.open(CACHE_NAME).then((cache) => {
        const response = new Response(JSON.stringify({
          conversationId,
          messages: messages.slice(-20), // 只缓存最近20条
          cachedAt: Date.now()
        }), {
          headers: { 'Content-Type': 'application/json' }
        });
        cache.put(`/conversation/${conversationId}`, response);
      });
    }
  }
});
