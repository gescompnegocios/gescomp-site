import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AvisoLegal } from '@/components/AvisoLegal'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { CampoDeSenha } from '@/features/auth/CampoDeSenha'
import { useSessao } from '@/features/auth/sessao-contexto'
import { BotaoWhatsAppDaGabriela } from '@/features/contato/BotaoWhatsAppDaGabriela'
import { criarApiCadastro, type Convite } from '@/features/cadastro/api'
import { validarCadastro } from '@/features/cadastro/validacao'
import { useTituloDaPagina } from '@/hooks/useTituloDaPagina'

const api = criarApiCadastro(async (nome, corpo) => {
  const { obterSupabase } = await import('@/lib/supabase')
  const { data, error } = await obterSupabase().functions.invoke(nome, {
    body: corpo as Record<string, unknown>,
  })
  if (error) throw new Error('Serviço indisponível.')
  return data
})
const vazio = {
  nome: '',
  whatsapp: '',
  email: '',
  senha: '',
  confirmacao: '',
  aceiteRegras: false,
  aceitePrivacidade: false,
  cpf: '',
  data_nascimento: '',
  situacao: '',
  instituicao: '',
  crc: '',
  expectativa: '',
}
export function PaginaCadastro() {
  const { token = '' } = useParams()
  return <CadastroComToken key={token} token={token} />
}
function CadastroComToken({ token }: { token: string }) {
  useTituloDaPagina('Cadastro do aluno')
  const navegar = useNavigate()
  const { entrar } = useSessao()
  const [convite, setConvite] = useState<Convite | null>(null)
  const [dados, setDados] = useState(vazio)
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erroGeral, setErroGeral] = useState('')
  const [enviando, setEnviando] = useState(false)
  useEffect(() => {
    let ativo = true
    void api
      .validar(token)
      .then((r) => {
        if (!ativo) return
        setConvite(r)
        if (r.estado === 'valido')
          setDados({
            ...vazio,
            nome: r.dados.nome,
            whatsapp: r.dados.whatsapp,
            email: r.dados.email ?? '',
          })
      })
      .catch(() => {
        if (ativo) setErroGeral('Não foi possível conferir o link. Tente novamente.')
      })
    return () => {
      ativo = false
    }
  }, [token])
  const alterar = (campo: keyof typeof vazio, valor: string | boolean) =>
    setDados((d) => ({ ...d, [campo]: valor }))
  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (enviando) return
    const problemas = validarCadastro(dados)
    setErros(problemas)
    setErroGeral('')
    if (Object.keys(problemas).length) return
    setEnviando(true)
    try {
      const resultadoCadastro = await api.concluir({
        token,
        nome: dados.nome,
        whatsapp: dados.whatsapp,
        email: dados.email,
        senha: dados.senha,
        aceite_regras: dados.aceiteRegras,
        aceite_privacidade: dados.aceitePrivacidade,
        cpf: dados.cpf,
        data_nascimento: dados.data_nascimento,
        situacao: dados.situacao,
        instituicao: dados.instituicao,
        crc: dados.crc,
        expectativa: dados.expectativa,
      })
      const { estado, emailEnviado } = resultadoCadastro
      if (estado === 'concluido') {
        const resultado = await entrar(dados.email.trim().toLowerCase(), dados.senha)
        if (resultado.ok)
          navegar('/aluno', { replace: true, state: { cadastroConcluido: true, emailEnviado } })
        else
          setErroGeral(
            'Cadastro concluído. Entre com seu e-mail e senha para acessar a área do aluno.',
          )
      } else if (estado === 'email_existente')
        setErroGeral(
          'Este e-mail já tem cadastro. Entre com sua senha. Se esqueceu, use “Esqueci a senha”.',
        )
      else if (estado === 'usado')
        setConvite({
          estado: 'usado',
          mensagem: 'Este link já foi usado. Entre com seu e-mail e senha.',
        })
      else if (estado === 'expirado' || estado === 'invalido')
        setConvite({
          estado,
          mensagem: 'Este link expirou ou não é válido. Peça um novo link à Gabriela.',
        })
      else
        setErroGeral(
          'Não foi possível confirmar o cadastro. Fale com a Gabriela antes de tentar novamente.',
        )
    } catch {
      setErroGeral(
        'Não foi possível confirmar o cadastro. Fale com a Gabriela antes de tentar novamente.',
      )
    } finally {
      setEnviando(false)
    }
  }
  if (!convite)
    return (
      <div>
        <h1 className="text-h1">Cadastro do aluno</h1>
        <p role="status" className="mt-4">
          {erroGeral || 'Conferindo seu link...'}
        </p>
        {erroGeral && <BotaoWhatsAppDaGabriela />}
      </div>
    )
  if (convite.estado !== 'valido')
    return (
      <div className="max-w-xl">
        <h1 className="text-h1">Cadastro do aluno</h1>
        <p className="my-6">{convite.mensagem}</p>
        {convite.estado === 'usado' ? (
          <Link to="/entrar">Entrar na área do aluno</Link>
        ) : (
          <BotaoWhatsAppDaGabriela />
        )}
      </div>
    )
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)] lg:gap-20">
      <div>
        <h1 className="text-h1">
          Bem-vindo(a) à GESCOMP Ensina, {convite.dados.nome.split(' ')[0]}!
        </h1>
        <p className="mt-4 text-lg text-texto-2">Complete seus dados para acessar sua mentoria.</p>
        <p className="mt-6">
          <strong>Tema:</strong> {convite.dados.tema}
          <br />
          <strong>Formato:</strong> {convite.dados.encontros}{' '}
          {convite.dados.encontros === 1 ? 'encontro' : 'encontros'}
        </p>
      </div>
      <form
        onSubmit={enviar}
        noValidate
        className="flex flex-col gap-5"
        aria-label="Cadastro do aluno"
      >
        <Input
          rotulo="Nome completo"
          required
          value={dados.nome}
          onChange={(e) => alterar('nome', e.target.value)}
          erro={erros.nome}
          autoComplete="name"
        />
        <Input
          rotulo="WhatsApp"
          required
          value={dados.whatsapp}
          onChange={(e) => alterar('whatsapp', e.target.value)}
          erro={erros.whatsapp}
          autoComplete="tel"
        />
        <Input
          rotulo="E-mail"
          type="email"
          required
          value={dados.email}
          onChange={(e) => alterar('email', e.target.value)}
          erro={erros.email}
          autoComplete="email"
        />
        <Input
          rotulo="CPF (opcional)"
          value={dados.cpf}
          onChange={(e) => alterar('cpf', e.target.value)}
          inputMode="numeric"
        />
        <Input
          rotulo="Data de nascimento (opcional)"
          type="date"
          value={dados.data_nascimento}
          onChange={(e) => alterar('data_nascimento', e.target.value)}
        />
        <label className="flex flex-col gap-2">
          Formação e situação
          <select
            value={dados.situacao}
            onChange={(e) => alterar('situacao', e.target.value)}
            className="min-h-12 border border-petroleo px-3"
          >
            <option value="">Selecione</option>
            <option value="estudante">Estudante</option>
            <option value="recem_formado">Recém-formado(a)</option>
            <option value="atuando">Atuando na área</option>
            <option value="outro">Outro</option>
          </select>
        </label>
        <Input
          rotulo="Instituição de ensino (opcional)"
          value={dados.instituicao}
          onChange={(e) => alterar('instituicao', e.target.value)}
        />
        <Input
          rotulo="CRC (opcional)"
          value={dados.crc}
          onChange={(e) => alterar('crc', e.target.value)}
        />
        <Textarea
          rotulo="O que você espera da mentoria?"
          value={dados.expectativa}
          onChange={(e) => alterar('expectativa', e.target.value)}
        />
        <CampoDeSenha
          rotulo="Crie sua senha"
          required
          autoComplete="new-password"
          value={dados.senha}
          onChange={(e) => alterar('senha', e.target.value)}
          erro={erros.senha}
        />
        <CampoDeSenha
          rotulo="Confirme sua senha"
          required
          autoComplete="new-password"
          value={dados.confirmacao}
          onChange={(e) => alterar('confirmacao', e.target.value)}
          erro={erros.confirmacao}
        />
        <Checkbox
          rotulo={
            <>
              Aceito as{' '}
              <Link to="/regras" target="_blank">
                regras da mentoria
              </Link>
              .
            </>
          }
          checked={dados.aceiteRegras}
          onChange={(e) => alterar('aceiteRegras', e.target.checked)}
          erro={erros.aceiteRegras}
        />
        <Checkbox
          rotulo={
            <>
              Li e aceito a{' '}
              <Link to="/privacidade" target="_blank">
                política de privacidade
              </Link>
              .
            </>
          }
          checked={dados.aceitePrivacidade}
          onChange={(e) => alterar('aceitePrivacidade', e.target.checked)}
          erro={erros.aceitePrivacidade}
        />
        <AvisoLegal contexto="cadastro" />
        {erroGeral && (
          <p role="alert" className="border-l-4 border-erro px-4 py-3">
            {erroGeral} <Link to="/entrar">Entrar</Link>
          </p>
        )}
        <Button type="submit" tamanho="grande" carregando={enviando}>
          {enviando ? 'Concluindo...' : 'Concluir cadastro'}
        </Button>
      </form>
    </div>
  )
}
