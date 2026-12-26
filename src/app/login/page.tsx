'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, CheckCircle2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

type Modo = 'login' | 'recuperar'

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()

  const [modo, setModo] = useState<Modo>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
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

  async function handleRecuperar(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    setSucesso('')
    setCarregando(true)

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
      setSucesso(
        'Para recuperação por telefone/WhatsApp, solicite à recepção da academia a redefinição do seu acesso.'
      )
    }

    setCarregando(false)
  }

  return (
    <main className="flex-1 flex flex-col lg:flex-row text-white">
      {/* LADO ESQUERDO (Desktop) / BANNER TOPO (Mobile): Imagem 100% visível */}
      <section className="relative h-56 sm:h-72 lg:h-auto lg:w-[55%] overflow-hidden shrink-0">
        <div
          className="absolute inset-0 bg-cover bg-center animate-[kenburns_18s_ease-in-out_infinite_alternate]"
          style={{ backgroundImage: "url('/bjj-bg.jpg')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0c] via-transparent to-black/25 lg:bg-gradient-to-r lg:from-transparent lg:via-black/15 lg:to-[#0a0a0c]/90" />

        <div className="hidden lg:flex flex-col justify-end h-full relative z-10 p-12 space-y-2">
          <p className="text-xs uppercase tracking-[0.2em] text-red-400 font-bold">
            Gestão de Tatame
          </p>
          <h2 className="text-4xl font-black tracking-tight max-w-md leading-tight text-white">
            Disciplina no tatame. Controle na palma da mão.
          </h2>
          <p className="text-sm text-zinc-300 max-w-sm">
            Acompanhe graduações, validade de carteirinhas, aulas experimentais e mensalidades Pix.
          </p>
        </div>
      </section>

      {/* LADO DIREITO (Desktop) / ABAIXO DO BANNER (Mobile): Formulário limpo */}
      <section className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-12">
        <div className="w-full max-w-sm space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-red-700 to-zinc-900 border border-red-500/40 flex items-center justify-center font-black text-sm tracking-tighter text-white">
              BJJ
            </div>
            <div>
              <h1 className="text-xl font-bold leading-tight text-white">Academia BJJ</h1>
              <p className="text-[11px] uppercase tracking-wider text-red-400 font-semibold">
                {modo === 'login' ? 'Área de Acesso' : 'Recuperar Acesso'}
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

          {modo === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs text-zinc-300 font-medium">E-mail</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl bg-zinc-900/90 border border-zinc-800 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500 transition"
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
                  className="w-full rounded-xl bg-zinc-900/90 border border-zinc-800 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500 transition"
                  placeholder="••••••••"
                />
              </div>

              <button
                type="submit"
                disabled={carregando}
                className="w-full rounded-xl bg-red-600 hover:bg-red-500 py-2.5 text-sm font-semibold text-white transition disabled:opacity-50"
              >
                {carregando ? 'Entrando...' : 'Entrar no Tatame'}
              </button>

              <p className="text-center text-[11px] text-zinc-400 pt-1">
                Primeiro acesso? Solicite seu cadastro à recepção da academia.
              </p>
            </form>
          ) : (
            <form onSubmit={handleRecuperar} className="space-y-4">
              <p className="text-xs text-zinc-300">
                Digite seu <strong className="text-white">e-mail</strong> cadastrado para receber o
                link de redefinição ou seu <strong className="text-white">telefone</strong> para
                orientações.
              </p>

              <input
                type="text"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl bg-zinc-900/90 border border-zinc-800 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500 transition"
                placeholder="seu@email.com ou 44999999999"
              />

              <button
                type="submit"
                disabled={carregando}
                className="w-full rounded-xl bg-red-600 hover:bg-red-500 py-2.5 text-sm font-semibold text-white transition disabled:opacity-50"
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
                className="w-full flex items-center justify-center gap-1.5 text-xs text-zinc-400 hover:text-white transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Voltar para o login
              </button>
            </form>
          )}
        </div>
      </section>
    </main>
  )
}