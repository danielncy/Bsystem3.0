'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { CopyButton } from '@/components/looks/copy-button'

export default function BooksPage() {
  const [books, setBooks] = useState<any[]>([])
  const [reviews, setReviews] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState<string | null>(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    const [booksRes, reviewsRes] = await Promise.all([
      supabase.from('books').select('*').order('title'),
      supabase.from('book_reviews').select('*, books(title), personas(name)').order('created_at', { ascending: false }),
    ])
    setBooks(booksRes.data || [])
    setReviews(reviewsRes.data || [])
    setLoading(false)
  }

  async function generateReview(bookId: string) {
    setGenerating(bookId)
    setMessage('IRIS 正在生成书评...')
    try {
      const res = await fetch('/api/iris/book-review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ book_id: bookId }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        setMessage(data.error || '生成失败')
      } else {
        setMessage('书评生成成功！')
        await loadData()
      }
    } catch {
      setMessage('生成失败，请重试')
    }
    setGenerating(null)
    setTimeout(() => setMessage(''), 5000)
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
      <div className="mb-6">
        <h1 className="text-2xl font-bold">书单</h1>
        <p className="text-zinc-400 text-[18px]">Book review library — {books.length} books</p>
      </div>

      {message && (
        <div className="bg-zinc-800 border border-zinc-700 rounded-lg p-3 mb-4 text-sm text-zinc-300">
          {message}
        </div>
      )}

      {/* Past reviews */}
      {reviews.filter((r: any) => r.generated_post).length > 0 && (
        <div className="mb-8">
          <h2 className="text-lg font-semibold mb-3">已生成的书评</h2>
          <div className="space-y-3">
            {reviews.filter((r: any) => r.generated_post).map((review: any) => (
              <div key={review.id} className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-zinc-400 text-sm">{review.books?.title}</span>
                  <span className="text-zinc-500 text-xs">{review.personas?.name}</span>
                </div>
                <p className="text-[18px] text-zinc-200 whitespace-pre-wrap mb-3">
                  {review.generated_post}
                </p>
                <CopyButton text={review.generated_post} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Books library */}
      <h2 className="text-lg font-semibold mb-3">全部书单</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {books.map((book) => (
          <div key={book.id} className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
            <h3 className="font-semibold text-[18px] mb-1">{book.title}</h3>
            <p className="text-zinc-500 text-sm mb-2">{book.author}</p>
            <p className="text-zinc-400 text-sm mb-3 line-clamp-2">{book.summary}</p>
            <button
              onClick={() => generateReview(book.id)}
              disabled={generating === book.id}
              className="w-full py-2 bg-zinc-800 text-zinc-300 rounded-lg text-sm font-medium hover:bg-zinc-700 hover:text-white transition-colors disabled:opacity-50"
            >
              {generating === book.id ? '生成中...' : '生成书评帖子'}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
