import Image from 'next/image'
import { LinhaDeCota } from '@/components/brand/LinhaDeCota'
import { Section } from '@/components/brand/Section'
import {
  AVISO_PARCEIROS,
  PARCEIROS,
  ROTULO_CATEGORIA,
  type CategoriaParceiro,
  type Parceiro,
} from '@/content/parceiros'
import { Valor } from './Pendente'

function Marca({ p }: { p: Parceiro }) {
  const conteudo = p.logo ? (
    <Image
      src={p.logo}
      alt={p.nome}
      width={p.logoLargura ?? 160}
      height={p.logoAltura ?? 64}
      className="max-h-12 w-auto object-contain opacity-80 grayscale transition group-hover:opacity-100 group-hover:grayscale-0"
    />
  ) : (
    <span className="text-center font-semibold">{p.nome}</span>
  )
  const classe = 'group flex h-24 items-center justify-center bg-branco px-6'
  return p.site ? (
    <a
      href={p.site}
      rel="noopener"
      className={`${classe} focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-grafite`}
    >
      {conteudo}
    </a>
  ) : (
    <div className={classe}>{conteudo}</div>
  )
}

// Seção da home: parceiros, fornecedores e marcas (lista em src/content/parceiros.ts)
export function Parceiros() {
  const categorias = (Object.keys(ROTULO_CATEGORIA) as CategoriaParceiro[])
    .map(c => ({ c, itens: PARCEIROS.filter(p => p.categoria === c) }))
    .filter(g => g.itens.length > 0)

  // lista vazia e sem aviso: a seção não aparece
  if (categorias.length === 0 && !AVISO_PARCEIROS) return null

  return (
    <Section aria-labelledby="titulo-parceiros" className="border-b border-concreto py-24 md:py-36">
      <div data-revelar className="mx-auto max-w-[40em] text-center">
        <LinhaDeCota centro>Parceiros</LinhaDeCota>
        <h2 id="titulo-parceiros" className="titulo-h2 mt-8">
          Com quem a Tyron trabalha.
        </h2>
        <p className="mt-5 text-lg font-light text-aco">
          Empresas parceiras, fornecedores e marcas que estão nas nossas obras.
        </p>
      </div>

      {categorias.length === 0 ? (
        <div className="mt-14 border border-dashed border-cinza p-8 text-center">
          {AVISO_PARCEIROS && <Valor v={AVISO_PARCEIROS} />}
        </div>
      ) : (
        <div className="mt-16 grid gap-12 lg:grid-cols-2 lg:gap-16">
          {categorias.map(({ c, itens }) => (
            <div key={c}>
              <h3 className="sobrelinha text-aco">{ROTULO_CATEGORIA[c]}</h3>
              <ul className="mt-4 grid grid-cols-2 gap-px border border-concreto bg-concreto sm:grid-cols-[repeat(auto-fit,minmax(180px,1fr))]">
                {itens.map(p => (
                  <li key={p.nome}>
                    <Marca p={p} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Section>
  )
}
