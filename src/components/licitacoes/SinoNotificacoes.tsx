'use client'

// 2.089 · Sino da central de notificações na barra da Central, com quantas não lidas.
// O layout da Central não é refeito ao trocar de tela, então a contagem é lida aqui, no navegador,
// a cada troca de tela e depois de cada ação na central (evento EVENTO_NOTIFICACOES).
// Sem a migração 0068 ou com falha de leitura, o sino aparece sem número.
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { supabase } from '@/lib/supabaseClient'
import { comNovaTentativa } from '@/lib/licitacaoSessao'
import { EVENTO_NOTIFICACOES, ENDERECO_NOTIFICACOES } from '@/lib/licitacaoNotificacoes'
import { SinoLink } from '@/components/licitacoes/CentralNav'

export function SinoNotificacoes() {
  const caminho = usePathname() ?? ''
  const [naoLidas, setNaoLidas] = useState<number | null>(null)
  const [recontar, setRecontar] = useState(0)

  useEffect(() => {
    const ouvir = () => setRecontar(x => x + 1)
    window.addEventListener(EVENTO_NOTIFICACOES, ouvir)
    return () => window.removeEventListener(EVENTO_NOTIFICACOES, ouvir)
  }, [])

  useEffect(() => {
    let vivo = true
    comNovaTentativa(() => supabase.from('licitacao_notificacoes').select('id', { count: 'exact', head: true })
      .is('lida_em', null).is('arquivada_em', null))
      .then(({ count, error }) => { if (vivo) setNaoLidas(error ? null : count ?? 0) })
      .catch(() => { if (vivo) setNaoLidas(null) })
    return () => { vivo = false }
  }, [caminho, recontar])

  return <SinoLink naoLidas={naoLidas} atual={caminho === ENDERECO_NOTIFICACOES || caminho.startsWith(ENDERECO_NOTIFICACOES + '/')} />
}
