'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'

const NAV_ITEMS = [
  { href: '/dashboard', label: '首页', icon: '⚡' },
  { href: '/inspiration', label: '灵感', icon: '🔍' },
  { href: '/create', label: '创作', icon: '✍️' },
  { href: '/watchlist', label: '监控', icon: '📡' },
  { href: '/personas', label: '人设', icon: '🎭' },
  { href: '/books', label: '书单', icon: '📚' },
  { href: '/loyalty', label: '积分', icon: '🏆' },
  { href: '/referral', label: '推荐', icon: '🎁' },
  { href: '/profile', label: '个人', icon: '👤' },
  { href: '/admin/crm', label: 'CRM', icon: '📊' },
  { href: '/settings', label: '设置', icon: '⚙️' },
]

export function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      {/* Desktop sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:flex md:w-56 md:flex-col border-r border-zinc-800">
        <div className="p-4 border-b border-zinc-800">
          <h1 className="text-lg font-bold">Bsystem3.0</h1>
          <p className="text-xs text-zinc-500">Content Intelligence Engine</p>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors',
                pathname === item.href
                  ? 'bg-zinc-800 text-white'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800/50'
              )}
            >
              <span className="text-base">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
      </aside>

      {/* Main content */}
      <main className="md:ml-56 min-h-screen pb-20 md:pb-0">
        {children}
      </main>

      {/* Mobile bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 md:hidden bg-zinc-900 border-t border-zinc-800 z-50">
        <div className="flex justify-around items-center h-16 px-1">
          {NAV_ITEMS.filter(i => ['/', '/dashboard', '/loyalty', '/create', '/referral'].includes(i.href)).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-lg min-w-[48px] transition-colors',
                pathname === item.href
                  ? 'text-white'
                  : 'text-zinc-500'
              )}
            >
              <span className="text-lg">{item.icon}</span>
              <span className="text-[10px]">{item.label}</span>
            </Link>
          ))}
          {/* More menu for books/settings on mobile */}
          <Link
            href="/books"
            className={cn(
              'flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-lg min-w-[48px] transition-colors',
              pathname === '/books' || pathname === '/settings'
                ? 'text-white'
                : 'text-zinc-500'
            )}
          >
            <span className="text-lg">•••</span>
            <span className="text-[10px]">更多</span>
          </Link>
        </div>
      </nav>
    </div>
  )
}
