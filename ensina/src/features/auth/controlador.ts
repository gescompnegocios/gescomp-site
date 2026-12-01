/**
 * Controlador da sessão: junta a `ApiAuth` ao estado que o app mostra (`EstadoDaSessao`).
 * Não depende de React nem do navegador (o `useSessao` o usa com `useSyncExternalStore`), por isso
 * dá para testar o fluxo inteiro (entrar, recarregar, sair) com a API simulada em `npm test`.
 */
import {
  ErroApiAuth,
  type ApiAuth,
  type EventoDeAuth,
  type PerfilDoUsuario,
  type UsuarioAuth,
} from './api.ts'
import { MENSAGENS, traduzirErroDeAuth } from './erros.ts'
import { ESTADO_INICIAL, type EstadoDaSessao } from './estado.ts'

export type ResultadoDaEntrada =
  { ok: true; perfil: PerfilDoUsuario } | { ok: false; erro: ErroApiAuth }

export type OpcoesDoControlador = {
  /** Chamado ao terminar uma sessão (sair ou expirar): limpe aqui qualquer cache de dados. */
  aoEncerrar?: () => void
}

type Ouvinte = () => void

export class ControladorDeSessao {
  private estado: EstadoDaSessao = ESTADO_INICIAL
  private ouvintes = new Set<Ouvinte>()
  private cancelarApi: (() => void) | null = null
  /** Cada leitura de perfil recebe um número; resposta atrasada de uma leitura antiga é ignorada. */
  private geracao = 0
  private iniciado = false
  private entrando = false
  private usuarioEmRecuperacao: string | null = null

  private readonly api: ApiAuth
  private readonly opcoes: OpcoesDoControlador

  constructor(api: ApiAuth, opcoes: OpcoesDoControlador = {}) {
    this.api = api
    this.opcoes = opcoes
  }

  /** `useSyncExternalStore`: o estado só muda de referência quando muda de verdade. */
  obterEstado = (): EstadoDaSessao => this.estado

  assinar = (ouvinte: Ouvinte): (() => void) => {
    this.ouvintes.add(ouvinte)
    return () => {
      this.ouvintes.delete(ouvinte)
    }
  }

  private definir(novo: EstadoDaSessao): void {
    if (novo.tipo === 'sem-sessao') this.usuarioEmRecuperacao = null
    this.estado = 'usuario' in novo && novo.usuario.id === this.usuarioEmRecuperacao
      ? { ...novo, recuperacaoConfirmada: true }
      : novo
    for (const o of [...this.ouvintes]) o()
  }

  /** Restaura a sessão (se houver) e passa a ouvir as mudanças. Seguro chamar mais de uma vez. */
  async iniciar(): Promise<void> {
    if (this.iniciado) return
    this.iniciado = true
    this.cancelarApi = this.api.aoMudar((evento, usuario) => this.aoMudar(evento, usuario))
    const minha = ++this.geracao
    try {
      const usuario = await this.api.obterUsuario()
      if (minha !== this.geracao) return
      if (!usuario) {
        this.definir({ tipo: 'sem-sessao', motivo: 'inicial' })
        return
      }
      await this.carregarPerfil(usuario, minha)
    } catch {
      if (minha !== this.geracao) return
      this.definir({ tipo: 'sem-sessao', motivo: 'inicial' })
    }
  }

  /** Para de ouvir (desmontagem do provedor). */
  encerrar(): void {
    this.cancelarApi?.()
    this.cancelarApi = null
    this.usuarioEmRecuperacao = null
    this.iniciado = false
    this.geracao++
  }

  private async carregarPerfil(
    usuario: UsuarioAuth,
    geracao: number,
  ): Promise<PerfilDoUsuario | null> {
    try {
      const perfil = await this.api.carregarPerfil(usuario)
      if (geracao !== this.geracao) return null
      this.definir({ tipo: 'autenticado', usuario, perfil })
      return perfil
    } catch {
      if (geracao !== this.geracao) return null
      this.definir({ tipo: 'perfil-indisponivel', usuario })
      return null
    }
  }

  private aoMudar(evento: EventoDeAuth, usuario: UsuarioAuth | null): void {
    if (evento === 'saiu' || !usuario) {
      this.geracao++
      const jaSaiu = this.estado.tipo === 'sem-sessao'
      const estavaDentro =
        this.estado.tipo === 'autenticado' || this.estado.tipo === 'perfil-indisponivel'
      if (!jaSaiu)
        this.definir({ tipo: 'sem-sessao', motivo: estavaDentro ? 'expirou' : 'inicial' })
      if (estavaDentro) this.opcoes.aoEncerrar?.()
      return
    }
    // O login comum já lê o perfil em entrar(). A confirmação de recuperação é independente.
    if (this.entrando && evento !== 'recuperacao') return
    if (evento === 'recuperacao') this.usuarioEmRecuperacao = usuario.id
    else if (evento === 'entrou' || this.usuarioEmRecuperacao !== usuario.id)
      this.usuarioEmRecuperacao = null
    const atual = this.estado
    if (
      (atual.tipo === 'autenticado' || atual.tipo === 'perfil-indisponivel') &&
      atual.usuario.id === usuario.id &&
      evento !== 'recuperacao' &&
      evento !== 'aluno_alterado'
    ) {
      if (atual.recuperacaoConfirmada && this.usuarioEmRecuperacao === null)
        this.definir({ ...atual, recuperacaoConfirmada: false })
      return
    }
    const minha = ++this.geracao
    if (evento === 'recuperacao' && 'usuario' in atual && atual.usuario.id === usuario.id)
      this.definir(atual)
    else if (this.estado.tipo !== 'autenticado') this.definir({ tipo: 'carregando' })
    // O supabase-js não admite chamar o próprio cliente dentro do ouvinte de eventos (trava):
    // por isso a leitura do perfil é adiada para o próximo ciclo.
    setTimeout(() => {
      void this.carregarPerfil(usuario, minha)
    }, 0)
  }

  /** Login. Em caso de sucesso o estado já sai como `autenticado` quando a promessa resolve. */
  async entrar(email: string, senha: string): Promise<ResultadoDaEntrada> {
    this.entrando = true
    try {
      let usuario: UsuarioAuth
      try {
        usuario = await this.api.entrar(email, senha)
      } catch (e) {
        return { ok: false, erro: traduzirErroDeAuth(e, 'login') }
      }
      this.usuarioEmRecuperacao = null
      const minha = ++this.geracao
      const perfil = await this.carregarPerfil(usuario, minha)
      if (!perfil) {
        // Entrou no Auth mas não há perfil legível: não deixamos uma sessão "pela metade".
        await this.api.sair().catch(() => undefined)
        this.geracao++
        this.definir({ tipo: 'sem-sessao', motivo: 'inicial' })
        return {
          ok: false,
          erro: new ErroApiAuth('perfil_indisponivel', MENSAGENS.perfil_indisponivel),
        }
      }
      return { ok: true, perfil }
    } finally {
      this.entrando = false
    }
  }

  /** Sai: o estado muda de imediato (nada protegido continua na tela), mesmo se a rede falhar. */
  async sair(motivo: 'saiu' | 'expirou' = 'saiu'): Promise<void> {
    const estavaDentro =
      this.estado.tipo === 'autenticado' || this.estado.tipo === 'perfil-indisponivel'
    this.geracao++
    this.definir({ tipo: 'sem-sessao', motivo })
    if (estavaDentro) this.opcoes.aoEncerrar?.()
    try {
      await this.api.sair()
    } catch {
      // A sessão local já foi descartada; um erro de rede aqui não deve prender a pessoa na tela.
    }
  }

  /** Tenta ler o perfil de novo (botão "Tentar de novo" quando o perfil não carregou). */
  async recarregarPerfil(): Promise<void> {
    const atual = this.estado
    if (atual.tipo !== 'perfil-indisponivel' && atual.tipo !== 'autenticado') return
    const minha = ++this.geracao
    await this.carregarPerfil(atual.usuario, minha)
  }

  /** Pede o e-mail de redefinição. Lança `ErroApiAuth` (a tela decide o que mostrar). */
  async recuperarSenha(email: string): Promise<void> {
    try {
      await this.api.recuperarSenha(email)
    } catch (e) {
      throw traduzirErroDeAuth(e, 'recuperar')
    }
  }

  /** Nova senha vinda do link do e-mail (a sessão de recuperação já está aberta). */
  async definirNovaSenha(novaSenha: string): Promise<void> {
    const estado = this.estado
    if (!('usuario' in estado)) {
      throw new ErroApiAuth('sem_sessao', MENSAGENS.sem_sessao)
    }
    if (estado.usuario.id !== this.usuarioEmRecuperacao) {
      throw new ErroApiAuth('link_expirado', MENSAGENS.link_expirado)
    }
    try {
      await this.api.definirNovaSenha(novaSenha)
      if (this.usuarioEmRecuperacao === estado.usuario.id) {
        this.usuarioEmRecuperacao = null
        const atual = this.estado
        if ('usuario' in atual && atual.usuario.id === estado.usuario.id)
          this.definir({ ...atual, recuperacaoConfirmada: false })
      }
    } catch (e) {
      throw traduzirErroDeAuth(e, 'redefinir')
    }
  }

  /** Troca de senha de quem já está logado (confere a senha atual). */
  async trocarSenha(senhaAtual: string, novaSenha: string): Promise<void> {
    try {
      await this.api.trocarSenha(senhaAtual, novaSenha)
    } catch (e) {
      throw traduzirErroDeAuth(e, 'trocar-senha')
    }
  }

  /** Só na simulação: finge o clique no link do e-mail. Na versão real devolve sempre false. */
  async abrirLinkDeRecuperacaoSimulado(): Promise<boolean> {
    return (await this.api.abrirLinkDeRecuperacaoSimulado?.()) ?? false
  }
}
