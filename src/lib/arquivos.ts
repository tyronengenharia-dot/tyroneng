// Arquivos guardados no Storage com acesso só da equipe (item 1.5.03).
// Os buckets abaixo são PRIVADOS (migration 0061): o banco guarda o link da nossa
// rota /api/arquivo/<bucket>/<caminho>, que confere a sessão e redireciona para
// uma URL assinada de curta duração. Nada de URL pública fixa de comprovante,
// documento ou acervo. Código puro: pode ir para o navegador.
// `obra-documentos` (0062, item 5.05): documentos da obra; o cliente lê os liberados.

export const BUCKETS_PRIVADOS = ['comprovantes', 'documentos', 'acervo', 'receipts', 'obra-documentos'] as const
export type BucketPrivado = (typeof BUCKETS_PRIVADOS)[number]

export const ehBucketPrivado = (b: string): b is BucketPrivado => (BUCKETS_PRIVADOS as readonly string[]).includes(b)

/** Caminho aceito: segmentos sem "..", sem barra inicial, até 500 caracteres. */
export const caminhoValido = (p: string) => p.length > 0 && p.length <= 500 && !p.startsWith('/') && p.split('/').every(s => s !== '' && s !== '.' && s !== '..')

/** Link para guardar no banco e usar em href/src. */
export function linkArquivo(bucket: BucketPrivado, caminho: string): string {
  return `/api/arquivo/${bucket}/${caminho.split('/').map(encodeURIComponent).join('/')}`
}
