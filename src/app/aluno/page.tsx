'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { QRCodeSVG } from 'qrcode.react'
import { Copy, Check, LogOut, QrCode, ShieldCheck } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { gerarPayloadPix } from '@/lib/pix'

interface Aluno {
  id: string
  nome: string
  faixa: string
  grau: number
  categoria: string | null
  vencimento_carteirinha: string | null
  vencimento_aptidao: string | null
}

interface Mensalidade {
  id: string
  referencia: string
  valor: number
  data_vencimento: string
  status: 'EM_ABERTO' | 'AGUARDANDO_CONFIRMACAO' | 'PAGO' | 'ATRASADO'
}

interface ConfigPix {
  chave_pix: string
  nome_recebedor: string
  cidade: string
}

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
      className={`inline-flex items-center h-5 w-20 rounded-sm border overflow-hidden shrink-0 ${
        cores[faixa] ?? cores.Branca
      }`}
      title={`Faixa ${faixa} - ${grau}º grau`}
    >
      <div className="flex-1" />
      <div className={`h-full w-7 ${ponteira} flex items-center justify-end gap-[2px] px-[2px]`}>
        {Array.from({ length: Math.min(grau, 4) }).map((_, i) => (
          <span key={i} className="w-[2.5px] h-3 bg-white rounded-[1px]" />
        ))}
      </div>
    </div>
  )
}

export default function AlunoPage() {
  const supabase = createClient()
  const router = useRouter()

  const [aluno, setAluno] = useState<Aluno | null>(null)
  const [mensalidade, setMensalidade] = useState<Mensalidade | null>(null)
  const [pix, setPix] = useState<ConfigPix | null>(null)
  const [mostrarPix, setMostrarPix] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    async function carregar() {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login')
        return
      }

      const { data: alunoData } = await supabase
        .from('alunos')
        .select('id, nome, faixa, grau, categoria, vencimento_carteirinha, vencimento_aptidao')
        .eq('user_id', user.id)
        .single()

      if (alunoData) {
        setAluno(alunoData)

        const { data: mensData } = await supabase
          .from('mensalidades')
          .select('id, referencia, valor, data_vencimento, status')
          .eq('aluno_id', alunoData.id)
          .order('referencia', { ascending: false })
          .limit(1)
          .maybeSingle()

        setMensalidade(mensData)
      }

      const { data: pixData } = await supabase
        .from('configuracao_pix')
        .select('chave_pix, nome_recebedor, cidade')
        .eq('id', 1)
        .single()

      setPix(pixData)
      setCarregando(false)
    }

    carregar()
  }, [router, supabase])

  async function avisarPagamento() {
    if (!mensalidade) return
    setEnviando(true)

    const { error } = await supabase
      .from('mensalidades')
      .update({
        status: 'AGUARDANDO_CONFIRMACAO',
        avisado_em: new Date().toISOString(),
      })
      .eq('id', mensalidade.id)

    if (!error) {
      setMensalidade({ ...mensalidade, status: 'AGUARDANDO_CONFIRMACAO' })
      setMostrarPix(false)
    }
    setEnviando(false)
  }

  async function sair() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  const codigoPix =
    pix && mensalidade
      ? gerarPayloadPix({
          chave: pix.chave_pix,
          nome: pix.nome_recebedor,
          cidade: pix.cidade,
          valor: Number(mensalidade.valor),
        })
      : ''

  async function copiarPix() {
    await navigator.clipboard.writeText(codigoPix)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }

  if (carregando) {
    return (
      <main className="min-h-screen bg-[#0a0a0c] text-zinc-300 flex items-center justify-center">
        Carregando tatame...
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#0a0a0c] text-white p-4 pb-10">
      <div className="max-w-md mx-auto space-y-4">
        <header className="flex items-center justify-between pt-2 pb-2 border-b border-zinc-800/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-700 to-zinc-900 border border-red-500/40 flex items-center justify-center font-black text-sm tracking-tighter">
              BJJ
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-red-400 font-semibold">
                Área do Aluno
              </p>
              <h1 className="text-lg font-bold leading-tight">{aluno?.nome ?? 'Aluno'}</h1>
            </div>
          </div>
          <button
            onClick={sair}
            className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-red-400 hover:border-red-900/60 transition"
            title="Sair"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </header>

        {/* Faixa e Validades */}
        <section className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-3.5">
          <div className="flex items-center justify-between">
            <span className="text-sm text-zinc-400">Graduação</span>
            <div className="flex items-center gap-2">
              <FaixaBJJ faixa={aluno?.faixa ?? 'Branca'} grau={aluno?.grau ?? 0} />
              <span className="text-xs font-semibold text-zinc-200">
                {aluno?.grau ?? 0}º grau
              </span>
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-zinc-800/70 pt-3">
            <span className="text-sm text-zinc-400">Carteirinha CBJJ</span>
            <span className="text-sm font-medium">
              {aluno?.vencimento_carteirinha
                ? new Date(aluno.vencimento_carteirinha + 'T00:00:00').toLocaleDateString('pt-BR')
                : 'Não informado'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-zinc-400">Aptidão Médica</span>
            <span className="text-sm font-medium">
              {aluno?.vencimento_aptidao
                ? new Date(aluno.vencimento_aptidao + 'T00:00:00').toLocaleDateString('pt-BR')
                : 'Não informado'}
            </span>
          </div>
        </section>

        {/* Mensalidade e Pix */}
        <section className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Mensalidade</h2>
            {mensalidade && (
              <span
                className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                  mensalidade.status === 'PAGO'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : mensalidade.status === 'AGUARDANDO_CONFIRMACAO'
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'bg-red-500/20 text-red-400'
                }`}
              >
                {mensalidade.status.replace('_', ' ')}
              </span>
            )}
          </div>

          {!mensalidade ? (
            <p className="text-sm text-zinc-400">Nenhuma mensalidade lançada ainda.</p>
          ) : (
            <>
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-zinc-400">Ref. {mensalidade.referencia}</span>
                <span className="text-2xl font-bold">
                  R$ {Number(mensalidade.valor).toFixed(2).replace('.', ',')}
                </span>
              </div>

              {(mensalidade.status === 'EM_ABERTO' || mensalidade.status === 'ATRASADO') && (
                <button
                  onClick={() => setMostrarPix(!mostrarPix)}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-500 py-2.5 text-sm font-semibold transition"
                >
                  <QrCode className="w-4 h-4" />
                  {mostrarPix ? 'Ocultar QR Code Pix' : 'Pagar com Pix'}
                </button>
              )}

              {mostrarPix && codigoPix && (
                <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 space-y-3 text-center">
                  <div className="bg-white p-3 rounded-xl inline-block">
                    <QRCodeSVG value={codigoPix} size={180} />
                  </div>

                  <p className="text-xs text-zinc-400">
                    Chave: {pix?.chave_pix} • {pix?.nome_recebedor}
                  </p>

                  <button
                    onClick={copiarPix}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 py-2 text-sm font-medium transition"
                  >
                    {copiado ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    {copiado ? 'Código copiado!' : 'Copiar código Pix'}
                  </button>

                  <button
                    onClick={avisarPagamento}
                    disabled={enviando}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2 text-sm font-semibold disabled:opacity-50 transition"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    {enviando ? 'Enviando...' : 'Já paguei (Avisar recebedor)'}
                  </button>
                </div>
              )}

              {mensalidade.status === 'AGUARDANDO_CONFIRMACAO' && (
                <p className="text-xs text-amber-300 text-center">
                  Aviso enviado! Aguardando o responsável confirmar o recebimento no banco.
                </p>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  )
}