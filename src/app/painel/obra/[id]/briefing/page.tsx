import type { Metadata } from 'next'
import { lerBriefing, lerObra } from '@/lib/painel/dados'
import { Cabecalho, Pagina, Vazio } from '@/components/painel/ui'
import { FormBriefing } from '@/components/painel/FormBriefing'

export const metadata: Metadata = { title: 'Briefing' }

type Props = { params: Promise<{ id: string }> }

export default async function Briefing({ params }: Props) {
  const { id } = await params
  const r = await lerObra(id)
  if (!r.ok) return null
  const b = await lerBriefing(id)
  const primeiroNome = r.dados.usuario.nome?.split(' ')[0]

  return (
    <Pagina>
      <Cabecalho
        rotulo="Briefing"
        titulo={
          <>
            Antes do orçamento, <span className="italic">entender a obra.</span>
          </>
        }
      >
        {primeiroNome ? `${primeiroNome}, com` : 'Com'} estas respostas a Tyron prepara o orçamento detalhado e o cronograma da
        sua obra: o local, os prazos, os projetos que já existem e o que fica com cada um. Leva uns 10 minutos, dá para parar e
        continuar depois (tudo é salvo sozinho) e nenhuma resposta é obrigatória.
      </Cabecalho>

      {b ? (
        <FormBriefing
          obraId={id}
          inicial={b.respostas ?? {}}
          enviadoEm={b.enviado_em}
          atualizadoEm={b.atualizado_em}
          equipe={r.dados.usuario.equipe}
        />
      ) : (
        <Vazio
          titulo="O briefing ainda não foi aberto para esta obra."
          texto={
            r.dados.usuario.equipe
              ? 'Libere o briefing na aba Briefing da obra, no sistema.'
              : 'Quando a equipe liberar, ele aparece aqui e na tela inicial.'
          }
        />
      )}
      <div className="h-12" />
    </Pagina>
  )
}
