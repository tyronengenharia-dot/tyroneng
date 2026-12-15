// Obra Aberta: service worker do aplicativo (item 5.06). Só notificações:
// não guarda páginas nem dados no aparelho. Escopo: /painel/.
// A mensagem chega cifrada (Web Push) e traz { t: título, b: texto, u: link, tag }.

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', evento => evento.waitUntil(self.clients.claim()))

self.addEventListener('push', evento => {
  let d = {}
  try {
    d = evento.data ? evento.data.json() : {}
  } catch {
    d = { b: evento.data ? evento.data.text() : '' }
  }
  evento.waitUntil(
    self.registration.showNotification(d.t || 'Obra Aberta', {
      body: d.b || 'Há novidade na sua obra.',
      icon: '/painel/icone-192.png',
      badge: '/painel/selo-96.png',
      tag: d.tag || 'obra-aberta',
      lang: 'pt-BR',
      data: { url: d.u || '/painel' },
    }),
  )
})

self.addEventListener('notificationclick', evento => {
  evento.notification.close()
  const alvo = new URL((evento.notification.data && evento.notification.data.url) || '/painel', self.location.origin)
  // Só abre páginas do próprio painel
  if (alvo.origin !== self.location.origin || !alvo.pathname.startsWith('/painel')) return
  evento.waitUntil(
    (async () => {
      const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const j of janelas) {
        if (new URL(j.url).pathname.startsWith('/painel')) {
          await j.focus()
          if ('navigate' in j) {
            try {
              await j.navigate(alvo.href)
              return
            } catch {
              /* janela não controlada: abre outra abaixo */
            }
          } else return
        }
      }
      await self.clients.openWindow(alvo.href)
    })(),
  )
})

// O navegador renovou a inscrição: avisa o servidor (com a sessão do painel)
self.addEventListener('pushsubscriptionchange', evento => {
  evento.waitUntil(
    (async () => {
      const antiga = evento.oldSubscription
      const nova = evento.newSubscription || (antiga ? await self.registration.pushManager.subscribe(antiga.options) : null)
      if (!nova) return
      await fetch('/api/painel/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ acao: 'inscrever', inscricao: nova.toJSON(), antigo: antiga ? antiga.endpoint : undefined }),
      })
    })(),
  )
})
