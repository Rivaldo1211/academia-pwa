import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { Footer } from '@/components/Footer'
import './globals.css'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: 'Academia BJJ',
  description: 'Gestão de alunos, graduações e mensalidades Pix.',
  manifest: '/manifest.webmanifest',
  authors: [{ name: 'Rivaldo Sousa' }],
}

export const viewport: Viewport = {
  themeColor: '#0a0a0c',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="pt-BR">
      <body
        className={`${geistSans.variable} ${geistMono.variable} min-h-screen flex flex-col bg-[#0a0a0c] text-white antialiased relative`}
      >
        {/* Fundo BJJ sutil fixo em todas as telas */}
        <div
          className="fixed inset-0 -z-20 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: "url('/bjj-bg.jpg')" }}
        />
        <div className="fixed inset-0 -z-10 bg-[#0a0a0c]/88 backdrop-blur-[2px]" />

        {/* Conteúdo da página */}
        <div className="flex-1 flex flex-col">{children}</div>

        {/* Assinatura, versão e LGPD em todas as telas */}
        <Footer />
      </body>
    </html>
  )
}