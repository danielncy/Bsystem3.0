'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { CopyButton } from '@/components/looks/copy-button'
import { EmptyState } from '@/components/looks/empty-state'
import Link from 'next/link'

export default function DashboardPage() {
  const [stats, setStats] = useState({ newPosts: 0, activePersonas: 0, booksReady: 0, watchlistActive: 0 })
  const [recentContent, setRecentContent] = useState<any[]>([])
  const [pendingReviews, setPendingReviews] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadDashboard() {
      const [postsRes, personasRes, booksRes, watchlistRes, contentRes, reviewsRes] = await Promise.all([
        supabase.from('scraped_posts').select('id', { count: 'exact' }).eq('status', 'new'),
        supabase.from('personas').select('id', { count: 'exact' }).eq('is_active', true),
        supabase.from('books').select('id', { count: 'exact' }),
        supabase.from('watchlist_pages').select('id', { count: 'exact' }).eq('status', 'active'),
        supabase.from('generated_content').select('*, personas(name)').order('created_at', { ascending: false }).limit(5),
        supabase.from('book_reviews').select('*, books(title)').is('generated_post', null).limit(3),
      ])

      setStats({
        newPosts: postsRes.count || 0,
        activePersonas: personasRes.count || 0,
        booksReady: booksRes.count || 0,
        watchlistActive: watchlistRes.count || 0,
      })
      setRecentContent(contentRes.data || [])
      setPendingReviews(reviewsRes.data || [])
      setLoading(false)
    }
    loadDashboard()
  }, [])

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[50vh]">
        <div className="text-zinc-500 text-lg">加载中...</div>
      </div>
    )
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">今日内容</h1>
        <p className="text-zinc-400 text-[18px]">Content queue for today</p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        <div className="bg-zinc-900 rounded-xl p-4 border border-zinc-800">
          <div className="text-3xl font-bold">{stats.newPosts}</div>
          <div className="text-zinc-400 text-sm mt-1">新帖子</div>
          <div className="text-zinc-500 text-xs">New posts scraped</div>
        </div>
        <div className="bg-zinc-900 rounded-xl p-4 border border-zinc-800">
          <div className="text-3xl font-bold">{stats.watchlistActive}</div>
          <div className="text-zinc-400 text-sm mt-1">监控中</div>
          <div className="text-zinc-500 text-xs">Active watchlist</div>
        </div>
        <div className="bg-zinc-900 rounded-xl p-4 border border-zinc-800">
          <div className="text-3xl font-bold">{stats.activePersonas}</div>
          <div className="text-zinc-400 text-sm mt-1">活跃人设</div>
          <div className="text-zinc-500 text-xs">Active personas</div>
        </div>
        <div className="bg-zinc-900 rounded-xl p-4 border border-zinc-800">
          <div className="text-3xl font-bold">{stats.booksReady}</div>
          <div className="text-zinc-400 text-sm mt-1">书单</div>
          <div className="text-zinc-500 text-xs">Books in library</div>
        </div>
      </div>

      {/* Pending book review fallback indicator */}
      {pendingReviews.length > 0 && (
        <div className="bg-amber-900/20 border border-amber-800/50 rounded-xl p-4 mb-6">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-amber-400 text-lg">📖</span>
            <span className="text-amber-200 font-medium text-[18px]">书评待生成</span>
          </div>
          <p className="text-amber-300/70 text-sm">
            {pendingReviews.length} book review(s) queued — fallback triggered when no posts scraped
          </p>
          {pendingReviews.map((r: any) => (
            <div key={r.id} className="mt-2 text-amber-200/80 text-sm">
              → {r.books?.title}
            </div>
          ))}
        </div>
      )}

      {/* Recent generated content */}
      <div className="mb-6">
        <h2 className="text-lg font-semibold mb-3">最近创作</h2>
        {recentContent.length === 0 ? (
          <EmptyState
            icon="✨"
            title="还没有创作内容"
            description="去灵感页面找到好内容，开始创作吧！"
            action={
              <Link href="/inspiration" className="px-4 py-2 bg-white text-black rounded-lg font-medium hover:bg-zinc-200 transition-colors">
                浏览灵感
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {recentContent.map((content: any) => (
              <div key={content.id} className="bg-zinc-900 rounded-xl p-4 border border-zinc-800">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-zinc-400 text-sm">{content.personas?.name || 'Unknown'}</span>
                  <span className="text-zinc-500 text-xs">
                    {new Date(content.created_at).toLocaleDateString('zh-CN')}
                  </span>
                </div>
                <p className="text-[18px] text-zinc-200 line-clamp-3 mb-3">
                  {content.rewritten_caption}
                </p>
                {content.rewritten_caption && (
                  <CopyButton text={content.rewritten_caption} />
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-3">
        <Link href="/watchlist" className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 hover:bg-zinc-800/50 transition-colors">
          <span className="text-2xl mb-2 block">📡</span>
          <div className="font-medium text-[18px]">触发抓取</div>
          <div className="text-zinc-500 text-sm">Run SCOUT manually</div>
        </Link>
        <Link href="/books" className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 hover:bg-zinc-800/50 transition-colors">
          <span className="text-2xl mb-2 block">📚</span>
          <div className="font-medium text-[18px]">生成书评</div>
          <div className="text-zinc-500 text-sm">Generate book review</div>
        </Link>
        <Link href="/referral" className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 hover:bg-zinc-800/50 transition-colors">
          <span className="text-2xl mb-2 block">🎁</span>
          <div className="font-medium text-[18px]">推荐好友</div>
          <div className="text-zinc-500 text-sm">Refer a friend</div>
        </Link>
        <Link href="/loyalty" className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 hover:bg-zinc-800/50 transition-colors">
          <span className="text-2xl mb-2 block">🏆</span>
          <div className="font-medium text-[18px]">会员积分</div>
          <div className="text-zinc-500 text-sm">Loyalty & rewards</div>
        </Link>
      </div>
    </div>
  )
}
