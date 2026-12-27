import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const {
      nome,
      email,
      password,
      telefone,
      role = 'ALUNO',
      cpf,
      categoria,
      faixa = 'Branca',
      grau = 0,
      numero_carteirinha,
      vencimento_carteirinha,
      vencimento_aptidao,
      contato_emergencia_nome,
      contato_emergencia_telefone,
    } = body

    if (!nome || !email || !password) {
      return NextResponse.json(
        { error: 'Nome, e-mail e senha são obrigatórios.' },
        { status: 400 }
      )
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: 'Configuração de servidor incompleta (SUPABASE_SERVICE_ROLE_KEY).' },
        { status: 500 }
      )
    }

    // Cliente administrativo (roda apenas no servidor)
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })

    // 1. Cria o usuário no Supabase Auth já confirmado
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { nome },
    })

    if (authError || !authData.user) {
      return NextResponse.json(
        { error: authError?.message ?? 'Erro ao criar login do usuário.' },
        { status: 400 }
      )
    }

    const userId = authData.user.id

    // 2. Cria o perfil de acesso
    const { error: perfilError } = await supabaseAdmin.from('perfis').insert([
      {
        id: userId,
        nome,
        role,
      },
    ])

    if (perfilError) {
      return NextResponse.json(
        { error: `Login criado, mas erro ao criar perfil: ${perfilError.message}` },
        { status: 500 }
      )
    }

    // 3. Se for ALUNO, já salva a ficha completa na tabela alunos
    if (role === 'ALUNO') {
      const { error: alunoError } = await supabaseAdmin.from('alunos').insert([
        {
          user_id: userId,
          nome,
          telefone: telefone || null,
          cpf: cpf || null,
          categoria: categoria || null,
          faixa,
          grau: Number(grau) || 0,
          numero_carteirinha: numero_carteirinha || null,
          vencimento_carteirinha: vencimento_carteirinha || null,
          vencimento_aptidao: vencimento_aptidao || null,
          contato_emergencia_nome: contato_emergencia_nome || null,
          contato_emergencia_telefone: contato_emergencia_telefone || null,
          situacao: 'ATIVO',
        },
      ])

      if (alunoError) {
        return NextResponse.json(
          { error: `Login criado, mas erro ao salvar ficha do aluno: ${alunoError.message}` },
          { status: 500 }
        )
      }
    }

    return NextResponse.json({ ok: true, userId })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro interno no servidor.' },
      { status: 500 }
    )
  }
}