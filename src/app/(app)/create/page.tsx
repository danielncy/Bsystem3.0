'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { CopyButton } from '@/components/looks/copy-button'
import { EmptyState } from '@/components/looks/empty-state'
import Link from 'next/link'

function CreatePageInner() {
  const searchParams = useSearchParams()
  const postId = searchParams.get('post_id')

  const [scrapedPost, setScrapedPost] = useState<any>(null)
  const [personas, setPersonas] = useState<any[]>([])
  const [selectedPersona, setSelectedPersona] = useState<string>('')
  const [rewrittenCaption, setRewrittenCaption] = useState('')
  const [generatedContentId, setGeneratedContentId] = useState<string | null>(null)
  const [imagePrompt, setImagePrompt] = useState('')
  const [generatedImages, setGeneratedImages] = useState<any[]>([])
  const [rewriting, setRewriting] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    // Clear state when post changes
    setRewrittenCaption('')
    setGeneratedContentId(null)
    setImagePrompt('')
    setGeneratedImages([])
    setError('')

    async function load() {
      const { data: personaData } = await supabase
        .from('personas')
        .select('*')
        .order('is_active', { ascending: false })

      setPersonas(personaData || [])
      const active = personaData?.find((p: any) => p.is_active)
      if (active) setSelectedPersona(active.id)

      if (postId) {
        const { data: post } = await supabase
          .from('scraped_posts')
          .select('*, watchlist_pages(page_name)')
          .eq('id', postId)
          .single()
        setScrapedPost(post)
      } else {
        setScrapedPost(null)
      }
      setLoading(false)
    }
    load()
  }, [postId])

  const handleRewrite = async () => {
    if (!scrapedPost || !selectedPersona) return
    setRewriting(true)
    setError('')
    try {
      const res = await fetch('/api/iris/rewrite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scraped_post_id: scrapedPost.id,
          persona_id: selectedPersona,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || '重写失败')
      } else if (data.success) {
        setRewrittenCaption(data.rewritten_caption)
        setGeneratedContentId(data.generated_content_id)
      }
    } catch (err) {
      console.error('Rewrite failed:', err)
      setError('重写失败，请重试')
    }
    setRewriting(false)
  }

  const handleGenerateImages = async () => {
    if (!rewrittenCaption) return
    setGenerating(true)
    setError('')
    try {
      const res = await fetch('/api/muse/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caption: rewrittenCaption,
          template_key: 'bold-text-dark',
          generated_content_id: generatedContentId,
          variants: 3,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || '图片生成失败')
      } else if (data.success) {
        setGeneratedImages(data.images || [])
        setImagePrompt(data.prompt_used || '')
      }
    } catch (err) {
      console.error('Image generation failed:', err)
      setError('图片生成失败，请重试')
    }
    setGenerating(false)
  }

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[50vh]">
        <div className="text-zinc-500 text-lg">加载中...</div>
      </div>
    )
  }

  if (!postId || !scrapedPost) {
    return (
      <div className="p-4 md:p-6 max-w-5xl mx-auto">
        <h1 className="text-2xl font-bold mb-4">创作工坊</h1>
        <EmptyState
          icon="✍️"
          title="选一个帖子开始创作"
          description="去灵感库挑选一个高质量的帖子，点击就可以开始重写和生成图片。"
          action={
            <Link href="/inspiration" className="px-4 py-2 bg-white text-black rounded-lg font-medium hover:bg-zinc-200 transition-colors">
              浏览灵感
            </Link>
          }
        />
      </div>
    )
  }

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">创作工坊</h1>

      {error && (
        <div className="bg-red-900/20 border border-red-800/50 rounded-lg p-3 mb-4 text-sm text-red-400">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left: Original scraped post */}
        <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
          <h2 className="text-sm font-medium text-zinc-400 mb-3 uppercase tracking-wider">原始内容 Original</h2>
          <div className="text-xs text-zinc-500 mb-2">
            Source: {scrapedPost.watchlist_pages?.page_name || 'Unknown'}
          </div>
          {scrapedPost.original_image_url && (
            <div className="rounded-lg overflow-hidden mb-3 bg-zinc-800">
              <img src={scrapedPost.original_image_url} alt="" className="w-full" />
            </div>
          )}
          <p className="text-[18px] text-zinc-200 whitespace-pre-wrap">
            {scrapedPost.original_text || '(Image only)'}
          </p>
          <div className="flex items-center gap-3 mt-3 text-sm text-zinc-500">
            <span>❤️ {scrapedPost.likes}</span>
            <span>💬 {scrapedPost.comments}</span>
            <span>🔄 {scrapedPost.shares}</span>
          </div>
        </div>

        {/* Centre: IRIS rewrite */}
        <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
          <h2 className="text-sm font-medium text-zinc-400 mb-3 uppercase tracking-wider">IRIS 重写 Rewrite</h2>

          {/* Persona toggle */}
          <div className="mb-4">
            <label className="text-xs text-zinc-500 block mb-1">人设 Persona</label>
            <select
              value={selectedPersona}
              onChange={(e) => setSelectedPersona(e.target.value)}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white"
            >
              {personas.map((p: any) => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.is_active ? '(Active)' : ''}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={handleRewrite}
            disabled={rewriting}
            className="w-full py-2.5 bg-white text-black rounded-lg font-medium hover:bg-zinc-200 transition-colors disabled:opacity-50 mb-4"
          >
            {rewriting ? '重写中...' : '开始重写'}
          </button>

          {rewrittenCaption ? (
            <div>
              <p className="text-[18px] text-zinc-200 whitespace-pre-wrap mb-3">
                {rewrittenCaption}
              </p>
              <CopyButton text={rewrittenCaption} />
            </div>
          ) : (
            <p className="text-zinc-500 text-sm text-center py-8">
              点击上方按钮，IRIS 会用你的声音重写这篇内容
            </p>
          )}
        </div>

        {/* Right: MUSE image generation */}
        <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
          <h2 className="text-sm font-medium text-zinc-400 mb-3 uppercase tracking-wider">MUSE 图片 Image</h2>

          <button
            onClick={handleGenerateImages}
            disabled={generating || !rewrittenCaption}
            className="w-full py-2.5 bg-white text-black rounded-lg font-medium hover:bg-zinc-200 transition-colors disabled:opacity-50 mb-4"
          >
            {generating ? '生成中...' : '生成图片 (3张)'}
          </button>

          {imagePrompt && (
            <div className="mb-4">
              <label className="text-xs text-zinc-500 block mb-1">Prompt used</label>
              <div className="bg-zinc-800 rounded-lg p-2 text-xs text-zinc-400 max-h-24 overflow-y-auto">
                {imagePrompt}
              </div>
              <CopyButton text={imagePrompt} label="复制 Prompt" className="mt-2" />
            </div>
          )}

          {generatedImages.length > 0 ? (
            <div className="space-y-3">
              {generatedImages.map((img: any, i: number) => (
                <div key={i} className="rounded-lg overflow-hidden bg-zinc-800">
                  {img.mime_type?.startsWith('image') ? (
                    <img src={img.data_url} alt={`Variant ${img.variant}`} className="w-full" />
                  ) : (
                    <div className="p-3 text-xs text-zinc-400">
                      Variant {img.variant} — text prompt generated
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-zinc-500 text-sm text-center py-8">
              先完成重写，再生成配图
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

export default function CreatePage() {
  return (
    <Suspense fallback={
      <div className="p-6 flex items-center justify-center min-h-[50vh]">
        <div className="text-zinc-500 text-lg">加载中...</div>
      </div>
    }>
      <CreatePageInner />
    </Suspense>
  )
}
