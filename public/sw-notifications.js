/* Додатковий код service worker (підключається у згенерований SW через workbox.importScripts). */

// Push із сервера (GitHub Actions → Web Push): показуємо сповіщення в панелі телефону,
// навіть коли застосунок закритий. На iOS обов'язково показати сповіщення в межах події push.
self.addEventListener('push', function (event) {
  var data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { title: 'Ритм Дня', body: event.data ? event.data.text() : '' };
  }
  var title = data.title || 'Ритм Дня';
  var options = {
    body: data.body || 'Час повторити слово',
    icon: './pwa-192x192.png',
    badge: './pwa-192x192.png',
    tag: data.tag || 'rytm-word-reminder',
    renotify: true,
    data: { wordId: data.wordId || null },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var wordId = event.notification && event.notification.data && event.notification.data.wordId;
  var targetUrl = wordId ? './?repeatWordId=' + encodeURIComponent(String(wordId)) : './';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(function (clientList) {
        for (var i = 0; i < clientList.length; i++) {
          var client = clientList[i];
          if ('focus' in client) {
            return client.focus().then(function (focused) {
              if (wordId) {
                (focused || client).postMessage({ type: 'OPEN_REPEAT_WORD', wordId: Number(wordId) });
              }
            });
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});

// Якщо система змінила push-підписку — це подія pushsubscriptionchange; застосунок
// відновить підписку при наступному відкритті (див. ensurePushRegistered).
