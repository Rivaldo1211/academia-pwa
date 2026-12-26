import Link from 'next/link'

export const APP_VERSION = 'v1.0.0'

export function Footer() {
  return (
    <footer className="relative z-10 w-full py-5 px-4 text-center space-y-1 text-[11px] text-zinc-400 border-t border-zinc-800/60 bg-[#0a0a0c]/70 backdrop-blur-sm">
      <div className="flex items-center justify-center gap-3">
        <Link href="/privacidade" className="hover:text-white transition">
          Privacidade (LGPD)
        </Link>
        <span>•</span>
        <span className="font-mono text-zinc-300">{APP_VERSION}</span>
      </div>
      <p>
        Desenvolvido por <span className="text-zinc-200 font-semibold">Rivaldo Sousa</span>
      </p>
    </footer>
  )
}