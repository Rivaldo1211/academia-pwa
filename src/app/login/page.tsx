'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(false)

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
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

  return (
    <main className="relative min-h-screen flex items-center justify-center bg-[#0a0a0c] overflow-hidden p-4">
      {/* Imagem de fundo com movimento lento e contínuo */}
      <div
        className="absolute inset-0 bg-cover bg-center animate-[kenburns_18s_ease-in-out_infinite_alternate]"
        style={{ backgroundImage: "url('/bjj-bg.jpg')" }}
      />
      {/* Overlay escuro para leitura */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0c] via-[#0a0a0c]/75 to-[#0a0a0c]/55" />

      <form
        onSubmit={handleLogin}
        className="relative z-10 w-full max-w-sm bg-zinc-900/85 backdrop-blur-md border border-zinc-800/90 rounded-2xl p-6 space-y-5 shadow-2xl"
      >
        <div className="flex flex-col items-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-red-700 to-zinc-900 border border-red-500/40 flex items-center justify-center font-black text-base tracking-tighter text-white shadow-lg shadow-red-950/50">
            BJJ
          </div>
          <div className="text-center">
            <h1 className="text-xl font-bold text-white">Academia BJJ</h1>
            <p className="text-[11px] uppercase tracking-wider text-red-400 font-semibold">
              Área de Acesso
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs text-zinc-300 font-medium">E-mail</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl bg-zinc-950/90 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-red-500 transition"
              placeholder="seu@email.com"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-zinc-300 font-medium">Senha</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl bg-zinc-950/90 border border-zinc-700 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-red-500 transition"
              placeholder="••••••••"
            />
          </div>
        </div>

        {erro && <p className="text-xs text-red-400 text-center font-medium">{erro}</p>}

        <button
          type="submit"
          disabled={carregando}
          className="w-full rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold py-2.5 text-sm transition shadow-lg shadow-red-950/40 disabled:opacity-50"
        >
          {carregando ? 'Entrando...' : 'Entrar no Tatame'}
        </button>
      </form>
    </main>
  )
}