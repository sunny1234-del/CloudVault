import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Eye,
  Folder,
  HardDrive,
  Lock,
  Search,
  Share2,
  ShieldCheck,
  Upload,
  Users,
} from 'lucide-react'
import Button from '../components/ui/Button'
import Logo from '../components/ui/Logo'
import useAuth from '../hooks/useAuth'
import usePageTitle from '../hooks/usePageTitle'

const FEATURES = [
  {
    icon: Upload,
    title: 'Upload and download files',
    text: 'Add one file or many at once, with live progress. Download any file whenever you need it.',
  },
  {
    icon: Folder,
    title: 'Folders inside folders',
    text: 'Build the structure you want, move files between folders and follow the breadcrumb trail back.',
  },
  {
    icon: Eye,
    title: 'Preview without downloading',
    text: 'Open images, PDFs, text, audio and video directly in the browser.',
  },
  {
    icon: Share2,
    title: 'Share with specific people',
    text: 'Give a registered user Viewer or Editor access to a file, and remove it whenever you like.',
  },
  {
    icon: Search,
    title: 'Search, sort and filter',
    text: 'Find a file by name across every folder, sort by name, size or date, and filter by type.',
  },
  {
    icon: HardDrive,
    title: 'Storage usage at a glance',
    text: 'See how much space you use, what is left, and which file types take the most room.',
  },
]

const SECURITY = [
  {
    title: 'Passwords hashed with Argon2id',
    text: 'CloudVault never stores or logs your password in readable form.',
  },
  {
    title: 'Permission checked on every request',
    text: 'The server confirms you own a file, or that it was shared with you, before it responds.',
  },
  {
    title: 'Short-lived sessions',
    text: 'Access tokens expire after 15 minutes and refresh tokens are replaced each time they are used.',
  },
  {
    title: 'Upload rules you can trust',
    text: 'File size limits, blocked file types and per-user storage quotas are enforced on the server.',
  },
]

const STEPS = [
  { title: 'Create your account', text: 'Register with your name, email and a password.' },
  { title: 'Upload and organise', text: 'Drag files in, then sort them into folders.' },
  { title: 'Share when you need to', text: 'Enter a registered user’s email and choose Viewer or Editor.' },
]

// A simplified picture of the real product screen, built from the same
// design tokens. It is decorative, so it is hidden from screen readers.
function ProductPreview() {
  const rows = [
    { name: 'Project plan.pdf', meta: '2.4 MB', tone: 'bg-blue-50 text-blue-700' },
    { name: 'Team photo.png', meta: '5.1 MB', tone: 'bg-sky-50 text-sky-700' },
    { name: 'Budget 2026.xlsx', meta: '840 KB', tone: 'bg-blue-50 text-blue-700' },
  ]
  return (
    <div className="rounded-2xl bg-white p-5 shadow-raised" aria-hidden="true">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm font-semibold text-navy-900">My Files</p>
        <span className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white">
          Upload
        </span>
      </div>
      <div className="mb-4 rounded-xl bg-navy-50 p-4">
        <div className="mb-2 flex justify-between text-xs text-slate-700">
          <span>Storage</span>
          <span>1.8 GB of 5 GB</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-white">
          <div className="h-full w-[36%] rounded-full bg-blue-700" />
        </div>
      </div>
      <ul className="divide-y divide-slate-100">
        <li className="flex items-center gap-3 py-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-navy-50 text-navy-700">
            <Folder className="h-4 w-4" />
          </span>
          <span className="flex-1 text-sm font-medium text-slate-900">Client documents</span>
          <span className="text-xs text-slate-600">Folder</span>
        </li>
        {rows.map((row) => (
          <li key={row.name} className="flex items-center gap-3 py-2.5">
            <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${row.tone}`}>
              <HardDrive className="h-4 w-4" />
            </span>
            <span className="flex-1 truncate text-sm font-medium text-slate-900">{row.name}</span>
            <span className="text-xs text-slate-600">{row.meta}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function Landing() {
  usePageTitle('')
  const { isAuthenticated } = useAuth()
  const primaryTo = isAuthenticated ? '/dashboard' : '/register'
  const primaryLabel = isAuthenticated ? 'Open your dashboard' : 'Create a free account'

  return (
    <div className="bg-white">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-blue-700 focus:shadow-raised"
      >
        Skip to content
      </a>

      <header className="bg-navy-900">
        <div className="mx-auto flex h-16 max-w-content items-center justify-between px-5 sm:px-8">
          <Link to="/" aria-label="CloudVault home" className="rounded-lg">
            <Logo tone="light" />
          </Link>
          <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
            <a
              href="#features"
              className="hidden rounded-lg px-3 py-2 text-sm font-medium text-slate-200 hover:bg-white/10 hover:text-white md:block"
            >
              Features
            </a>
            <a
              href="#security"
              className="hidden rounded-lg px-3 py-2 text-sm font-medium text-slate-200 hover:bg-white/10 hover:text-white md:block"
            >
              Security
            </a>
            {isAuthenticated ? (
              <Button as={Link} to="/dashboard" variant="light" size="sm">
                Dashboard
              </Button>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-white hover:bg-white/10"
                >
                  Log in
                </Link>
                <Button as={Link} to="/register" variant="light" size="sm">
                  Sign up
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="main-content">
        {/* Hero: what it is, who it is for, what to do next */}
        <section className="bg-navy-900">
          <div className="mx-auto grid max-w-content items-center gap-12 px-5 pb-20 pt-14 sm:px-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:pb-28 lg:pt-20">
            <div>
              <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-[56px]">
                Secure cloud storage for all your files
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-slate-200">
                CloudVault keeps your documents, photos and videos in one place. Organise them in
                folders, preview them in the browser and share them with exactly the people you
                choose.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button as={Link} to={primaryTo} variant="light" size="lg">
                  {primaryLabel}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
                {!isAuthenticated && (
                  <Link
                    to="/login"
                    className="inline-flex h-12 items-center justify-center rounded-lg border border-white/30 px-6 text-base font-semibold text-white transition-colors duration-150 hover:bg-white/10"
                  >
                    Log in
                  </Link>
                )}
              </div>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-200">
                <li className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-sky-400" aria-hidden="true" /> Private by default
                </li>
                <li className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-sky-400" aria-hidden="true" /> Share per person
                </li>
                <li className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-sky-400" aria-hidden="true" /> Server-side
                  permission checks
                </li>
              </ul>
            </div>
            <ProductPreview />
          </div>
        </section>

        <section id="features" className="mx-auto max-w-content px-5 py-20 sm:px-8 lg:py-24" aria-labelledby="features-heading">
          <div className="max-w-2xl">
            <h2 id="features-heading" className="text-3xl font-bold tracking-tight sm:text-4xl">
              File management features
            </h2>
            <p className="mt-4 text-lg leading-8 text-slate-600">
              Everything you need to store, find and share files, without extra clutter.
            </p>
          </div>
          <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <li key={feature.title} className="card p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-50 text-navy-700">
                  <feature.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-lg font-semibold">{feature.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{feature.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="security" className="bg-navy-50" aria-labelledby="security-heading">
          <div className="mx-auto grid max-w-content gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:py-24">
            <div>
              <h2 id="security-heading" className="text-3xl font-bold tracking-tight sm:text-4xl">
                How CloudVault protects your files
              </h2>
              <p className="mt-4 text-lg leading-8 text-slate-600">
                Security is built into the server, not added on the screen. The browser never
                decides who may open a file.
              </p>
            </div>
            <ul className="grid gap-5 sm:grid-cols-2">
              {SECURITY.map((item) => (
                <li key={item.title} className="card p-6">
                  <ShieldCheck className="h-5 w-5 text-blue-700" aria-hidden="true" />
                  <h3 className="mt-4 text-base font-semibold">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{item.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-content px-5 py-20 sm:px-8 lg:py-24" aria-labelledby="steps-heading">
          <h2 id="steps-heading" className="text-3xl font-bold tracking-tight sm:text-4xl">
            Start storing files in three steps
          </h2>
          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="card p-6">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-navy-900 text-sm font-bold text-white">
                  {index + 1}
                </span>
                <h3 className="mt-5 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="bg-navy-900" aria-labelledby="cta-heading">
          <div className="mx-auto flex max-w-content flex-col items-start gap-6 px-5 py-16 sm:px-8 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 id="cta-heading" className="text-3xl font-bold tracking-tight text-white">
                Ready to organise your files?
              </h2>
              <p className="mt-2 text-base leading-7 text-slate-200">
                Create an account and upload your first file in a minute.
              </p>
            </div>
            <Button as={Link} to={primaryTo} variant="light" size="lg">
              {primaryLabel}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-content flex-col gap-4 px-5 py-8 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <Logo />
          <p>Built with React, FastAPI, PostgreSQL and AWS.</p>
          <nav aria-label="Footer" className="flex gap-5">
            <Link to="/login" className="hover:text-navy-900 hover:underline">
              Log in
            </Link>
            <Link to="/register" className="hover:text-navy-900 hover:underline">
              Sign up
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
