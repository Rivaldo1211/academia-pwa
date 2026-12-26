'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, CheckCircle2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

type Modo = 'login' | 'cadastro' | 'recuperar'

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()

  const [modo, setModo] = useState<Modo>('login')
  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [aceiteLgpd, setAceiteLgpd] = useState(false)

  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState('')
  const [carregando, setCarregando] = useState(false)

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    setSucesso('')
    setCarregando(true)

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error || !data.user) {
      setErro('E-mail ou senha inválidos.')
      setCarregando(false)
      return
    }

    const { data: perfil } = await supabase
      .from('perfis')
      .select('role')
      .eq('id', data.user.id)
      .single()

    if (perfil?.role === 'ADMIN_FINANCEIRO' || perfil?.role === 'PROFESSOR') {
      router.push('/admin')
    } else {
      router.push('/aluno')
    }
  }

  async function handleCadastro(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    setSucesso('')

    if (!aceiteLgpd) {
      setErro('Você precisa aceitar os Termos de Uso e a Política de Privacidade (LGPD).')
      return
    }

    setCarregando(true)

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          nome,
          telefone,
          aceite_lgpd_em: new Date().toISOString(),
          versao_termos: '1.0',
        },
      },
    })

    if (error || !data.user) {
      setErro(error?.message ?? 'Não foi possível criar a conta.')
      setCarregando(false)
      return
    }

    // Cria perfil padrão como aluno e registra na tabela alunos
    await supabase.from('perfis').insert([
      {
        id: data.user.id,
        nome,
        role: 'ALUNO',
      },
    ])

    await supabase.from('alunos').insert([
      {
        user_id: data.user.id,
        nome,
        telefone: telefone || null,
        faixa: 'Branca',
        grau: 0,
        situacao: 'ATIVO',
      },
    ])

    setSucesso('Conta criada! Verifique seu e-mail (se a confirmação estiver ativa) ou faça login.')
    setCarregando(false)
    setModo('login')
  }

  async function handleRecuperar(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    setSucesso('')
    setCarregando(true)

    // Se digitou e-mail, envia link oficial de redefinição do Supabase
    if (email.includes('@')) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/login`,
      })

      if (error) {
        setErro('Não foi possível enviar o e-mail de recuperação.')
      } else {
        setSucesso('Enviamos um link de redefinição para o seu e-mail!')
      }
    } else {
      // Para telefone/WhatsApp, orienta o fluxo (ou integra Twilio/SMS futuramente)
      setSucesso(
        'Para recuperação por telefone/WhatsApp, solicite ao professor ou recepção da academia a redefinição do seu acesso.'
      )
    }

    setCarregando(false)
  }

  return (
    <main className="min-h-screen bg-[#0a0a0c] text-white flex flex-col lg:flex-row">
      {/* LADO ESQUERDO (Desktop) / BANNER TOPO (Mobile): Imagem 100% visível */}
      <section className="relative h-52 sm:h-64 lg:h-auto lg:w-[55%] overflow-hidden shrink-0">
        <div
          className="absolute inset-0 bg-cover bg-center animate-[kenburns_18s_ease-in-out_infinite_alternate]"
          style={{ backgroundImage: "url('/bjj-bg.jpg')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0c] via-transparent to-black/30 lg:bg-gradient-to-r lg:from-transparent lg:via-black/20 lg:to-[#0a0a0c]" />

        <div className="hidden lg:flex flex-col justify-end h-full relative z-10 p-12 space-y-2">
          <p className="text-xs uppercase tracking-[0.2em] text-red-400 font-bold">
            Gestão de Tatame
          </p>
          <h2 className="text-4xl font-black tracking-tight max-w-md leading-tight">
            Disciplina no tatame. Controle na palma da mão.
          </h2>
          <p className="text-sm text-zinc-300 max-w-sm">
            Acompanhe graduações, validade de carteirinhas, aulas experimentais e mensalidades Pix.
          </p>
        </div>
      </section>

      {/* LADO DIREITO (Desktop) / ABAIXO DO BANNER (Mobile): Formulário limpo */}
      <section className="flex-1 flex flex-col justify-between p-6 sm:p-10 lg:p-12">
        <div className="w-full max-w-sm mx-auto my-auto space-y-6">
          {/* Logo e Título */}
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-red-700 to-zinc-900 border border-red-500/40 flex items-center justify-center font-black text-sm tracking-tighter">
              BJJ
            </div>
            <div>
              <h1 className="text-xl font-bold leading-tight">Academia BJJ</h1>
              <p className="text-[11px] uppercase tracking-wider text-red-400 font-semibold">
                {modo === 'login'
                  ? 'Área de Acesso'
                  : modo === 'cadastro'
                  ? 'Criar Conta de Aluno'
                  : 'Recuperar Acesso'}
              </p>
            </div>
          </div>

          {sucesso && (
            <div className="flex items-start gap-2 rounded-xl bg-emerald-500/10 border border-emerald-700/60 p-3 text-xs text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{sucesso}</span>
            </div>
          )}

          {erro && (
            <p className="rounded-xl bg-red-500/10 border border-red-800/60 p-3 text-xs text-red-300">
              {erro}
            </p>
          )}

          {/* MODO LOGIN */}
          {modo === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs text-zinc-300 font-medium">E-mail</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3.5 py-2.5 text-sm focus:outline-none focus:border-red-500 transition"
                  placeholder="seu@email.com"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs text-zinc-300 font-medium">Senha</label>
                  <button
                    type="button"
                    onClick={() => {
                      setErro('')
                      setSucesso('')
                      setModo('recuperar')
                    }}
                    className="text-[11px] text-red-400 hover:underline"
                  >
                    Esqueceu a senha?
                  </button>
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3.5 py-2.5 text-sm focus:outline-none focus:border-red-500 transition"
                  placeholder="••••••••"
                />
              </div>

              <button
                type="submit"
                disabled={carregando}
                className="w-full rounded-xl bg-red-600 hover:bg-red-500 py-2.5 text-sm font-semibold transition disabled:opacity-50"
              >
                {carregando ? 'Entrando...' : 'Entrar no Tatame'}
              </button>

              <p className="text-center text-xs text-zinc-400">
                Ainda não tem conta?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setErro('')
                    setSucesso('')
                    setModo('cadastro')
                  }}
                  className="text-white font-semibold hover:text-red-400 transition"
                >
                  Cadastre-se
                </button>
              </p>
            </form>
          )}

          {/* MODO CADASTRO */}
          {modo === 'cadastro' && (
            <form onSubmit={handleCadastro} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs text-zinc-300 font-medium">Nome completo</label>
                <input
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3.5 py-2.5 text-sm focus:outline-none focus:border-red-500"
                  placeholder="Seu nome"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-zinc-300 font-medium">WhatsApp (com DDD)</label>
                <input
                  required
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3.5 py-2.5 text-sm focus:outline-none focus:border-red-500"
                  placeholder="44999999999"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-zinc-300 font-medium">E-mail</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3.5 py-2.5 text-sm focus:outline-none focus:border-red-500"
                  placeholder="seu@email.com"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs text-zinc-300 font-medium">Senha</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3.5 py-2.5 text-sm focus:outline-none focus:border-red-500"
                  placeholder="Mínimo 6 caracteres"
                />
              </div>

              <label className="flex items-start gap-2.5 text-[11px] text-zinc-400 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={aceiteLgpd}
                  onChange={(e) => setAceiteLgpd(e.target.checked)}
                  className="mt-0.5 accent-red-600"
                />
                <span>
                  Li e concordo com os{' '}
                  <Link href="/privacidade" className="text-zinc-200 underline hover:text-red-400">
                    Termos de Uso e Política de Privacidade (LGPD)
                  </Link>
                  .
                </span>
              </label>

              <button
                type="submit"
                disabled={carregando}
                className="w-full rounded-xl bg-red-600 hover:bg-red-500 py-2.5 text-sm font-semibold transition disabled:opacity-50"
              >
                {carregando ? 'Criando conta...' : 'Criar Minha Conta'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setErro('')
                  setSucesso('')
                  setModo('login')
                }}
                className="w-full flex items-center justify-center gap-1.5 text-xs text-zinc-400 hover:text-white pt-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Voltar para o login
              </button>
            </form>
          )}

          {/* MODO RECUPERAR SENHA */}
          {modo === 'recuperar' && (
            <form onSubmit={handleRecuperar} className="space-y-4">
              <p className="text-xs text-zinc-400">
                Digite seu <strong className="text-zinc-200">e-mail</strong> cadastrado para receber
                o link de redefinição ou seu <strong className="text-zinc-200">telefone</strong>{' '}
                para orientações.
              </p>

              <input
                type="text"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3.5 py-2.5 text-sm focus:outline-none focus:border-red-500"
                placeholder="seu@email.com ou 44999999999"
              />

              <button
                type="submit"
                disabled={carregando}
                className="w-full rounded-xl bg-red-600 hover:bg-red-500 py-2.5 text-sm font-semibold transition disabled:opacity-50"
              >
                {carregando ? 'Enviando...' : 'Recuperar Acesso'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setErro('')
                  setSucesso('')
                  setModo('login')
                }}
                className="w-full flex items-center justify-center gap-1.5 text-xs text-zinc-400 hover:text-white"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Voltar para o login
              </button>
            </form>
          )}
        </div>

        {/* Rodapé com LGPD, Versão e Assinatura do Dono */}
        <footer className="w-full max-w-sm mx-auto pt-8 text-center space-y-1 text-[11px] text-zinc-500">
          <div className="flex items-center justify-center gap-3">
            <Link href="/privacidade" className="hover:text-zinc-300 transition">
              Privacidade (LGPD)
            </Link>
            <span>•</span>
            <span>v1.0.0</span>
          </div>
          <p>
            Desenvolvido por <span className="text-zinc-400 font-medium">Rivaldo Sousa</span>
          </p>
        </footer>
      </section>
    </main>
  )
}
