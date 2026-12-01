import { BookOpen, ChevronDown, Plus } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { SkeletonTexto } from '@/components/ui/Skeleton'
import { Textarea } from '@/components/ui/Textarea'
import { useAvisos } from '@/components/ui/toast-contexto'
import {
  chaveDoTema,
  lerCadastroDeTema,
  LIMITE_DESCRICAO_TEMA,
  LIMITE_TITULO_TEMA,
} from '@/config/catalogo-de-temas'
import {
  autorizarCatalogo,
  CHAVE_TEMAS_ADMIN,
  CHAVE_TEMAS_PUBLICOS_DO_CATALOGO,
  ErroDoCatalogo,
  salvarTema,
  useTemasDaGabriela,
  type CadastroDeTema,
  type TemaDoCatalogo,
} from './temas-locais'

const erroClasse = 'rounded-botao border-l-4 border-erro bg-erro-fundo px-3 py-2 text-sm text-erro'
const nomeDoTipo = (tipo: TemaDoCatalogo['tipo']) => (tipo === 'modulo' ? 'Módulo' : 'Complementar')
const catalogoVazio = { autorizado: false, temas: [] as TemaDoCatalogo[] }

type Dialogo = { tipo: 'novo' } | { tipo: 'editar' | 'estado'; tema: TemaDoCatalogo }
type Filtro = 'todos' | 'ativos' | 'desativados'

function Autorizacao({
  autorizar,
  aguardando,
  erro,
}: {
  autorizar: (senha: string) => Promise<void>
  aguardando: boolean
  erro: string
}) {
  const [senha, setSenha] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (erro) input.current?.focus()
  }, [erro])
  return (
    <form
      className="flex min-w-0 max-w-md flex-col items-start gap-3 rounded-card border border-linha bg-campo p-4"
      onSubmit={(ev) => {
        ev.preventDefault()
        if (!senha || aguardando) return
        void autorizar(senha)
        setSenha('')
      }}
    >
      <p className="text-sm text-texto-2">
        Confirme a senha do painel local para abrir o catálogo. É a mesma usada para salvar o vídeo
        da VSL.
      </p>
      <div className="w-full">
        <Input
          ref={input}
          type="password"
          autoComplete="off"
          rotulo="Senha do painel local"
          value={senha}
          onChange={(ev) => setSenha(ev.target.value)}
          erro={erro || undefined}
          disabled={aguardando}
        />
      </div>
      <Button type="submit" carregando={aguardando} disabled={!senha || aguardando}>
        Acessar catálogo
      </Button>
    </form>
  )
}

function EditorDoTema({
  tema,
  aguarda,
  erro,
  fechar,
  enviar,
}: {
  tema?: TemaDoCatalogo
  aguarda: boolean
  erro: string
  fechar: () => void
  enviar: (cadastro: CadastroDeTema) => void
}) {
  const [titulo, setTitulo] = useState(tema?.titulo ?? '')
  const [descricao, setDescricao] = useState(tema?.descricao ?? '')
  const [tipo, setTipo] = useState<TemaDoCatalogo['tipo']>(tema?.tipo ?? 'complementar')
  const [tentou, setTentou] = useState(false)
  const cadastro = lerCadastroDeTema({ titulo, descricao, tipo })
  const alterado =
    !tema ||
    cadastro?.titulo !== tema.titulo ||
    cadastro?.descricao !== tema.descricao ||
    tipo !== tema.tipo
  function salvar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault()
    setTentou(true)
    if (cadastro && alterado && !aguarda) enviar(cadastro)
  }
  return (
    <Modal aberto onFechar={fechar} titulo={tema ? 'Editar tema' : 'Novo tema'}>
      <form noValidate className="flex min-w-0 flex-col gap-4" onSubmit={salvar}>
        <Input
          rotulo="Nome do tema"
          value={titulo}
          required
          maxLength={LIMITE_TITULO_TEMA}
          onChange={(ev) => setTitulo(ev.target.value)}
          erro={tentou && !cadastro ? 'Confira o nome e a descrição do tema.' : undefined}
          disabled={aguarda}
        />
        <Select
          rotulo="Tipo"
          value={tipo}
          onChange={(ev) => setTipo(ev.target.value === 'modulo' ? 'modulo' : 'complementar')}
          disabled={aguarda}
        >
          <option value="complementar">Tema complementar</option>
          <option value="modulo">Módulo</option>
        </Select>
        <Textarea
          rotulo="Descrição (opcional)"
          ajuda="Uma frase sobre o que pode ser tratado neste tema."
          value={descricao}
          rows={3}
          maxLength={LIMITE_DESCRICAO_TEMA}
          onChange={(ev) => setDescricao(ev.target.value)}
          disabled={aguarda}
        />
        {erro && (
          <p role="alert" className={erroClasse}>
            {erro}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" carregando={aguarda} disabled={!alterado || aguarda}>
            {tema ? 'Salvar alterações' : 'Criar tema'}
          </Button>
          <Button variante="texto" disabled={aguarda} onClick={fechar}>
            Cancelar
          </Button>
        </div>
      </form>
    </Modal>
  )
}

function GerenciarCatalogo() {
  const consulta = useTemasDaGabriela()
  const cliente = useQueryClient()
  const { mostrar } = useAvisos()
  const [dialogo, setDialogo] = useState<Dialogo | null>(null)
  const [pendente, setPendente] = useState(false)
  const [erro, setErro] = useState('')
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const dados = consulta.data ?? catalogoVazio
  const filtrados = dados.temas.filter(
    (tema) =>
      (filtro === 'todos' || tema.ativo === (filtro === 'ativos')) &&
      chaveDoTema(tema.titulo).includes(chaveDoTema(busca)),
  )

  async function autorizar(senha: string) {
    if (pendente) return
    setPendente(true)
    setErro('')
    try {
      const temas = await autorizarCatalogo(senha)
      await cliente.cancelQueries({ queryKey: CHAVE_TEMAS_ADMIN })
      cliente.setQueryData(CHAVE_TEMAS_ADMIN, { autorizado: true, temas })
    } catch (e) {
      setErro(e instanceof ErroDoCatalogo ? e.message : 'Não foi possível confirmar o acesso.')
    } finally {
      setPendente(false)
    }
  }

  async function gravar(slug: string | null, mudancas: CadastroDeTema | { ativo: boolean }) {
    if (pendente) return
    setPendente(true)
    setErro('')
    try {
      const tema = await salvarTema(slug, mudancas)
      await cliente.cancelQueries({ queryKey: CHAVE_TEMAS_ADMIN })
      cliente.setQueryData<typeof dados>(CHAVE_TEMAS_ADMIN, (atual) => {
        const itens = atual?.temas ?? []
        return {
          autorizado: true,
          temas: itens.some((item) => item.slug === tema.slug)
            ? itens.map((item) => (item.slug === tema.slug ? tema : item))
            : [...itens, tema],
        }
      })
      void cliente.invalidateQueries({ queryKey: CHAVE_TEMAS_ADMIN })
      void cliente.invalidateQueries({ queryKey: CHAVE_TEMAS_PUBLICOS_DO_CATALOGO })
      setDialogo(null)
      if (!slug) {
        setBusca('')
        setFiltro('todos')
      }
      mostrar({
        tipo: 'sucesso',
        titulo:
          'ativo' in mudancas
            ? mudancas.ativo
              ? 'Tema reativado'
              : 'Tema desativado'
            : slug
              ? 'Alterações salvas'
              : 'Tema criado',
      })
    } catch (e) {
      if (e instanceof ErroDoCatalogo && e.status === 401) {
        cliente.setQueryData(CHAVE_TEMAS_ADMIN, catalogoVazio)
        setDialogo(null)
        setErro('A sessão expirou. Confirme a senha e tente novamente.')
      } else {
        setErro(
          e instanceof ErroDoCatalogo ? e.message : 'Não foi possível salvar. Tente novamente.',
        )
      }
    } finally {
      setPendente(false)
    }
  }

  function abrir(proximo: Dialogo) {
    setErro('')
    setDialogo(proximo)
  }

  function fechar() {
    if (pendente) return
    setDialogo(null)
    setErro('')
  }

  if (consulta.isLoading) return <SkeletonTexto linhas={3} />
  if (consulta.isError)
    return (
      <div className={erroClasse}>
        <p role="alert">Não foi possível consultar o catálogo de temas.</p>
        <Button variante="texto" onClick={() => void consulta.refetch()}>
          Tentar novamente
        </Button>
      </div>
    )
  if (!dados.autorizado)
    return <Autorizacao autorizar={autorizar} aguardando={pendente} erro={erro} />

  const ativos = dados.temas.filter((tema) => tema.ativo).length
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm text-texto-2">
          <strong className="text-texto">
            {ativos} {ativos === 1 ? 'tema ativo' : 'temas ativos'}
          </strong>
          {dados.temas.length > ativos && (
            <span>
              {' '}
              · {dados.temas.length - ativos}{' '}
              {dados.temas.length - ativos === 1 ? 'desativado' : 'desativados'}
            </span>
          )}
        </p>
        <Button onClick={() => abrir({ tipo: 'novo' })}>
          <Plus className="size-5 shrink-0" aria-hidden="true" /> Novo tema
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(9rem,12rem)]">
        <Input
          type="search"
          rotulo="Buscar tema"
          value={busca}
          onChange={(ev) => setBusca(ev.target.value)}
        />
        <Select
          rotulo="Status"
          value={filtro}
          onChange={(ev) => setFiltro(ev.target.value as Filtro)}
        >
          <option value="todos">Todos</option>
          <option value="ativos">Ativos</option>
          <option value="desativados">Desativados</option>
        </Select>
      </div>
      {filtrados.length ? (
        <ul
          aria-label="Temas da mentoria"
          className="divide-y divide-linha rounded-card border border-linha"
        >
          {filtrados.map((tema) => (
            <li
              key={tema.slug}
              className="flex min-w-0 flex-wrap items-center justify-between gap-x-5 gap-y-1 p-3 sm:px-4"
            >
              <div className="min-w-0 grow basis-44">
                <h3 className="font-semibold break-words text-texto">{tema.titulo}</h3>
                <p className="mt-1 text-sm text-texto-2">
                  {nomeDoTipo(tema.tipo)}{' '}
                  <Badge className="ml-1" tom={tema.ativo ? 'sucesso' : 'neutro'}>
                    {tema.ativo ? 'Ativo' : 'Desativado'}
                  </Badge>
                </p>
                {tema.descricao && (
                  <p className="mt-1 text-sm break-words text-texto-2">{tema.descricao}</p>
                )}
              </div>
              <div className="flex min-w-0 flex-wrap gap-1">
                <Button
                  variante="texto"
                  aria-label={`Editar ${tema.titulo}`}
                  onClick={() => abrir({ tipo: 'editar', tema })}
                >
                  Editar
                </Button>
                <Button
                  variante="texto"
                  aria-label={`${tema.ativo ? 'Desativar' : 'Reativar'} ${tema.titulo}`}
                  onClick={() => abrir({ tipo: 'estado', tema })}
                >
                  {tema.ativo ? 'Desativar' : 'Reativar'}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          titulo="Nenhum tema encontrado"
          descricao="Tente outro nome ou altere o filtro."
        />
      )}

      {dialogo?.tipo === 'novo' || dialogo?.tipo === 'editar' ? (
        <EditorDoTema
          key={dialogo.tipo === 'editar' ? dialogo.tema.slug : 'novo'}
          tema={dialogo.tipo === 'editar' ? dialogo.tema : undefined}
          aguarda={pendente}
          erro={erro}
          fechar={fechar}
          enviar={(cadastro) =>
            void gravar(dialogo.tipo === 'editar' ? dialogo.tema.slug : null, cadastro)
          }
        />
      ) : null}

      {dialogo?.tipo === 'estado' && (
        <Modal
          aberto
          onFechar={fechar}
          titulo={dialogo.tema.ativo ? 'Desativar tema' : 'Reativar tema'}
        >
          <p className="break-words">
            <strong>{dialogo.tema.titulo}</strong>{' '}
            {dialogo.tema.ativo
              ? 'deixa de aparecer em novos agendamentos. Os registros existentes continuam como estão.'
              : 'volta a aparecer entre os temas para novos agendamentos.'}
          </p>
          {erro && (
            <p role="alert" className={erroClasse + ' mt-3'}>
              {erro}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            <Button
              variante={dialogo.tema.ativo ? 'contorno' : 'primario'}
              carregando={pendente}
              disabled={pendente}
              onClick={() => void gravar(dialogo.tema.slug, { ativo: !dialogo.tema.ativo })}
            >
              {dialogo.tema.ativo ? 'Confirmar desativação' : 'Confirmar reativação'}
            </Button>
            <Button variante="texto" disabled={pendente} onClick={fechar}>
              Cancelar
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}

export function CatalogoDeTemasDaGabriela() {
  const [aberto, setAberto] = useState(false)
  return (
    <section
      id="catalogo-de-temas"
      aria-labelledby="titulo-catalogo-de-temas"
      className="min-w-0 scroll-mt-24 rounded-card border border-linha bg-superficie p-4 sm:p-6 lg:scroll-mt-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id="titulo-catalogo-de-temas" className="flex items-center gap-2 text-h3">
            <BookOpen className="size-5 shrink-0 text-petroleo" aria-hidden="true" /> Catálogo de
            temas
          </h2>
          <p className="mt-1 max-w-prose text-sm text-texto-2">
            Escolha quais temas os alunos podem selecionar ao agendar um encontro.
          </p>
        </div>
        <Button
          variante="contorno"
          aria-expanded={aberto}
          aria-controls="gerenciador-de-temas"
          onClick={() => setAberto(!aberto)}
        >
          {aberto ? 'Ocultar temas' : 'Gerenciar temas'}
          <ChevronDown
            className={`size-5 shrink-0 ${aberto ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </Button>
      </div>
      <div id="gerenciador-de-temas" hidden={!aberto} className="mt-5 border-t border-linha pt-5">
        {aberto && <GerenciarCatalogo />}
      </div>
    </section>
  )
}
