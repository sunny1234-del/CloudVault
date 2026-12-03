import { Link, Outlet } from 'react-router-dom'
import { Lock, Share2, ShieldCheck } from 'lucide-react'
import Logo from '../components/ui/Logo'

const POINTS = [
  { icon: Lock, text: 'Passwords are hashed with Argon2id and never stored in plain text.' },
  { icon: ShieldCheck, text: 'Every file request is checked on the server against its owner.' },
  { icon: Share2, text: 'Share a file with a specific person and remove access at any time.' },
]

// Two-column layout for login, register and password pages.
export default function AuthLayout() {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden flex-col justify-between bg-navy-900 p-12 text-white lg:flex">
        <Link to="/" aria-label="CloudVault home" className="self-start rounded-lg">
          <Logo tone="light" />
        </Link>
        <div>
          <p className="max-w-md text-3xl font-bold leading-tight text-white">
            Your files, organised and under your control.
          </p>
          <ul className="mt-8 space-y-5">
            {POINTS.map((point) => (
              <li key={point.text} className="flex max-w-md items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-sky-400">
                  <point.icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="text-sm leading-6 text-slate-200">{point.text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-slate-300">CloudVault cloud storage</p>
      </aside>

      <main className="flex flex-col items-center justify-center bg-white px-5 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <Link to="/" aria-label="CloudVault home" className="mb-8 inline-block rounded-lg lg:hidden">
            <Logo />
          </Link>
          <Outlet />
        </div>
      </main>
    </div>
  )
}
