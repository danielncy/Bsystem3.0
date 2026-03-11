'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { EmptyState } from '@/components/looks/empty-state'

export default function WatchlistPage() {
  const [pages, setPages] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [newUrl, setNewUrl] = useState('')
  const [newName, setNewName] = useState('')
  const [adding, setAdding] = useState(false)
  const [scraping, setScraping] = useState(false)
  const [scrapeUrl, setScrapeUrl] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    loadPages()
  }, [])

  async function loadPages() {
    const { data } = await supabase
      .from('watchlist_pages')
      .select('*')
      .order('created_at', { ascending: false })
    setPages(data || [])
    setLoading(false)
  }

  async function addPage() {
    if (!newUrl) return
    setAdding(true)
    const { error } = await supabase.from('watchlist_pages').insert({
      page_name: newName || extractName(newUrl),
      page_url: newUrl,
      source_type: 'daily',
      status: 'active',
    })
    if (!error) {
      setNewUrl('')
      setNewName('')
      await loadPages()
      setMessage('页面已添加到监控列表')
    }
    setAdding(false)
    setTimeout(() => setMessage(''), 3000)
  }

  async function removePage(id: string) {
    await supabase.from('watchlist_pages').delete().eq('id', id)
    await loadPages()
  }

  async function togglePage(id: string, currentStatus: string) {
    const newStatus = currentStatus === 'active' ? 'paused' : 'active'
    await supabase.from('watchlist_pages').update({ status: newStatus }).eq('id', id)
    await loadPages()
  }

  async function runScraper() {
    setScraping(true)
    setMessage('SCOUT 正在抓取...')
    try {
      const res = await fetch('/api/scout/run')
      const data = await res.json()
      if (!res.ok) {
        setMessage(data.error || '抓取失败')
      } else {
        setMessage(`抓取完成: ${data.total_posts} 篇帖子${data.fallback_triggered ? ' (已触发书评)' : ''}`)
        await loadPages()
      }
    } catch {
      setMessage('抓取失败，请重试')
    }
    setScraping(false)
    setTimeout(() => setMessage(''), 5000)
  }

  async function scrapeOnce() {
    if (!scrapeUrl) return
    setScraping(true)
    setMessage('正在抓取...')
    try {
      const res = await fetch('/api/scout/scrape-once', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: scrapeUrl }),
      })
      const data = await res.json()
      if (!res.ok) {
        setMessage(data.error || '抓取失败')
      } else {
        setMessage(`抓取完成: ${data.posts_scraped} 篇帖子`)
        setScrapeUrl('')
      }
    } catch {
      setMessage('抓取失败，请重试')
    }
    setScraping(false)
    setTimeout(() => setMessage(''), 5000)
  }

  function extractName(url: string): string {
    try {
      const path = new URL(url).pathname
      return path.split('/').filter(Boolean).pop() || 'Unknown'
    } catch { return 'Unknown' }
  }

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[50vh]">
        <div className="text-zinc-500 text-lg">加载中...</div>
      </div>
    )
  }

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">SCOUT 监控</h1>
          <p className="text-zinc-400 text-[18px]">Watchlist management</p>
        </div>
        <button
          onClick={runScraper}
          disabled={scraping}
          className="px-4 py-2 bg-white text-black rounded-lg font-medium hover:bg-zinc-200 transition-colors disabled:opacity-50 text-sm"
        >
          {scraping ? '抓取中...' : '手动抓取全部'}
        </button>
      </div>

      {message && (
        <div className="bg-zinc-800 border border-zinc-700 rounded-lg p-3 mb-4 text-sm text-zinc-300">
          {message}
        </div>
      )}

      {/* Add daily watchlist */}
      <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4 mb-6">
        <h2 className="text-sm font-medium text-zinc-400 mb-3 uppercase tracking-wider">添加每日监控</h2>
        <div className="flex flex-col gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="页面名称 (可选)"
            className="bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-500"
          />
          <div className="flex gap-2">
            <input
              type="url"
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="Facebook 页面 URL"
              className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-500"
            />
            <button
              onClick={addPage}
              disabled={adding || !newUrl}
              className="px-4 py-2 bg-white text-black rounded-lg font-medium hover:bg-zinc-200 transition-colors disabled:opacity-50 text-sm whitespace-nowrap"
            >
              {adding ? '添加中...' : '添加'}
            </button>
          </div>
        </div>
      </div>

      {/* One-time scrape */}
      <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4 mb-6">
        <h2 className="text-sm font-medium text-zinc-400 mb-3 uppercase tracking-wider">一次性抓取</h2>
        <div className="flex gap-2">
          <input
            type="url"
            value={scrapeUrl}
            onChange={(e) => setScrapeUrl(e.target.value)}
            placeholder="粘贴任意 URL"
            className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-500"
          />
          <button
            onClick={scrapeOnce}
            disabled={scraping || !scrapeUrl}
            className="px-4 py-2 bg-zinc-700 text-white rounded-lg font-medium hover:bg-zinc-600 transition-colors disabled:opacity-50 text-sm whitespace-nowrap"
          >
            抓取
          </button>
        </div>
      </div>

      {/* Watchlist */}
      <h2 className="text-lg font-semibold mb-3">监控列表</h2>
      {pages.length === 0 ? (
        <EmptyState
          icon="📡"
          title="还没有监控页面"
          description="添加你想追踪的 Facebook 页面，SCOUT 每天自动抓取灵感内容。"
        />
      ) : (
        <div className="space-y-3">
          {pages.map((page) => (
            <div key={page.id} className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium text-[18px] truncate">{page.page_name}</h3>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      page.status === 'active' ? 'bg-green-900/50 text-green-400' : 'bg-zinc-800 text-zinc-500'
                    }`}>
                      {page.status === 'active' ? '活跃' : '暂停'}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400">
                      {page.source_type === 'daily' ? '每日' : '一次'}
                    </span>
                  </div>
                  <div className="text-sm text-zinc-500 truncate mt-0.5">{page.page_url}</div>
                  {page.last_scraped_at && (
                    <div className="text-xs text-zinc-600 mt-1">
                      Last scraped: {new Date(page.last_scraped_at).toLocaleString('zh-CN')}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 ml-3">
                  <button
                    onClick={() => togglePage(page.id, page.status)}
                    className="text-xs px-3 py-1.5 rounded-md bg-zinc-800 text-zinc-400 hover:text-white transition-colors"
                  >
                    {page.status === 'active' ? '暂停' : '启用'}
                  </button>
                  <button
                    onClick={() => removePage(page.id)}
                    className="text-xs px-3 py-1.5 rounded-md bg-zinc-800 text-red-400 hover:text-red-300 transition-colors"
                  >
                    删除
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
