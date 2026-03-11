'use client'

import { useState } from 'react'

export default function SettingsPage() {
  const [saved] = useState(false)

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">设置</h1>
        <p className="text-zinc-400 text-[18px]">Settings & API Keys</p>
      </div>

      {saved && (
        <div className="bg-green-900/20 border border-green-800/50 rounded-lg p-3 mb-4 text-sm text-green-400">
          设置已保存
        </div>
      )}

      {/* API Keys */}
      <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4 mb-6">
        <h2 className="text-sm font-medium text-zinc-400 mb-4 uppercase tracking-wider">API Keys</h2>
        <div className="space-y-4">
          <div>
            <label className="text-sm text-zinc-300 block mb-1">Claude API Key</label>
            <div className="flex items-center gap-2">
              <input
                type="password"
                value="sk-ant-••••••••••••"
                readOnly
                className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-400"
              />
              <span className="text-xs px-2 py-1 rounded bg-green-900/50 text-green-400">Connected</span>
            </div>
            <p className="text-xs text-zinc-600 mt-1">Used by IRIS for content rewriting</p>
          </div>
          <div>
            <label className="text-sm text-zinc-300 block mb-1">Google AI API Key</label>
            <div className="flex items-center gap-2">
              <input
                type="password"
                value="AIza••••••••••••"
                readOnly
                className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-400"
              />
              <span className="text-xs px-2 py-1 rounded bg-green-900/50 text-green-400">Connected</span>
            </div>
            <p className="text-xs text-zinc-600 mt-1">Used by MUSE for image generation</p>
          </div>
          <div>
            <label className="text-sm text-zinc-300 block mb-1">Supabase</label>
            <div className="flex items-center gap-2">
              <input
                type="password"
                value="https://••••.supabase.co"
                readOnly
                className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-400"
              />
              <span className="text-xs px-2 py-1 rounded bg-green-900/50 text-green-400">Connected</span>
            </div>
            <p className="text-xs text-zinc-600 mt-1">Database and storage</p>
          </div>
        </div>
      </div>

      {/* Scraping settings */}
      <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4 mb-6">
        <h2 className="text-sm font-medium text-zinc-400 mb-4 uppercase tracking-wider">SCOUT 设置</h2>
        <div className="space-y-3">
          <div>
            <label className="text-sm text-zinc-300 block mb-1">每日抓取时间</label>
            <select className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white">
              <option>08:00 (默认)</option>
              <option>06:00</option>
              <option>10:00</option>
              <option>12:00</option>
            </select>
          </div>
          <div>
            <label className="text-sm text-zinc-300 block mb-1">每页最大抓取帖子数</label>
            <select className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white">
              <option>10 (默认)</option>
              <option>5</option>
              <option>15</option>
              <option>20</option>
            </select>
          </div>
        </div>
      </div>

      {/* About */}
      <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
        <h2 className="text-sm font-medium text-zinc-400 mb-3 uppercase tracking-wider">关于</h2>
        <div className="space-y-2 text-sm text-zinc-400">
          <div>Bsystem3.0 — Content Intelligence Engine</div>
          <div>Built for 美业人, 美业创业人, 美业老板</div>
          <div>Singapore & Malaysia</div>
          <div className="text-zinc-600 mt-4">
            SCOUT · IRIS · MUSE · LOOKS
          </div>
        </div>
      </div>
    </div>
  )
}
