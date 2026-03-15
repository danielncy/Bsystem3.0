'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { getMyReferrals, getMyReferralStats } from '@/lib/db/referrals'
import type { Referral, ReferralStats } from '@/types/referral'

export default function ReferralPage() {
  const [referralCode, setReferralCode] = useState<string | null>(null)
  const [referrals, setReferrals] = useState<Referral[]>([])
  const [stats, setStats] = useState<ReferralStats>({ totalInvited: 0, totalCompleted: 0, totalRewarded: 0, totalPointsEarned: 0 })
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)
  const [inputCode, setInputCode] = useState('')
  const [applyResult, setApplyResult] = useState<{ success: boolean; message: string } | null>(null)

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    try {
      const { data: customer } = await supabase.from('customers').select('id, referral_code').limit(1).single()
      if (!customer) {
        setLoading(false)
        return
      }

      setReferralCode(customer.referral_code)
      const { data: brands } = await supabase.from('brands').select('id').eq('slug', 'beaume').single()
      if (!brands) return

      const [refs, st] = await Promise.all([
        getMyReferrals(customer.id, brands.id),
        getMyReferralStats(customer.id, brands.id),
      ])
      setReferrals(refs)
      setStats(st)
    } catch (e) {
      console.error('Failed to load referral data:', e)
    } finally {
      setLoading(false)
    }
  }

  async function copyCode() {
    if (!referralCode) return
    await navigator.clipboard.writeText(referralCode)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  async function handleApplyCode() {
    if (!inputCode.trim()) return
    try {
      const { data: customer } = await supabase.from('customers').select('id').limit(1).single()
      const { data: brands } = await supabase.from('brands').select('id').eq('slug', 'beaume').single()
      if (!customer || !brands) return

      const { data, error } = await supabase.rpc('apply_referral_code', {
        p_customer_id: customer.id,
        p_referral_code: inputCode.trim(),
        p_brand_id: brands.id,
      })
      if (error) throw error
      if (data?.success) {
        setApplyResult({ success: true, message: `推荐码已绑定！推荐人: ${data.referrer_name}` })
        setInputCode('')
      } else {
        setApplyResult({ success: false, message: data?.error || '绑定失败' })
      }
    } catch (e: any) {
      setApplyResult({ success: false, message: e.message })
    }
  }

  const statusLabels: Record<string, { text: string; color: string }> = {
    pending: { text: '等待中', color: 'text-amber-400' },
    completed: { text: '已完成', color: 'text-blue-400' },
    rewarded: { text: '已奖励', color: 'text-green-400' },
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
        <h1 className="text-2xl font-bold">推荐好友</h1>
        <p className="text-zinc-400 text-[18px]">Refer a Friend</p>
      </div>

      {/* My referral code */}
      <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-5 mb-6">
        <div className="text-zinc-400 text-sm mb-2">我的推荐码</div>
        <div className="flex items-center gap-3">
          <div className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-3 text-xl font-mono font-bold tracking-widest text-center">
            {referralCode || '—'}
          </div>
          <button
            onClick={copyCode}
            className="px-4 py-3 bg-white text-black rounded-lg font-medium hover:bg-zinc-200 transition-colors text-sm"
          >
            {copied ? '已复制' : '复制'}
          </button>
        </div>
        <p className="text-zinc-500 text-sm mt-3">
          分享此推荐码给朋友，当他们完成首次预约后，您将获得 100 积分奖励！
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="bg-zinc-900 rounded-xl p-4 border border-zinc-800 text-center">
          <div className="text-2xl font-bold">{stats.totalInvited}</div>
          <div className="text-zinc-400 text-xs mt-1">已邀请</div>
        </div>
        <div className="bg-zinc-900 rounded-xl p-4 border border-zinc-800 text-center">
          <div className="text-2xl font-bold">{stats.totalRewarded}</div>
          <div className="text-zinc-400 text-xs mt-1">已完成</div>
        </div>
        <div className="bg-zinc-900 rounded-xl p-4 border border-zinc-800 text-center">
          <div className="text-2xl font-bold text-green-400">+{stats.totalPointsEarned}</div>
          <div className="text-zinc-400 text-xs mt-1">积分获得</div>
        </div>
      </div>

      {/* Apply referral code */}
      <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4 mb-6">
        <div className="text-sm font-medium mb-2">输入推荐码</div>
        <div className="flex gap-2">
          <input
            type="text"
            value={inputCode}
            onChange={(e) => setInputCode(e.target.value)}
            placeholder="输入朋友的推荐码"
            className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm"
          />
          <button
            onClick={handleApplyCode}
            className="px-4 py-2 bg-white text-black rounded-lg font-medium text-sm hover:bg-zinc-200 transition-colors"
          >
            绑定
          </button>
        </div>
        {applyResult && (
          <div className={`mt-2 text-sm ${applyResult.success ? 'text-green-400' : 'text-red-400'}`}>
            {applyResult.message}
          </div>
        )}
      </div>

      {/* Referral history */}
      <div>
        <h2 className="text-lg font-semibold mb-3">推荐记录</h2>
        {referrals.length === 0 ? (
          <div className="text-center py-8 text-zinc-500">
            还没有推荐记录，分享推荐码开始吧！
          </div>
        ) : (
          <div className="space-y-2">
            {referrals.map(ref => {
              const s = statusLabels[ref.status] || statusLabels.pending
              return (
                <div key={ref.id} className="bg-zinc-900 rounded-xl border border-zinc-800 p-3 flex items-center justify-between">
                  <div>
                    <div className="font-medium">{ref.referred?.full_name || '朋友'}</div>
                    <div className="text-zinc-500 text-xs">
                      {new Date(ref.created_at).toLocaleDateString('zh-CN')}
                    </div>
                  </div>
                  <span className={`text-sm ${s.color}`}>{s.text}</span>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
