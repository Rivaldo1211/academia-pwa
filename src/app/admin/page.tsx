'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  CheckCircle2,
  LogOut,
  Plus,
  Search,
  Users,
  Wallet,
  UserPlus,
  Settings,
  AlertTriangle,
  Award,
  MessageCircle,
  X,
  ChevronRight,
  Pencil,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

interface Aluno {
  id: string
  nome: string
  situacao: 'ATIVO' | 'INATIVO' | 'TRANCADO'
  telefone: string | null
  cpf: string | null
  categoria: string | null
  faixa: string
  grau: number
  carteirinha_cbjj: string | null
  vencimento_carteirinha: string | null
  vencimento_aptidao: string | null
  contato_emergencia: string | null
  fone_emergencia: string | null
}

interface Mensalidade {
  id: string
  aluno_id: string
  referencia: string
  valor: number
  data_vencimento: string
  status: 'EM_ABERTO' | 'AGUARDANDO_CONFIRMACAO' | 'PAGO' | 'ATRASADO'
  alunos?: { nome: string; telefone: string | null }
}

interface Experimental {
  id: string
  nome: string
  telefone: string | null
  data_aula: string
  convertido: boolean
}

interface ItemModal {
  id: string
  nome: string
  detalhe: string
  telefone: string | null
  mensagem: string
  badge?: string
  badgeCor?: string
  faixa?: string
  grau?: number
  mensalidadeId?: string
  statusMensalidade?: string
}

function statusValidade(dataStr: string | null, hojeStr: string) {
  if (!dataStr || !hojeStr) return 'sem_data'
  const d = new Date(dataStr + 'T00:00:00').getTime()
  const hoje = new Date(hojeStr + 'T00:00:00').getTime()
  const diffDias = Math.ceil((d - hoje) / (1000 * 60 * 60 * 24))
  if (diffDias < 0) return 'vencida'
  if (diffDias <= 30) return 'vencendo'
  return 'ok'
}

function formatarDataBR(dataStr: string | null) {
  if (!dataStr) return 'não informada'
  return new Date(dataStr + 'T00:00:00').toLocaleDateString('pt-BR')
}

function linkWhatsApp(telefone: string | null, mensagem: string) {
  if (!telefone) return null
  const limpo = telefone.replace(/\D/g, '')
  if (limpo.length < 10) return null
  const numero = limpo.startsWith('55') ? limpo : `55${limpo}`
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`
}

// Mini componente visual da Faixa de Jiu-Jitsu com ponteira e graus
function FaixaBJJ({ faixa, grau }: { faixa: string; grau: number }) {
  const cores: Record<string, string> = {
    Branca: 'bg-zinc-100 border-zinc-300',
    Azul: 'bg-blue-600 border-blue-500',
    Roxa: 'bg-purple-700 border-purple-500',
    Marrom: 'bg-amber-900 border-amber-700',
    Preta: 'bg-zinc-950 border-zinc-600',
  }
  const ponteira = faixa === 'Preta' ? 'bg-red-600' : 'bg-zinc-950'

  return (
    <div
      className={`inline-flex items-center h-4 w-16 rounded-sm border overflow-hidden shrink-0 ${
        cores[faixa] ?? cores.Branca
      }`}
      title={`Faixa ${faixa} - ${grau}º grau`}
    >
      <div className="flex-1" />
      <div className={`h-full w-6 ${ponteira} flex items-center justify-end gap-[2px] px-[2px]`}>
        {Array.from({ length: Math.min(grau, 4) }).map((_, i) => (
          <span key={i} className="w-[2px] h-2.5 bg-white rounded-[1px]" />
        ))}
      </div>
    </div>
  )
}

const ESTILO_CARD_FAIXA: Record<string, string> = {
  Branca: 'border-zinc-400/50 bg-zinc-100/10 text-zinc-100',
  Azul: 'border-blue-500/50 bg-blue-600/15 text-blue-300',
  Roxa: 'border-purple-500/50 bg-purple-600/15 text-purple-300',
  Marrom: 'border-amber-700/60 bg-amber-900/25 text-amber-300',
  Preta: 'border-red-600/50 bg-zinc-900 text-zinc-100',
}

const ESTADO_INICIAL_ALUNO = {
  nome: '',
  email: '',
  password: '',
  telefone: '',
  cpf: '',
  categoria: 'Adulto',
  faixa: 'Branca',
  grau: 0,
  carteirinha_cbjj: '',
  vencimento_carteirinha: '',
  vencimento_aptidao: '',
  contato_emergencia: '',
  fone_emergencia: '',
}

export default function AdminPage() {
  const supabase = createClient()
  const router = useRouter()

  const [role, setRole] = useState<string>('')
  const [userId, setUserId] = useState<string>('')
  const [aba, setAba] = useState<'financeiro' | 'alunos' | 'experimentais'>('financeiro')
  const [carregando, setCarregando] = useState(true)

  const [alunos, setAlunos] = useState<Aluno[]>([])
  const [mensalidades, setMensalidades] = useState<Mensalidade[]>([])
  const [experimentais, setExperimentais] = useState<Experimental[]>([])

  const [hojeStr, setHojeStr] = useState('')
  const [mesAtual, setMesAtual] = useState('')

  // Filtros da aba Alunos
  const [busca, setBusca] = useState('')
  const [filtroSituacao, setFiltroSituacao] = useState('ATIVO')
  const [filtroFaixa, setFiltroFaixa] = useState('TODAS')

  // Modal de detalhes ao clicar em um indicador
  const [modalTitulo, setModalTitulo] = useState<string | null>(null)
  const [modalSubtitulo, setModalSubtitulo] = useState<string>('')
  const [modalItens, setModalItens] = useState<ItemModal[]>([])

  // Formulários rápidos
  const [novoAluno, setNovoAluno] = useState(ESTADO_INICIAL_ALUNO)
  const [mostrarFormAluno, setMostrarFormAluno] = useState(false)
  const [erroAluno, setErroAluno] = useState('')
  const [salvandoAluno, setSalvandoAluno] = useState(false)
  const [alunoEditando, setAlunoEditando] = useState<Aluno | null>(null)
  const [salvandoEdicao, setSalvandoEdicao] = useState(false)
  const [erroEdicao, setErroEdicao] = useState('')

  const [novaExp, setNovaExp] = useState({
    nome: '',
    telefone: '',
    data_aula: '',
  })
  const [mostrarFormExp, setMostrarFormExp] = useState(false)

  async function carregarDados() {
    const hoje = new Date().toISOString().slice(0, 10)
    const mes = hoje.slice(0, 7)
    setHojeStr(hoje)
    setMesAtual(mes)
    setNovaExp((prev) => (prev.data_aula ? prev : { ...prev, data_aula: hoje }))

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      router.push('/login')
      return
    }
    setUserId(user.id)

    const { data: perfil } = await supabase
      .from('perfis')
      .select('role')
      .eq('id', user.id)
      .single()

    if (!perfil || (perfil.role !== 'ADMIN_FINANCEIRO' && perfil.role !== 'PROFESSOR')) {
      router.push('/aluno')
      return
    }
    setRole(perfil.role)

    const [{ data: a }, { data: e }] = await Promise.all([
      supabase.from('alunos').select('*').order('nome'),
      supabase.from('aulas_experimentais').select('*').order('data_aula', { ascending: false }),
    ])

    setAlunos(a ?? [])
    setExperimentais(e ?? [])

    if (perfil.role === 'ADMIN_FINANCEIRO') {
      const { data: m } = await supabase
        .from('mensalidades')
        .select('*, alunos(nome, telefone)')
        .eq('referencia', mes)
        .order('status')
      setMensalidades(m ?? [])
    } else {
      setAba('alunos')
    }

    setCarregando(false)
  }

  useEffect(() => {
    carregarDados()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Resumo Financeiro
  const resumoFinanceiro = useMemo(() => {
    const totalQtd = mensalidades.length
    const totalValor = mensalidades.reduce((acc, m) => acc + Number(m.valor), 0)
    const pagos = mensalidades.filter((m) => m.status === 'PAGO')
    const aguardando = mensalidades.filter((m) => m.status === 'AGUARDANDO_CONFIRMACAO')
    const abertos = mensalidades.filter((m) => m.status === 'EM_ABERTO' || m.status === 'ATRASADO')

    return {
      totalQtd,
      totalValor,
      pagos,
      pagosValor: pagos.reduce((acc, m) => acc + Number(m.valor), 0),
      aguardando,
      abertos,
      abertosValor: abertos.reduce((acc, m) => acc + Number(m.valor), 0),
    }
  }, [mensalidades])

  // Resumo de Alunos por Faixa e Validades
  const resumoAlunos = useMemo(() => {
    const ativos = alunos.filter((a) => a.situacao === 'ATIVO')
    const faixas: Record<string, Aluno[]> = {
      Branca: [],
      Azul: [],
      Roxa: [],
      Marrom: [],
      Preta: [],
    }
    const carteirinhaAlerta: Aluno[] = []
    const aptidaoAlerta: Aluno[] = []

    for (const a of ativos) {
      if (faixas[a.faixa]) faixas[a.faixa].push(a)
      const sCart = statusValidade(a.vencimento_carteirinha, hojeStr)
      const sApt = statusValidade(a.vencimento_aptidao, hojeStr)
      if (sCart === 'vencida' || sCart === 'vencendo') carteirinhaAlerta.push(a)
      if (sApt === 'vencida' || sApt === 'vencendo') aptidaoAlerta.push(a)
    }

    return { totalAtivos: ativos.length, faixas, carteirinhaAlerta, aptidaoAlerta }
  }, [alunos, hojeStr])

  function abrirModalFaixa(faixa: string) {
    const lista = resumoAlunos.faixas[faixa] ?? []
    setModalTitulo(`Faixa ${faixa}`)
    setModalSubtitulo(`${lista.length} aluno(s) ativo(s)`)
    setModalItens(
      lista.map((a) => ({
        id: a.id,
        nome: a.nome,
        detalhe: `${a.categoria ?? 'Sem categoria'} • ${a.grau}º grau${
          a.telefone ? ` • ${a.telefone}` : ''
        }`,
        telefone: a.telefone,
        faixa: a.faixa,
        grau: a.grau,
        mensagem: `Oss, ${a.nome}! Tudo bem? Passando aqui da academia de Jiu-Jitsu.`,
      }))
    )
  }

  function abrirModalValidade(tipo: 'CARTEIRINHA' | 'APTIDAO') {
    const lista =
      tipo === 'CARTEIRINHA' ? resumoAlunos.carteirinhaAlerta : resumoAlunos.aptidaoAlerta
    const label = tipo === 'CARTEIRINHA' ? 'Carteirinha CBJJ' : 'Aptidão Médica'

    setModalTitulo(`${label} — Atenção`)
    setModalSubtitulo(`${lista.length} vencida(s) ou vencendo em até 30 dias`)
    setModalItens(
      lista.map((a) => {
        const data = tipo === 'CARTEIRINHA' ? a.vencimento_carteirinha : a.vencimento_aptidao
        const st = statusValidade(data, hojeStr)
        return {
          id: a.id,
          nome: a.nome,
          detalhe: `Vencimento: ${formatarDataBR(data)}${
            tipo === 'CARTEIRINHA' && a.carteirinha_cbjj ? ` • Nº ${a.carteirinha_cbjj}` : ''
          }`,
          badge: st === 'vencida' ? 'VENCIDA' : 'VENCENDO',
          badgeCor:
            st === 'vencida' ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-300',
          telefone: a.telefone,
          faixa: a.faixa,
          grau: a.grau,
          mensagem: `Oss, ${a.nome}! Tudo bem? Notei aqui no sistema que sua ${label} está ${
            st === 'vencida' ? 'vencida desde' : 'próxima do vencimento em'
          } ${formatarDataBR(data)}. Qualquer dúvida estamos à disposição para regularizar!`,
        }
      })
    )
  }

  function abrirModalFinanceiro(tipo: 'PAGO' | 'AGUARDANDO' | 'ABERTO') {
    const lista =
      tipo === 'PAGO'
        ? resumoFinanceiro.pagos
        : tipo === 'AGUARDANDO'
        ? resumoFinanceiro.aguardando
        : resumoFinanceiro.abertos

    const titulos = {
      PAGO: `Pagos (${mesAtual})`,
      AGUARDANDO: `Aguardando Confirmação Pix`,
      ABERTO: `Em Aberto / Atrasados (${mesAtual})`,
    }

    setModalTitulo(titulos[tipo])
    setModalSubtitulo(`${lista.length} aluno(s)`)
    setModalItens(
      lista.map((m) => ({
        id: m.id,
        nome: m.alunos?.nome ?? 'Aluno',
        detalhe: `R$ ${Number(m.valor).toFixed(2).replace('.', ',')} • Ref. ${m.referencia}`,
        telefone: m.alunos?.telefone ?? null,
        mensalidadeId: m.id,
        statusMensalidade: m.status,
        badge: m.status.replace('_', ' '),
        badgeCor:
          m.status === 'PAGO'
            ? 'bg-emerald-500/20 text-emerald-400'
            : m.status === 'AGUARDANDO_CONFIRMACAO'
            ? 'bg-amber-500/20 text-amber-300'
            : 'bg-red-500/20 text-red-400',
        mensagem:
          tipo === 'PAGO'
            ? `Oss, ${m.alunos?.nome ?? ''}! Pagamento da mensalidade ${m.referencia} confirmado. Bons treinos!`
            : `Oss, ${m.alunos?.nome ?? ''}! Tudo bem? Sobre a mensalidade de ${m.referencia} (R$ ${Number(
                m.valor
              )
                .toFixed(2)
                .replace('.', ',')}), você consegue pagar pelo QR Code Pix direto no app da academia. Qualquer dúvida estou por aqui!`,
      }))
    )
  }

  const alunosFiltrados = useMemo(() => {
    return alunos.filter((a) => {
      const matchNome = a.nome.toLowerCase().includes(busca.toLowerCase())
      const matchSit = filtroSituacao === 'TODOS' || a.situacao === filtroSituacao
      const matchFaixa = filtroFaixa === 'TODAS' || a.faixa === filtroFaixa
      return matchNome && matchSit && matchFaixa
    })
  }, [alunos, busca, filtroSituacao, filtroFaixa])

  async function confirmarPagamento(id: string) {
    const { error } = await supabase
      .from('mensalidades')
      .update({
        status: 'PAGO',
        confirmado_em: new Date().toISOString(),
        confirmado_por: userId,
      })
      .eq('id', id)

    if (!error) {
      setModalTitulo(null)
      carregarDados()
    }
  }

  async function gerarMensalidadesDoMes() {
    const ativos = alunos.filter((a) => a.situacao === 'ATIVO')
    if (ativos.length === 0) {
      alert('Nenhum aluno ATIVO encontrado para gerar cobrança.')
      return
    }

    const mes = mesAtual || new Date().toISOString().slice(0, 7)

    const { data: pix } = await supabase
      .from('configuracao_pix')
      .select('valor_mensalidade_padrao')
      .eq('id', 1)
      .maybeSingle()

    const valorPadrao = pix?.valor_mensalidade_padrao ?? 150
    const existentes = new Set(mensalidades.map((m) => m.aluno_id))
    const novos = ativos
      .filter((a) => !existentes.has(a.id))
      .map((a) => ({
        aluno_id: a.id,
        referencia: mes,
        valor: valorPadrao,
        data_vencimento: `${mes}-10`,
        status: 'EM_ABERTO',
      }))

    if (novos.length === 0) {
      alert(`Todos os ${ativos.length} alunos ativos já possuem cobrança em ${mes}.`)
      return
    }

    const { error } = await supabase.from('mensalidades').insert(novos)

    if (error) {
      alert(`Erro ao gerar cobranças: ${error.message}`)
      return
    }

    alert(`${novos.length} cobrança(s) gerada(s) com sucesso para ${mes}!`)
    carregarDados()
  }

  async function salvarAluno(e: React.FormEvent) {
    e.preventDefault()
    setErroAluno('')
    setSalvandoAluno(true)

    try {
      const res = await fetch('/api/criar-usuario', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...novoAluno,
          role: 'ALUNO',
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        setErroAluno(data.error ?? 'Erro ao criar aluno e acesso.')
        setSalvandoAluno(false)
        return
      }

      setNovoAluno(ESTADO_INICIAL_ALUNO)
      setMostrarFormAluno(false)
      carregarDados()
    } catch {
      setErroAluno('Erro de conexão ao criar aluno.')
    } finally {
      setSalvandoAluno(false)
    }
  }

  async function alterarSituacaoAluno(
    aluno: Aluno,
    novaSituacao: 'ATIVO' | 'INATIVO' | 'TRANCADO'
  ) {
    const { error } = await supabase
      .from('alunos')
      .update({ situacao: novaSituacao })
      .eq('id', aluno.id)

    if (!error) {
      carregarDados()
    }
  }

  async function salvarEdicaoAluno(e: React.FormEvent) {
    e.preventDefault()
    if (!alunoEditando) return
    setErroEdicao('')
    setSalvandoEdicao(true)

    const { error } = await supabase
      .from('alunos')
      .update({
        nome: alunoEditando.nome,
        telefone: alunoEditando.telefone || null,
        cpf: alunoEditando.cpf || null,
        categoria: alunoEditando.categoria || null,
        faixa: alunoEditando.faixa,
        grau: Number(alunoEditando.grau),
        carteirinha_cbjj: alunoEditando.carteirinha_cbjj || null,
        vencimento_carteirinha: alunoEditando.vencimento_carteirinha || null,
        vencimento_aptidao: alunoEditando.vencimento_aptidao || null,
        contato_emergencia: alunoEditando.contato_emergencia || null,
        fone_emergencia: alunoEditando.fone_emergencia || null,
        situacao: alunoEditando.situacao,
      })
      .eq('id', alunoEditando.id)

    setSalvandoEdicao(false)

    if (error) {
      setErroEdicao(`Erro ao atualizar aluno: ${error.message}`)
      return
    }

    setAlunoEditando(null)
    carregarDados()
  }

  async function salvarExperimental(e: React.FormEvent) {
    e.preventDefault()
    const dataHoje = new Date().toISOString().slice(0, 10)
    const { error } = await supabase.from('aulas_experimentais').insert([
      {
        nome: novaExp.nome,
        telefone: novaExp.telefone || null,
        data_aula: novaExp.data_aula || dataHoje,
      },
    ])
    if (!error) {
      setNovaExp({ nome: '', telefone: '', data_aula: dataHoje })
      setMostrarFormExp(false)
      carregarDados()
    }
  }

  async function alternarConvertido(exp: Experimental) {
    await supabase
      .from('aulas_experimentais')
      .update({ convertido: !exp.convertido })
      .eq('id', exp.id)
    carregarDados()
  }

  async function matricularExperimental(exp: Experimental) {
    // 1. Marca como convertido no banco
    await supabase
      .from('aulas_experimentais')
      .update({ convertido: true })
      .eq('id', exp.id)

    // 2. Pré-preenche o formulário de Novo Aluno e abre a aba Alunos
    setNovoAluno({
      ...ESTADO_INICIAL_ALUNO,
      nome: exp.nome,
      telefone: exp.telefone ?? '',
    })
    setAba('alunos')
    setMostrarFormAluno(true)
    carregarDados()
  }

  async function sair() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  if (carregando) {
    return (
      <main className="flex-1 text-zinc-300 flex items-center justify-center p-4">
        Carregando tatame...
      </main>
    )
  }

  return (
    <main className="flex-1 text-white p-4 pb-10">
      <div className="max-w-3xl mx-auto space-y-4">
        {/* Cabeçalho com destaque BJJ */}
        <header className="flex items-center justify-between pt-2 pb-2 border-b border-zinc-800/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-700 to-zinc-900 border border-red-500/40 flex items-center justify-center font-black text-sm tracking-tighter">
              BJJ
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-red-400 font-semibold">
                {role === 'ADMIN_FINANCEIRO' ? 'Financeiro • Gestão' : 'Professor • Tatame'}
              </p>
              <h1 className="text-lg font-bold leading-tight text-white">Painel Academia BJJ</h1>
            </div>
          </div>
          <div className="flex gap-2">
            {role === 'ADMIN_FINANCEIRO' && (
              <button
                onClick={() => router.push('/config-pix')}
                className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-700 transition"
                title="Configurar Pix"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={sair}
              className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-red-400 hover:border-red-900/60 transition"
              title="Sair"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Cards Financeiros clicáveis (somente ADMIN_FINANCEIRO) */}
        {role === 'ADMIN_FINANCEIRO' && (
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-3.5">
              <p className="text-[11px] text-zinc-400">Cobranças ({mesAtual})</p>
              <p className="text-xl font-bold mt-0.5">{resumoFinanceiro.totalQtd}</p>
              <p className="text-xs text-zinc-400">
                R$ {resumoFinanceiro.totalValor.toFixed(2).replace('.', ',')}
              </p>
            </div>

            <button
              onClick={() => abrirModalFinanceiro('PAGO')}
              className="text-left bg-emerald-950/30 border border-emerald-800/60 hover:border-emerald-500 rounded-2xl p-3.5 transition"
            >
              <p className="text-[11px] text-emerald-400 flex items-center justify-between">
                Pago <ChevronRight className="w-3 h-3" />
              </p>
              <p className="text-xl font-bold mt-0.5">{resumoFinanceiro.pagos.length}</p>
              <p className="text-xs text-emerald-400/80">
                R$ {resumoFinanceiro.pagosValor.toFixed(2).replace('.', ',')}
              </p>
            </button>

            <button
              onClick={() => abrirModalFinanceiro('AGUARDANDO')}
              className="text-left bg-amber-950/30 border border-amber-700/60 hover:border-amber-400 rounded-2xl p-3.5 transition"
            >
              <p className="text-[11px] text-amber-400 flex items-center justify-between">
                Aguardando Pix <ChevronRight className="w-3 h-3" />
              </p>
              <p className="text-xl font-bold mt-0.5">{resumoFinanceiro.aguardando.length}</p>
              <p className="text-xs text-amber-300/80">Conferir banco</p>
            </button>

            <button
              onClick={() => abrirModalFinanceiro('ABERTO')}
              className="text-left bg-red-950/30 border border-red-800/60 hover:border-red-500 rounded-2xl p-3.5 transition"
            >
              <p className="text-[11px] text-red-400 flex items-center justify-between">
                Em aberto <ChevronRight className="w-3 h-3" />
              </p>
              <p className="text-xl font-bold mt-0.5">{resumoFinanceiro.abertos.length}</p>
              <p className="text-xs text-red-300/80">
                R$ {resumoFinanceiro.abertosValor.toFixed(2).replace('.', ',')}
              </p>
            </button>
          </section>
        )}

        {/* Painel de Faixas e Validades */}
        <section className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <Award className="w-4 h-4 text-red-500" />
              Alunos Ativos por Faixa ({resumoAlunos.totalAtivos})
            </h2>
            <span className="text-[11px] text-zinc-500">Toque para ver a lista</span>
          </div>

          <div className="grid grid-cols-5 gap-2 text-center">
            {Object.entries(resumoAlunos.faixas).map(([faixa, lista]) => (
              <button
                key={faixa}
                onClick={() => abrirModalFaixa(faixa)}
                className={`rounded-xl py-2.5 px-1 border transition hover:scale-[1.03] active:scale-95 ${
                  ESTILO_CARD_FAIXA[faixa]
                }`}
              >
                <p className="text-lg font-black leading-none">{lista.length}</p>
                <p className="text-[10px] font-semibold mt-1 uppercase tracking-wide">{faixa}</p>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <button
              onClick={() => abrirModalValidade('CARTEIRINHA')}
              className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 border text-xs transition ${
                resumoAlunos.carteirinhaAlerta.length > 0
                  ? 'bg-amber-500/10 border-amber-700/80 text-amber-300 hover:border-amber-400'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-400'
              }`}
            >
              <span className="flex items-center gap-2 font-medium">
                <AlertTriangle className="w-4 h-4" /> Carteirinha CBJJ (vencendo/vencida)
              </span>
              <span className="font-black text-sm">{resumoAlunos.carteirinhaAlerta.length}</span>
            </button>

            <button
              onClick={() => abrirModalValidade('APTIDAO')}
              className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 border text-xs transition ${
                resumoAlunos.aptidaoAlerta.length > 0
                  ? 'bg-red-500/10 border-red-800/80 text-red-300 hover:border-red-500'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-400'
              }`}
            >
              <span className="flex items-center gap-2 font-medium">
                <AlertTriangle className="w-4 h-4" /> Aptidão Médica (vencendo/vencida)
              </span>
              <span className="font-black text-sm">{resumoAlunos.aptidaoAlerta.length}</span>
            </button>
          </div>
        </section>

        {/* Abas de navegação */}
        <nav className="flex gap-2 bg-zinc-900/90 p-1 rounded-xl border border-zinc-800">
          {role === 'ADMIN_FINANCEIRO' && (
            <button
              onClick={() => setAba('financeiro')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-medium transition ${
                aba === 'financeiro' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Wallet className="w-4 h-4" /> Financeiro
            </button>
          )}
          <button
            onClick={() => setAba('alunos')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-medium transition ${
              aba === 'alunos' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" /> Alunos
          </button>
          <button
            onClick={() => setAba('experimentais')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-medium transition ${
              aba === 'experimentais' ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <UserPlus className="w-4 h-4" /> Experimentais
          </button>
        </nav>

        {/* ABA FINANCEIRO */}
        {aba === 'financeiro' && role === 'ADMIN_FINANCEIRO' && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-sm text-zinc-300">Mensalidades de {mesAtual}</h2>
              <button
                onClick={gerarMensalidadesDoMes}
                className="text-xs bg-zinc-800 hover:bg-zinc-700 px-3 py-1.5 rounded-lg font-medium border border-zinc-700"
              >
                + Gerar cobranças do mês
              </button>
            </div>

            {mensalidades.length === 0 ? (
              <p className="text-sm text-zinc-400 bg-zinc-900/90 border border-zinc-800 rounded-xl p-4">
                Nenhuma mensalidade gerada para {mesAtual}. Clique em "+ Gerar cobranças do
                mês".
              </p>
            ) : (
              <div className="space-y-2">
                {mensalidades.map((m) => {
                  const wa = linkWhatsApp(
                    m.alunos?.telefone ?? null,
                    `Oss, ${m.alunos?.nome ?? ''}! Sobre a mensalidade de ${m.referencia} (R$ ${Number(
                      m.valor
                    )
                      .toFixed(2)
                      .replace('.', ',')}).`
                  )
                  return (
                    <div
                      key={m.id}
                      className="bg-zinc-900/90 border border-zinc-800 rounded-xl p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{m.alunos?.nome ?? 'Aluno'}</p>
                        <p className="text-xs text-zinc-400">
                          R$ {Number(m.valor).toFixed(2).replace('.', ',')} •{' '}
                          {m.status.replace('_', ' ')}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {wa && (
                          <a
                            href={wa}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600 hover:text-white transition"
                            title="Chamar no WhatsApp"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                        )}
                        {m.status === 'PAGO' ? (
                          <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1 px-2">
                            <CheckCircle2 className="w-4 h-4" /> Pago
                          </span>
                        ) : (
                          <button
                            onClick={() => confirmarPagamento(m.id)}
                            className="text-xs bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 rounded-lg font-semibold"
                          >
                            Confirmar
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )}

        {/* ABA ALUNOS */}
        {aba === 'alunos' && (
          <section className="space-y-3">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
                <input
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar aluno..."
                  className="w-full bg-zinc-900/90 border border-zinc-800 rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
                />
              </div>
              <button
                onClick={() => setMostrarFormAluno(!mostrarFormAluno)}
                className="flex items-center gap-1 bg-red-600 hover:bg-red-500 px-3 py-2 rounded-lg text-sm font-semibold"
              >
                <Plus className="w-4 h-4" /> Novo
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={filtroSituacao}
                onChange={(e) => setFiltroSituacao(e.target.value)}
                className="bg-zinc-900/90 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
              >
                <option value="ATIVO">Ativos</option>
                <option value="INATIVO">Inativos</option>
                <option value="TRANCADO">Trancados</option>
                <option value="TODOS">Todos</option>
              </select>
              <select
                value={filtroFaixa}
                onChange={(e) => setFiltroFaixa(e.target.value)}
                className="bg-zinc-900/90 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
              >
                <option value="TODAS">Todas as faixas</option>
                <option value="Branca">Branca</option>
                <option value="Azul">Azul</option>
                <option value="Roxa">Roxa</option>
                <option value="Marrom">Marrom</option>
                <option value="Preta">Preta</option>
              </select>
            </div>

            {mostrarFormAluno && (
              <form
                onSubmit={salvarAluno}
                className="bg-zinc-900/95 border border-zinc-800 rounded-xl p-4 space-y-3"
              >
                {erroAluno && (
                  <p className="text-xs text-red-300 bg-red-500/10 border border-red-800/60 rounded-lg p-2.5">
                    {erroAluno}
                  </p>
                )}

                <input
                  required
                  placeholder="Nome completo"
                  value={novoAluno.nome}
                  onChange={(e) => setNovoAluno({ ...novoAluno, nome: e.target.value })}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder:text-zinc-500"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="email"
                    required
                    placeholder="E-mail de acesso (login)"
                    value={novoAluno.email}
                    onChange={(e) => setNovoAluno({ ...novoAluno, email: e.target.value })}
                    className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder:text-zinc-500"
                  />
                  <input
                    type="text"
                    required
                    minLength={6}
                    placeholder="Senha provisória (mín. 6)"
                    value={novoAluno.password}
                    onChange={(e) => setNovoAluno({ ...novoAluno, password: e.target.value })}
                    className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder:text-zinc-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    placeholder="WhatsApp (com DDD)"
                    value={novoAluno.telefone}
                    onChange={(e) => setNovoAluno({ ...novoAluno, telefone: e.target.value })}
                    className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder:text-zinc-500"
                  />
                  <input
                    placeholder="CPF (000.000.000-00)"
                    value={novoAluno.cpf}
                    onChange={(e) => setNovoAluno({ ...novoAluno, cpf: e.target.value })}
                    className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder:text-zinc-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={novoAluno.categoria}
                    onChange={(e) => setNovoAluno({ ...novoAluno, categoria: e.target.value })}
                    className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white"
                  >
                    <option value="Mirim">Mirim</option>
                    <option value="Infantil">Infantil</option>
                    <option value="Infanto-Juvenil">Infanto-Juvenil</option>
                    <option value="Juvenil">Juvenil</option>
                    <option value="Adulto">Adulto</option>
                    <option value="Master 1">Master 1</option>
                    <option value="Master 2">Master 2</option>
                    <option value="Master 3">Master 3</option>
                    <option value="Master 4">Master 4</option>
                    <option value="Master 5+">Master 5+</option>
                  </select>
                  <input
                    placeholder="Nº da Carteirinha CBJJ"
                    value={novoAluno.carteirinha_cbjj}
                    onChange={(e) =>
                      setNovoAluno({ ...novoAluno, carteirinha_cbjj: e.target.value })
                    }
                    className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder:text-zinc-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={novoAluno.faixa}
                    onChange={(e) => setNovoAluno({ ...novoAluno, faixa: e.target.value })}
                    className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white"
                  >
                    <option value="Branca">Branca</option>
                    <option value="Azul">Azul</option>
                    <option value="Roxa">Roxa</option>
                    <option value="Marrom">Marrom</option>
                    <option value="Preta">Preta</option>
                  </select>
                  <select
                    value={novoAluno.grau}
                    onChange={(e) => setNovoAluno({ ...novoAluno, grau: Number(e.target.value) })}
                    className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white"
                  >
                    {[0, 1, 2, 3, 4].map((g) => (
                      <option key={g} value={g}>
                        {g}º grau
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-400">Venc. Carteirinha CBJJ</label>
                    <input
                      type="date"
                      value={novoAluno.vencimento_carteirinha}
                      onChange={(e) =>
                        setNovoAluno({ ...novoAluno, vencimento_carteirinha: e.target.value })
                      }
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-400">Venc. Aptidão Médica</label>
                    <input
                      type="date"
                      value={novoAluno.vencimento_aptidao}
                      onChange={(e) =>
                        setNovoAluno({ ...novoAluno, vencimento_aptidao: e.target.value })
                      }
                      className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    placeholder="Contato de emergência (Nome)"
                    value={novoAluno.contato_emergencia}
                    onChange={(e) =>
                      setNovoAluno({ ...novoAluno, contato_emergencia: e.target.value })
                    }
                    className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder:text-zinc-500"
                  />
                  <input
                    placeholder="Fone de emergência (com DDD)"
                    value={novoAluno.fone_emergencia}
                    onChange={(e) =>
                      setNovoAluno({ ...novoAluno, fone_emergencia: e.target.value })
                    }
                    className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder:text-zinc-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={salvandoAluno}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
                >
                  {salvandoAluno ? 'Criando ficha e acesso...' : 'Salvar Aluno e Criar Acesso'}
                </button>
              </form>
            )}

            <div className="space-y-2">
              {alunosFiltrados.map((a) => {
                const sCart = statusValidade(a.vencimento_carteirinha, hojeStr)
                const sApt = statusValidade(a.vencimento_aptidao, hojeStr)
                const wa = linkWhatsApp(
                  a.telefone,
                  `Oss, ${a.nome}! Tudo bem? Passando aqui da academia de Jiu-Jitsu.`
                )
                return (
                  <div
                    key={a.id}
                    className="bg-zinc-900/90 border border-zinc-800 rounded-xl p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate">{a.nome}</p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <FaixaBJJ faixa={a.faixa} grau={a.grau} />
                          <span className="text-xs text-zinc-400">
                            {a.categoria ?? 'Sem categoria'}
                          </span>
                          {a.carteirinha_cbjj && (
                            <span className="text-[11px] text-zinc-500">
                              • CBJJ #{a.carteirinha_cbjj}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {wa && (
                          <a
                            href={wa}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600 hover:text-white transition"
                            title="WhatsApp"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                        )}
                        <button
                          onClick={() => {
                            setErroEdicao('')
                            setAlunoEditando({ ...a })
                          }}
                          className="p-2 rounded-lg bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-white transition"
                          title="Editar dados do aluno"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <select
                          value={a.situacao}
                          onChange={(e) =>
                            alterarSituacaoAluno(
                              a,
                              e.target.value as 'ATIVO' | 'INATIVO' | 'TRANCADO'
                            )
                          }
                          className="text-[11px] px-2 py-1 rounded-full bg-zinc-800 border border-zinc-700 text-zinc-200 focus:outline-none focus:border-red-500"
                        >
                          <option value="ATIVO">ATIVO</option>
                          <option value="TRANCADO">TRANCADO</option>
                          <option value="INATIVO">INATIVO</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 text-[11px]">
                      <span
                        className={`px-2 py-0.5 rounded-md ${
                          sCart === 'vencida'
                            ? 'bg-red-500/20 text-red-400'
                            : sCart === 'vencendo'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-zinc-950 text-zinc-400'
                        }`}
                      >
                        CBJJ: {formatarDataBR(a.vencimento_carteirinha)}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md ${
                          sApt === 'vencida'
                            ? 'bg-red-500/20 text-red-400'
                            : sApt === 'vencendo'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-zinc-950 text-zinc-400'
                        }`}
                      >
                        Aptidão: {formatarDataBR(a.vencimento_aptidao)}
                      </span>
                      {a.cpf && (
                        <span className="px-2 py-0.5 rounded-md bg-zinc-950 text-zinc-400">
                          CPF: {a.cpf}
                        </span>
                      )}
                      {a.contato_emergencia && (
                        <span className="px-2 py-0.5 rounded-md bg-zinc-950 text-zinc-400">
                          Emergência: {a.contato_emergencia}
                          {a.fone_emergencia ? ` (${a.fone_emergencia})` : ''}
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {/* ABA AULAS EXPERIMENTAIS */}
        {aba === 'experimentais' && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-sm text-zinc-300">Aulas Experimentais</h2>
              <button
                onClick={() => setMostrarFormExp(!mostrarFormExp)}
                className="flex items-center gap-1 bg-red-600 hover:bg-red-500 px-3 py-1.5 rounded-lg text-xs font-semibold"
              >
                <Plus className="w-4 h-4" /> Registrar
              </button>
            </div>

            {mostrarFormExp && (
              <form
                onSubmit={salvarExperimental}
                className="bg-zinc-900/95 border border-zinc-800 rounded-xl p-4 space-y-3"
              >
                <input
                  required
                  placeholder="Nome do visitante"
                  value={novaExp.nome}
                  onChange={(e) => setNovaExp({ ...novaExp, nome: e.target.value })}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder:text-zinc-500"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    placeholder="WhatsApp (com DDD)"
                    value={novaExp.telefone}
                    onChange={(e) => setNovaExp({ ...novaExp, telefone: e.target.value })}
                    className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder:text-zinc-500"
                  />
                  <input
                    type="date"
                    value={novaExp.data_aula}
                    onChange={(e) => setNovaExp({ ...novaExp, data_aula: e.target.value })}
                    className="bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full bg-emerald-600 hover:bg-emerald-500 py-2 rounded-lg text-sm font-semibold text-white"
                >
                  Salvar Experimental
                </button>
              </form>
            )}

            <div className="space-y-2">
              {experimentais.map((exp) => {
                const wa = linkWhatsApp(
                  exp.telefone,
                  `Oss, ${exp.nome}! Gostou da aula experimental de Jiu-Jitsu? Qualquer dúvida sobre os horários e matrícula, é só chamar!`
                )
                return (
                  <div
                    key={exp.id}
                    className="bg-zinc-900/90 border border-zinc-800 rounded-xl p-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-medium text-sm">{exp.nome}</p>
                      <p className="text-xs text-zinc-400">
                        {formatarDataBR(exp.data_aula)}
                        {exp.telefone ? ` • ${exp.telefone}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {wa && (
                        <a
                          href={wa}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 rounded-lg bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600 hover:text-white transition"
                          title="Chamar no WhatsApp"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </a>
                      )}
                      {!exp.convertido && (
                        <button
                          onClick={() => matricularExperimental(exp)}
                          className="text-xs px-3 py-1 rounded-full font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition"
                        >
                          Matricular
                        </button>
                      )}
                      <button
                        onClick={() => alternarConvertido(exp)}
                        className={`text-xs px-3 py-1 rounded-full font-semibold ${
                          exp.convertido
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : 'bg-zinc-800 text-zinc-400'
                        }`}
                      >
                        {exp.convertido ? 'Convertido: SIM' : 'Convertido: NÃO'}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )}
      </div>

      {/* MODAL DE LISTA AO CLICAR NOS INDICADORES */}
      {modalTitulo && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setModalTitulo(null)}
        >
          <div
            className="w-full sm:max-w-lg bg-zinc-900 border border-zinc-800 rounded-t-2xl sm:rounded-2xl max-h-[82vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-zinc-800">
              <div>
                <h3 className="font-bold text-base">{modalTitulo}</h3>
                <p className="text-xs text-zinc-400">{modalSubtitulo}</p>
              </div>
              <button
                onClick={() => setModalTitulo(null)}
                className="p-2 rounded-lg bg-zinc-800 text-zinc-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2.5">
              {modalItens.length === 0 ? (
                <p className="text-sm text-zinc-400 text-center py-6">
                  Nenhum aluno neste indicador no momento.
                </p>
              ) : (
                modalItens.map((item) => {
                  const wa = linkWhatsApp(item.telefone, item.mensagem)
                  return (
                    <div
                      key={item.id}
                      className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-sm truncate">{item.nome}</p>
                          {item.badge && (
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                item.badgeCor ?? 'bg-zinc-800 text-zinc-300'
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {item.faixa && <FaixaBJJ faixa={item.faixa} grau={item.grau ?? 0} />}
                          <p className="text-xs text-zinc-400">{item.detalhe}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {item.mensalidadeId && item.statusMensalidade !== 'PAGO' && (
                          <button
                            onClick={() => confirmarPagamento(item.mensalidadeId!)}
                            className="text-[11px] bg-emerald-600 hover:bg-emerald-500 px-2.5 py-2 rounded-lg font-semibold"
                          >
                            Dar baixa
                          </button>
                        )}
                        {wa ? (
                          <a
                            href={wa}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-3 py-2 rounded-lg transition"
                          >
                            <MessageCircle className="w-4 h-4" /> WhatsApp
                          </a>
                        ) : (
                          <span className="text-[10px] text-zinc-500 px-2">Sem nº</span>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE EDIÇÃO DE ALUNO */}
      {alunoEditando && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setAlunoEditando(null)}
        >
          <form
            onSubmit={salvarEdicaoAluno}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-zinc-900 border border-zinc-800 rounded-t-2xl sm:rounded-2xl max-h-[88vh] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between p-4 border-b border-zinc-800">
              <div>
                <h3 className="font-bold text-base text-white">Editar Aluno</h3>
                <p className="text-xs text-zinc-400">
                  Atualize telefone, faixa, validades ou emergência
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAlunoEditando(null)}
                className="p-2 rounded-lg bg-zinc-800 text-zinc-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3">
              {erroEdicao && (
                <p className="text-xs text-red-300 bg-red-500/10 border border-red-800/60 rounded-lg p-2.5">
                  {erroEdicao}
                </p>
              )}

              <div className="space-y-1">
                <label className="text-[11px] text-zinc-400">Nome completo</label>
                <input
                  required
                  value={alunoEditando.nome}
                  onChange={(e) => setAlunoEditando({ ...alunoEditando, nome: e.target.value })}
                  className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-400">WhatsApp (com DDD)</label>
                  <input
                    value={alunoEditando.telefone ?? ''}
                    onChange={(e) =>
                      setAlunoEditando({ ...alunoEditando, telefone: e.target.value })
                    }
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-400">CPF</label>
                  <input
                    value={alunoEditando.cpf ?? ''}
                    onChange={(e) => setAlunoEditando({ ...alunoEditando, cpf: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-400">Categoria</label>
                  <select
                    value={alunoEditando.categoria ?? 'Adulto'}
                    onChange={(e) =>
                      setAlunoEditando({ ...alunoEditando, categoria: e.target.value })
                    }
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white"
                  >
                    <option value="Mirim">Mirim</option>
                    <option value="Infantil">Infantil</option>
                    <option value="Infanto-Juvenil">Infanto-Juvenil</option>
                    <option value="Juvenil">Juvenil</option>
                    <option value="Adulto">Adulto</option>
                    <option value="Master 1">Master 1</option>
                    <option value="Master 2">Master 2</option>
                    <option value="Master 3">Master 3</option>
                    <option value="Master 4">Master 4</option>
                    <option value="Master 5+">Master 5+</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-400">Nº Carteirinha CBJJ</label>
                  <input
                    value={alunoEditando.carteirinha_cbjj ?? ''}
                    onChange={(e) =>
                      setAlunoEditando({ ...alunoEditando, carteirinha_cbjj: e.target.value })
                    }
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-400">Faixa</label>
                  <select
                    value={alunoEditando.faixa}
                    onChange={(e) => setAlunoEditando({ ...alunoEditando, faixa: e.target.value })}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white"
                  >
                    <option value="Branca">Branca</option>
                    <option value="Azul">Azul</option>
                    <option value="Roxa">Roxa</option>
                    <option value="Marrom">Marrom</option>
                    <option value="Preta">Preta</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-400">Grau</label>
                  <select
                    value={alunoEditando.grau}
                    onChange={(e) =>
                      setAlunoEditando({ ...alunoEditando, grau: Number(e.target.value) })
                    }
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white"
                  >
                    {[0, 1, 2, 3, 4].map((g) => (
                      <option key={g} value={g}>
                        {g}º grau
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-400">Venc. Carteirinha CBJJ</label>
                  <input
                    type="date"
                    value={alunoEditando.vencimento_carteirinha ?? ''}
                    onChange={(e) =>
                      setAlunoEditando({ ...alunoEditando, vencimento_carteirinha: e.target.value })
                    }
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-400">Venc. Aptidão Médica</label>
                  <input
                    type="date"
                    value={alunoEditando.vencimento_aptidao ?? ''}
                    onChange={(e) =>
                      setAlunoEditando({ ...alunoEditando, vencimento_aptidao: e.target.value })
                    }
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-400">Contato de emergência</label>
                  <input
                    value={alunoEditando.contato_emergencia ?? ''}
                    onChange={(e) =>
                      setAlunoEditando({ ...alunoEditando, contato_emergencia: e.target.value })
                    }
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-400">Fone de emergência</label>
                  <input
                    value={alunoEditando.fone_emergencia ?? ''}
                    onChange={(e) =>
                      setAlunoEditando({ ...alunoEditando, fone_emergencia: e.target.value })
                    }
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-zinc-800 flex gap-2">
              <button
                type="button"
                onClick={() => setAlunoEditando(null)}
                className="flex-1 bg-zinc-800 hover:bg-zinc-700 py-2 rounded-lg text-sm font-semibold text-white"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvandoEdicao}
                className="flex-1 bg-emerald-600 hover:bg-emerald-500 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50"
              >
                {salvandoEdicao ? 'Salvando...' : 'Salvar Alterações'}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  )
}