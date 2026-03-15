'use client'

import { useEffect, useRef, useState } from 'react'
import { STYLE_TEMPLATES, type StyleTemplateKey } from '@/lib/muse/templates'
import type { MuseMessage, MuseSessionMemory } from '@/types/muse-chat'

const TEMPLATE_KEYS = Object.keys(STYLE_TEMPLATES) as StyleTemplateKey[]
const MAX_ROUNDS = 5

interface MuseChatProps {
  caption: string
  generatedContentId: string | null
}

export function MuseChat({ caption, generatedContentId }: MuseChatProps) {
  const [messages, setMessages] = useState<MuseMessage[]>([])
  const [sessionMemory, setSessionMemory] = useState<MuseSessionMemory>({
    caption,
    hookText: '',
    currentTemplate: 'bold-text-dark',
    customParams: {},
    generationCount: 0,
    feedbackHistory: [],
    templateHistory: [],
  })
  const [inputText, setInputText] = useState('')
  const [generating, setGenerating] = useState(false)
  const [showTips, setShowTips] = useState(true)
  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const threadRef = useRef<HTMLDivElement>(null)

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight
    }
  }, [messages])

  // Reset when caption changes
  useEffect(() => {
    setMessages([])
    setSessionMemory(prev => ({
      ...prev,
      caption,
      hookText: '',
      generationCount: 0,
      feedbackHistory: [],
      templateHistory: [],
      customParams: {},
    }))
  }, [caption])

  const handleGenerate = async (userMessage: string = '') => {
    if (!caption || generating) return

    setGenerating(true)

    // Add user message to thread if provided
    if (userMessage) {
      setMessages(prev => [...prev, {
        type: 'user',
        text: userMessage,
        timestamp: Date.now(),
      }])
    }

    // Add loading message
    setMessages(prev => [...prev, {
      type: 'system',
      text: 'MUSE 正在创作...',
      timestamp: Date.now(),
    }])

    try {
      const res = await fetch('/api/muse/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caption,
          userMessage,
          sessionMemory,
          generated_content_id: generatedContentId,
        }),
      })

      const data = await res.json()

      // Remove loading message
      setMessages(prev => prev.filter(m => !(m.type === 'system' && m.text === 'MUSE 正在创作...')))

      if (!res.ok) {
        setMessages(prev => [...prev, {
          type: 'system',
          text: data.error || '生成失败，请重试',
          timestamp: Date.now(),
        }])
        setGenerating(false)
        return
      }

      // Add images to thread
      setMessages(prev => [...prev, {
        type: 'images',
        images: (data.images || []).map((img: any) => ({
          variant: img.variant,
          dataUrl: img.data_url,
          mimeType: img.mime_type,
        })),
        hookText: data.hookText,
        templateKey: data.templateKey,
        promptUsed: data.promptUsed,
        timestamp: Date.now(),
      }])

      // Add teacher tip
      if (data.teacherTip) {
        setMessages(prev => [...prev, {
          type: 'teacher',
          reasoning: data.teacherTip.reasoning,
          tip: data.teacherTip.tip,
          timestamp: Date.now(),
        }])
      }

      // Update session memory
      const newTemplate = data.templateKey as StyleTemplateKey
      setSessionMemory(prev => ({
        ...prev,
        hookText: data.hookText,
        currentTemplate: newTemplate,
        generationCount: prev.generationCount + 1,
        feedbackHistory: userMessage ? [...prev.feedbackHistory, userMessage] : prev.feedbackHistory,
        templateHistory: [...prev.templateHistory, newTemplate],
      }))
    } catch (err) {
      setMessages(prev => prev.filter(m => !(m.type === 'system' && m.text === 'MUSE 正在创作...')))
      setMessages(prev => [...prev, {
        type: 'system',
        text: '生成失败，请重试',
        timestamp: Date.now(),
      }])
    }

    setGenerating(false)
    setInputText('')
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputText.trim()) return
    handleGenerate(inputText.trim())
  }

  const handleTemplateClick = (key: StyleTemplateKey) => {
    setSessionMemory(prev => ({ ...prev, currentTemplate: key }))
    // If already generated, regenerate with new template
    if (sessionMemory.generationCount > 0) {
      handleGenerate(`换${STYLE_TEMPLATES[key].name}风格`)
    }
  }

  const handleReset = () => {
    setMessages([])
    setSessionMemory(prev => ({
      ...prev,
      hookText: '',
      generationCount: 0,
      feedbackHistory: [],
      templateHistory: [],
      customParams: {},
      currentTemplate: 'bold-text-dark',
    }))
  }

  const hasGenerated = sessionMemory.generationCount > 0
  const atMaxRounds = sessionMemory.generationCount >= MAX_ROUNDS

  return (
    <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4 flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-medium text-zinc-400 uppercase tracking-wider">MUSE 图片 Image</h2>
        {hasGenerated && (
          <button
            onClick={() => setShowTips(!showTips)}
            className="text-xs text-zinc-600 hover:text-zinc-400 transition-colors"
          >
            {showTips ? '隐藏提示' : '显示提示'}
          </button>
        )}
      </div>

      {/* Message Thread */}
      <div
        ref={threadRef}
        className="flex-1 overflow-y-auto space-y-3 mb-3 min-h-[120px] max-h-[50vh]"
      >
        {!caption ? (
          <p className="text-zinc-500 text-sm text-center py-8">
            先完成重写，再生成配图
          </p>
        ) : messages.length === 0 ? (
          <p className="text-zinc-500 text-sm text-center py-8">
            {hasGenerated ? '' : '选择风格，点击下方按钮开始生成'}
          </p>
        ) : (
          messages.map((msg, i) => {
            if (msg.type === 'system') {
              return (
                <div key={i} className="text-center">
                  <span className={`text-xs ${msg.text === 'MUSE 正在创作...' ? 'text-zinc-400 animate-pulse' : 'text-zinc-500'}`}>
                    {msg.text}
                  </span>
                </div>
              )
            }

            if (msg.type === 'user') {
              return (
                <div key={i} className="flex justify-end">
                  <div className="bg-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-200 max-w-[85%]">
                    {msg.text}
                  </div>
                </div>
              )
            }

            if (msg.type === 'images') {
              return (
                <div key={i} className="space-y-2">
                  <div className="text-xs text-zinc-500">
                    {STYLE_TEMPLATES[msg.templateKey]?.name || msg.templateKey} · 「{msg.hookText}」
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {msg.images.map((img, j) => (
                      <button
                        key={j}
                        onClick={() => setSelectedImage(img.dataUrl)}
                        className="flex-shrink-0 w-[120px] h-[120px] rounded-lg overflow-hidden bg-zinc-800 hover:ring-2 hover:ring-white/30 transition-all"
                      >
                        {img.mimeType?.startsWith('image') ? (
                          <img src={img.dataUrl} alt={`Variant ${img.variant}`} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs text-zinc-500">
                            文字
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )
            }

            if (msg.type === 'teacher' && showTips) {
              return (
                <div key={i} className="border-l-2 border-amber-600/40 bg-zinc-800/50 pl-3 py-2 rounded-r-lg">
                  <div className="text-xs text-amber-500/70 font-medium mb-1">MUSE</div>
                  <p className="text-sm text-zinc-400">{msg.reasoning}</p>
                  <p className="text-sm text-zinc-500 mt-1">{msg.tip}</p>
                </div>
              )
            }

            return null
          })
        )}
      </div>

      {/* Image Preview Modal */}
      {selectedImage && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setSelectedImage(null)}
        >
          <img
            src={selectedImage}
            alt="Preview"
            className="max-w-full max-h-[85vh] rounded-xl"
            onClick={e => e.stopPropagation()}
          />
        </div>
      )}

      {/* Template Pills */}
      {caption && (
        <div className="flex gap-1.5 overflow-x-auto pb-2 mb-2">
          {TEMPLATE_KEYS.map(key => (
            <button
              key={key}
              onClick={() => handleTemplateClick(key)}
              disabled={generating}
              className={`flex-shrink-0 px-2.5 py-1 rounded-full text-xs transition-colors disabled:opacity-50 ${
                sessionMemory.currentTemplate === key
                  ? 'bg-white text-black font-medium'
                  : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
              }`}
            >
              {STYLE_TEMPLATES[key].name}
            </button>
          ))}
        </div>
      )}

      {/* Input Area */}
      {caption && (
        <>
          {!hasGenerated ? (
            <button
              onClick={() => handleGenerate()}
              disabled={generating || !caption}
              className="w-full py-2.5 bg-white text-black rounded-lg font-medium hover:bg-zinc-200 transition-colors disabled:opacity-50"
            >
              {generating ? '生成中...' : '生成图片 (3张)'}
            </button>
          ) : atMaxRounds ? (
            <button
              onClick={handleReset}
              className="w-full py-2.5 bg-zinc-800 text-zinc-300 rounded-lg font-medium hover:bg-zinc-700 transition-colors"
            >
              重新开始
            </button>
          ) : (
            <form onSubmit={handleSubmit} className="flex gap-2">
              <input
                type="text"
                value={inputText}
                onChange={e => setInputText(e.target.value)}
                disabled={generating}
                placeholder="描述你想要的调整..."
                className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-500 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={generating || !inputText.trim()}
                className="px-4 py-2 bg-white text-black rounded-lg font-medium hover:bg-zinc-200 transition-colors disabled:opacity-50 text-sm"
              >
                {generating ? '...' : '发送'}
              </button>
            </form>
          )}
        </>
      )}
    </div>
  )
}
