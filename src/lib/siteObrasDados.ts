// Leitura das obras do site no build (item 6.01, migration 0069).
//
// O site continua estático: cada publicação (deploy na Cloudflare) roda o build,
// que lê aqui as obras publicadas e monta as páginas. Usa a chave anon, que a 0069
// só deixa ler obra publicada e as colunas do site. Sem sessão e sem cookies, para
// as páginas seguirem estáticas.
//
// Se o banco não responder, o build falha de propósito: o site no ar continua como
// estava, em vez de ir ao ar sem as obras.

import { cache } from 'react'
import { createClient } from '@supabase/supabase-js'
import type { Case, Depoimento } from '@/content/cases'
import { COLUNAS_SITE, depoimentosDaHome as escolherDepoimentos, paraCase, type ObraSitePublica } from '@/lib/siteObras'

/** Obras publicadas, na ordem do admin. A primeira é o destaque da home. */
export const listarCases = cache(async (): Promise<Case[]> => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const chave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !chave) {
    throw new Error('Obras do site: faltam NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY no build.')
  }
  const db = createClient(url, chave, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const { data, error } = await db
    .from('site_obras')
    .select(COLUNAS_SITE)
    .eq('publicada', true)
    .order('ordem')
    .order('criado_em')
  if (error) {
    const semTabela = error.code === '42P01' || error.code === 'PGRST205'
    throw new Error(
      semTabela
        ? 'Obras do site: falta aplicar supabase/migrations/0069_site_obras.sql no SQL Editor do Supabase.'
        : `Obras do site: não foi possível ler o banco (${error.message}).`,
    )
  }
  return (data as unknown as ObraSitePublica[]).map(o => paraCase(o, url))
})

export async function casePorSlug(slug: string): Promise<Case | undefined> {
  return (await listarCases()).find(c => c.slug === slug)
}

/** Depoimentos da home: os das 2 primeiras obras da lista que têm depoimento. */
export async function depoimentosDaHome(): Promise<Depoimento[]> {
  return escolherDepoimentos(await listarCases())
}
