const CACHE_NAME = 'delivery-app-v1';
const ASSETS_TO_CACHE = [
  '/',
  '/static/css/style.css',
  '/static/js/app.js',
  '/static/manifest.json'
];

// تخزين الملفات أول ما التطبيق يتسطّب
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
});

// تشغيل التطبيق من الكاش لو مفيش نت
self.addEventListener('fetch', (event) => {
  // لو الطلب لـ API (زي إرسال أوردر)، متخزنهوش في الكاش، لازم نت
  if (event.request.url.includes('/api/')) {
    return; 
  }
  
  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request);
    })
  );
});
