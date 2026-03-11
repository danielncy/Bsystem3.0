'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { EmptyState } from '@/components/looks/empty-state'

export default function PersonasPage() {
  const [personas, setPersonas] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [newName, setNewName] = useState('')
  const [samplePosts, setSamplePosts] = useState('')
  const [creating, setCreating] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    loadPersonas()
  }, [])

  async function loadPersonas() {
    const { data } = await supabase
      .from('personas')
      .select('*')
      .order('is_active', { ascending: false })
    setPersonas(data || [])
    setLoading(false)
  }

  async function toggleActive(id: string) {
    // Deactivate all first
    await supabase.from('personas').update({ is_active: false }).neq('id', '')
    // Activate selected
    await supabase.from('personas').update({ is_active: true }).eq('id', id)
    await loadPersonas()
  }

  async function createPersona() {
    if (!newName || !samplePosts) return
    setCreating(true)
    setMessage('IRIS 正在分析写作风格...')

    const posts = samplePosts.split('\n---\n').filter((p) => p.trim().length > 0)
    if (posts.length < 3) {
      setMessage('请至少提供 3 篇样本帖子，用 --- 分隔')
      setCreating(false)
      return
    }

    try {
      const res = await fetch('/api/iris/extract-persona', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName, sample_posts: posts }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        setMessage(data.error || '创建失败')
      } else {
        setMessage(`人设 "${newName}" 创建成功！`)
        setNewName('')
        setSamplePosts('')
        setShowCreate(false)
        await loadPersonas()
      }
    } catch {
      setMessage('创建失败，请重试')
    }
    setCreating(false)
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
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">人设管理</h1>
          <p className="text-zinc-400 text-[18px]">IRIS Persona Manager</p>
        </div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="px-4 py-2 bg-white text-black rounded-lg font-medium hover:bg-zinc-200 transition-colors text-sm"
        >
          {showCreate ? '取消' : '新建人设'}
        </button>
      </div>

      {message && (
        <div className="bg-zinc-800 border border-zinc-700 rounded-lg p-3 mb-4 text-sm text-zinc-300">
          {message}
        </div>
      )}

      {/* Create persona form */}
      {showCreate && (
        <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4 mb-6">
          <h2 className="text-sm font-medium text-zinc-400 mb-3 uppercase tracking-wider">新建人设</h2>
          <div className="space-y-3">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="人设名称 (e.g. Nico, EX Colour Brand)"
              className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-500"
            />
            <div>
              <label className="text-xs text-zinc-500 block mb-1">
                粘贴 3-5 篇样本帖子，每篇之间用 --- 分隔
              </label>
              <textarea
                value={samplePosts}
                onChange={(e) => setSamplePosts(e.target.value)}
                placeholder={'第一篇帖子内容...\n---\n第二篇帖子内容...\n---\n第三篇帖子内容...'}
                rows={10}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-500 resize-none"
              />
            </div>
            <button
              onClick={createPersona}
              disabled={creating || !newName || !samplePosts}
              className="w-full py-2.5 bg-white text-black rounded-lg font-medium hover:bg-zinc-200 transition-colors disabled:opacity-50"
            >
              {creating ? 'IRIS 分析中...' : '提取声音指纹'}
            </button>
          </div>
        </div>
      )}

      {/* Personas list */}
      {personas.length === 0 ? (
        <EmptyState
          icon="🎭"
          title="还没有人设"
          description="创建你的第一个写作人设，让 IRIS 用你的声音写内容。"
        />
      ) : (
        <div className="space-y-3">
          {personas.map((persona) => (
            <div key={persona.id} className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-[18px]">{persona.name}</h3>
                  {persona.is_active && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-green-900/50 text-green-400">
                      Active
                    </span>
                  )}
                </div>
                <button
                  onClick={() => toggleActive(persona.id)}
                  className={`text-xs px-3 py-1.5 rounded-md transition-colors ${
                    persona.is_active
                      ? 'bg-green-900/30 text-green-400'
                      : 'bg-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  {persona.is_active ? '当前使用' : '切换'}
                </button>
              </div>
              <p className="text-zinc-400 text-sm mb-3">{persona.description}</p>

              {/* Voice fingerprint preview */}
              {persona.voice_fingerprint && (
                <div className="bg-zinc-800/50 rounded-lg p-3 space-y-1.5">
                  {persona.voice_fingerprint.language_ratio && (
                    <div className="text-xs">
                      <span className="text-zinc-500">语言:</span>{' '}
                      <span className="text-zinc-300">{persona.voice_fingerprint.language_ratio}</span>
                    </div>
                  )}
                  {persona.voice_fingerprint.tone && (
                    <div className="text-xs">
                      <span className="text-zinc-500">语气:</span>{' '}
                      <span className="text-zinc-300">{persona.voice_fingerprint.tone}</span>
                    </div>
                  )}
                  {persona.voice_fingerprint.structure && (
                    <div className="text-xs">
                      <span className="text-zinc-500">结构:</span>{' '}
                      <span className="text-zinc-300">{persona.voice_fingerprint.structure}</span>
                    </div>
                  )}
                  {persona.voice_fingerprint.audience && (
                    <div className="text-xs">
                      <span className="text-zinc-500">受众:</span>{' '}
                      <span className="text-zinc-300">{persona.voice_fingerprint.audience}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
