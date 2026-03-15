'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import type { Customer } from '@/types/referral'

export default function ProfilePage() {
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [loading, setLoading] = useState(true)
  const [dob, setDob] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    loadProfile()
  }, [])

  async function loadProfile() {
    try {
      const { data } = await supabase.from('customers').select('*').limit(1).single()
      if (data) {
        setCustomer(data)
        if (data.date_of_birth) setDob(data.date_of_birth)
      }
    } catch (e) {
      console.error('Failed to load profile:', e)
    } finally {
      setLoading(false)
    }
  }

  async function handleSaveDob() {
    if (!customer || !dob) return
    setSaving(true)
    try {
      const { error } = await supabase
        .from('customers')
        .update({ date_of_birth: dob })
        .eq('id', customer.id)
      if (error) throw error
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (e: any) {
      alert(e.message || '保存失败')
    } finally {
      setSaving(false)
    }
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
        <h1 className="text-2xl font-bold">个人资料</h1>
        <p className="text-zinc-400 text-[18px]">Profile</p>
      </div>

      {saved && (
        <div className="bg-green-900/20 border border-green-800/50 rounded-lg p-3 mb-4 text-sm text-green-400">
          已保存
        </div>
      )}

      {/* Basic info */}
      <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4 mb-6">
        <h2 className="text-sm font-medium text-zinc-400 mb-4 uppercase tracking-wider">基本信息</h2>
        <div className="space-y-4">
          <div>
            <label className="text-sm text-zinc-300 block mb-1">姓名</label>
            <input
              type="text"
              value={customer?.full_name || ''}
              readOnly
              className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-400"
            />
          </div>
          <div>
            <label className="text-sm text-zinc-300 block mb-1">邮箱</label>
            <input
              type="email"
              value={customer?.email || ''}
              readOnly
              className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-400"
            />
          </div>
          <div>
            <label className="text-sm text-zinc-300 block mb-1">电话</label>
            <input
              type="tel"
              value={customer?.phone || ''}
              readOnly
              className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-400"
            />
          </div>
        </div>
      </div>

      {/* Birthday section */}
      <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4 mb-6">
        <h2 className="text-sm font-medium text-zinc-400 mb-4 uppercase tracking-wider">生日信息</h2>
        <p className="text-zinc-500 text-sm mb-3">
          设置生日后，每年生日当天将自动获得积分奖励！高等级会员享更多生日积分。
        </p>
        <div className="flex gap-2">
          <input
            type="date"
            value={dob}
            onChange={(e) => setDob(e.target.value)}
            className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
          />
          <button
            onClick={handleSaveDob}
            disabled={saving || !dob}
            className="px-4 py-2 bg-white text-black rounded-lg font-medium text-sm hover:bg-zinc-200 transition-colors disabled:opacity-50"
          >
            {saving ? '...' : '保存'}
          </button>
        </div>
      </div>

      {/* Referral code */}
      <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
        <h2 className="text-sm font-medium text-zinc-400 mb-3 uppercase tracking-wider">推荐码</h2>
        <div className="bg-zinc-800 rounded-lg px-4 py-3 font-mono text-lg tracking-widest text-center">
          {customer?.referral_code || '—'}
        </div>
      </div>
    </div>
  )
}
