import { Link } from 'react-router-dom'
import Button from '../components/ui/Button'
import Logo from '../components/ui/Logo'
import usePageTitle from '../hooks/usePageTitle'

export default function NotFound() {
  usePageTitle('Page not found')
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-white px-6 text-center">
      <Logo />
      <p className="mt-10 text-sm font-semibold uppercase tracking-wider text-blue-700">Error 404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">This page does not exist</h1>
      <p className="mt-3 max-w-md text-base leading-7 text-slate-600">
        The link may be old, or the address may have a typing mistake.
      </p>
      <Button as={Link} to="/" className="mt-8">
        Back to the home page
      </Button>
    </main>
  )
}
