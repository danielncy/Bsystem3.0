'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { EmptyState } from '@/components/looks/empty-state'
import Link from 'next/link'

interface ScrapedPost {
  id: string
  original_text: string | null
  original_image_url: string | null
  engagement_score: number
  likes: number
  comments: number
  shares: number
  source_type: string
  status: string
  scraped_at: string
  watchlist_pages?: { page_name: string } | null
}

export default function InspirationPage() {
  const [posts, setPosts] = useState<ScrapedPost[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'new' | 'used'>('all')
  const [sortBy, setSortBy] = useState<'date' | 'score'>('date')

  // Manual paste form
  const [showPaste, setShowPaste] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [pasteImage, setPasteImage] = useState('')
  const [pasteSource, setPasteSource] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  async function loadPosts() {
    let query = supabase
      .from('scraped_posts')
      .select('*, watchlist_pages(page_name)')

    if (filter === 'new') query = query.eq('status', 'new')
    if (filter === 'used') query = query.eq('status', 'used')

    if (sortBy === 'date') {
      query = query.order('scraped_at', { ascending: false })
    } else {
      query = query.order('engagement_score', { ascending: false })
    }

    const { data } = await query.limit(50)
    setPosts(data || [])
    setLoading(false)
  }

  useEffect(() => {
    loadPosts()
  }, [filter, sortBy])

  async function handlePaste() {
    if (!pasteText && !pasteImage) return
    setSaving(true)
    setMessage('')
    try {
      const res = await fetch('/api/scout/manual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: pasteText,
          image_url: pasteImage || undefined,
          source_name: pasteSource || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setMessage(data.error || '保存失败')
      } else {
        setMessage('内容已添加！')
        setPasteText('')
        setPasteImage('')
        setPasteSource('')
        setShowPaste(false)
        await loadPosts()
      }
    } catch {
      setMessage('保存失败，请重试')
    }
    setSaving(false)
    setTimeout(() => setMessage(''), 4000)
  }

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[50vh]">
        <div className="text-zinc-500 text-lg">加载中...</div>
      </div>
    )
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">灵感库</h1>
          <p className="text-zinc-400 text-[18px]">Scraped content browser</p>
        </div>
        <button
          onClick={() => setShowPaste(!showPaste)}
          className="px-4 py-2 bg-white text-black rounded-lg font-medium hover:bg-zinc-200 transition-colors text-sm"
        >
          {showPaste ? '取消' : '粘贴内容'}
        </button>
      </div>

      {message && (
        <div className="bg-zinc-800 border border-zinc-700 rounded-lg p-3 mb-4 text-sm text-zinc-300">
          {message}
        </div>
      )}

      {/* Manual paste form */}
      {showPaste && (
        <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4 mb-6">
          <h2 className="text-sm font-medium text-zinc-400 mb-3 uppercase tracking-wider">粘贴 Facebook 帖子</h2>
          <div className="space-y-3">
            <input
              type="text"
              value={pasteSource}
              onChange={(e) => setPasteSource(e.target.value)}
              placeholder="来源名称 (e.g. Gary Vee)"
              className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-500"
            />
            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="粘贴帖子内容..."
              rows={6}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-500 resize-none"
            />
            <input
              type="url"
              value={pasteImage}
              onChange={(e) => setPasteImage(e.target.value)}
              placeholder="图片 URL (可选)"
              className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-500"
            />
            <button
              onClick={handlePaste}
              disabled={saving || (!pasteText && !pasteImage)}
              className="w-full py-2.5 bg-white text-black rounded-lg font-medium hover:bg-zinc-200 transition-colors disabled:opacity-50"
            >
              {saving ? '保存中...' : '添加到灵感库'}
            </button>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-6">
        <div className="flex bg-zinc-900 rounded-lg p-1 border border-zinc-800">
          {(['all', 'new', 'used'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-md text-sm transition-colors ${
                filter === f ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {f === 'all' ? '全部' : f === 'new' ? '未用' : '已用'}
            </button>
          ))}
        </div>
        <div className="flex bg-zinc-900 rounded-lg p-1 border border-zinc-800">
          {(['date', 'score'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSortBy(s)}
              className={`px-3 py-1.5 rounded-md text-sm transition-colors ${
                sortBy === s ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {s === 'date' ? '最新' : '最热'}
            </button>
          ))}
        </div>
      </div>

      {/* Posts grid */}
      {posts.length === 0 ? (
        <EmptyState
          icon="🔍"
          title="还没有抓取到内容"
          description="点击右上角「粘贴内容」手动添加，或让 Claude 帮你从 Chrome 提取。"
          action={
            <button
              onClick={() => setShowPaste(true)}
              className="px-4 py-2 bg-white text-black rounded-lg font-medium hover:bg-zinc-200 transition-colors"
            >
              粘贴内容
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {posts.map((post) => (
            <Link
              key={post.id}
              href={`/create?post_id=${post.id}`}
              className="bg-zinc-900 rounded-xl border border-zinc-800 overflow-hidden hover:border-zinc-600 transition-colors"
            >
              {post.original_image_url && (
                <div className="h-40 bg-zinc-800 overflow-hidden">
                  <img
                    src={post.original_image_url}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-zinc-400 text-sm">
                    {post.watchlist_pages?.page_name || 'Manual'}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${
                    post.status === 'new'
                      ? 'bg-green-900/50 text-green-400'
                      : post.status === 'used'
                        ? 'bg-zinc-800 text-zinc-500'
                        : 'bg-zinc-800 text-zinc-400'
                  }`}>
                    {post.status === 'new' ? '新' : post.status === 'used' ? '已用' : post.status}
                  </span>
                </div>
                <p className="text-[18px] text-zinc-200 line-clamp-3 mb-3">
                  {post.original_text || '(No text — image only)'}
                </p>
                <div className="flex items-center gap-4 text-sm text-zinc-500">
                  <span>❤️ {post.likes}</span>
                  <span>💬 {post.comments}</span>
                  <span>🔄 {post.shares}</span>
                  <span className="ml-auto font-medium text-zinc-400">
                    Score: {post.engagement_score}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
