'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { getTiers, getRewards, getLedgerHistory } from '@/lib/db/loyalty'
import type { LoyaltyTier, LoyaltyReward, LoyaltyLedgerEntry, CustomerBrandMembership } from '@/types/loyalty'

const TIER_COLORS: Record<string, string> = {
  bronze: '#CD7F32',
  silver: '#C0C0C0',
  gold: '#FFD700',
  platinum: '#E5E4E2',
}

const STREAK_MILESTONES = [
  { weeks: 4, points: 100 },
  { weeks: 8, points: 250 },
  { weeks: 12, points: 500 },
  { weeks: 24, points: 1000 },
]

export default function LoyaltyPage() {
  const [membership, setMembership] = useState<CustomerBrandMembership | null>(null)
  const [tiers, setTiers] = useState<LoyaltyTier[]>([])
  const [rewards, setRewards] = useState<LoyaltyReward[]>([])
  const [ledger, setLedger] = useState<LoyaltyLedgerEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'overview' | 'rewards' | 'history'>('overview')
  const [redeeming, setRedeeming] = useState<string | null>(null)

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    try {
      const { data: brands } = await supabase.from('brands').select('id').eq('slug', 'beaume').single()
      if (!brands) return

      const { data: customers } = await supabase.from('customers').select('id').limit(1).single()
      if (!customers) {
        setLoading(false)
        return
      }

      const [membershipRes, tiersData, rewardsData, ledgerData] = await Promise.all([
        supabase.from('customer_brand_memberships').select('*').eq('customer_id', customers.id).eq('brand_id', brands.id).single(),
        getTiers(brands.id),
        getRewards(brands.id),
        getLedgerHistory(customers.id, brands.id),
      ])

      setMembership(membershipRes.data)
      setTiers(tiersData)
      setRewards(rewardsData)
      setLedger(ledgerData)
    } catch (e) {
      console.error('Failed to load loyalty data:', e)
    } finally {
      setLoading(false)
    }
  }

  async function handleRedeem(rewardId: string) {
    setRedeeming(rewardId)
    try {
      const { data: customers } = await supabase.from('customers').select('id').limit(1).single()
      if (!customers) return
      const { data: brands } = await supabase.from('brands').select('id').eq('slug', 'beaume').single()
      if (!brands) return

      const { data, error } = await supabase.rpc('redeem_reward', {
        p_customer_id: customers.id,
        p_reward_id: rewardId,
        p_brand_id: brands.id,
      })
      if (error) throw error
      if (data?.success) {
        await loadData()
      } else {
        alert(data?.error || '兑换失败')
      }
    } catch (e: any) {
      alert(e.message || '兑换失败')
    } finally {
      setRedeeming(null)
    }
  }

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[50vh]">
        <div className="text-zinc-500 text-lg">加载中...</div>
      </div>
    )
  }

  const currentTier = tiers.find(t => t.slug === (membership?.membership_tier || 'bronze')) || tiers[0]
  const currentIdx = tiers.findIndex(t => t.slug === (membership?.membership_tier || 'bronze'))
  const nextTier = currentIdx < tiers.length - 1 ? tiers[currentIdx + 1] : null
  const totalPoints = membership?.total_points || 0
  const progressPercent = nextTier && currentTier
    ? Math.min(100, ((totalPoints - currentTier.min_points) / (nextTier.min_points - currentTier.min_points)) * 100)
    : 100
  const pointsToNext = nextTier ? Math.max(0, nextTier.min_points - totalPoints) : 0

  const streak = membership?.current_streak || 0
  const nextMilestone = STREAK_MILESTONES.find(m => m.weeks > streak)

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">会员积分</h1>
        <p className="text-zinc-400 text-[18px]">Loyalty & Rewards</p>
      </div>

      {/* Points & Tier Card */}
      <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-5 mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-zinc-400 text-sm">当前积分</div>
            <div className="text-4xl font-bold">{totalPoints.toLocaleString()}</div>
          </div>
          <div className="text-right">
            <div
              className="text-lg font-bold px-3 py-1 rounded-full"
              style={{ color: TIER_COLORS[currentTier?.slug || 'bronze'], borderColor: TIER_COLORS[currentTier?.slug || 'bronze'], borderWidth: 1 }}
            >
              {currentTier?.name || 'Bronze'}
            </div>
            <div className="text-zinc-500 text-xs mt-1">
              {currentTier?.benefits?.points_multiplier || 1}x 积分倍率
            </div>
          </div>
        </div>

        {/* Progress bar to next tier */}
        {nextTier && (
          <div>
            <div className="flex justify-between text-xs text-zinc-500 mb-1">
              <span>{currentTier?.name}</span>
              <span>{nextTier.name} ({pointsToNext} pts to go)</span>
            </div>
            <div className="w-full bg-zinc-800 rounded-full h-2.5">
              <div
                className="h-2.5 rounded-full transition-all duration-500"
                style={{
                  width: `${progressPercent}%`,
                  backgroundColor: TIER_COLORS[nextTier.slug] || '#FFD700',
                }}
              />
            </div>
          </div>
        )}
        {!nextTier && (
          <div className="text-sm text-zinc-400">
            已达到最高等级
          </div>
        )}
      </div>

      {/* Streak Card */}
      <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4 mb-6">
        <div className="flex items-center gap-3">
          <span className="text-3xl">🔥</span>
          <div className="flex-1">
            <div className="font-semibold text-[18px]">
              连续 {streak} 周打卡
            </div>
            <div className="text-zinc-500 text-sm">
              {nextMilestone
                ? `再坚持 ${nextMilestone.weeks - streak} 周获得 ${nextMilestone.points} 积分奖励`
                : '所有里程碑已达成！'}
            </div>
          </div>
          <div className="text-right text-zinc-400 text-sm">
            最高 {membership?.longest_streak || 0} 周
          </div>
        </div>
        {/* Milestone markers */}
        <div className="flex gap-2 mt-3">
          {STREAK_MILESTONES.map(m => (
            <div
              key={m.weeks}
              className={`flex-1 text-center py-1.5 rounded-lg text-xs ${
                streak >= m.weeks
                  ? 'bg-orange-900/40 text-orange-300 border border-orange-800/50'
                  : 'bg-zinc-800 text-zinc-500'
              }`}
            >
              {m.weeks}周
              <div className="text-[10px]">{m.points}pts</div>
            </div>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-zinc-900 rounded-xl p-1 mb-4 border border-zinc-800">
        {[
          { key: 'overview', label: '等级总览' },
          { key: 'rewards', label: '积分兑换' },
          { key: 'history', label: '积分记录' },
        ].map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as any)}
            className={`flex-1 py-2 rounded-lg text-sm transition-colors ${
              tab === t.key ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === 'overview' && (
        <div className="space-y-3">
          {tiers.map(tier => {
            const isCurrentOrLower = tier.sort_order <= (currentTier?.sort_order || 0)
            const benefits = tier.benefits
            return (
              <div
                key={tier.id}
                className={`rounded-xl p-4 border ${
                  tier.slug === currentTier?.slug
                    ? 'bg-zinc-800/50 border-zinc-600'
                    : 'bg-zinc-900 border-zinc-800'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-semibold" style={{ color: TIER_COLORS[tier.slug] }}>
                    {tier.name}
                  </span>
                  <span className="text-zinc-500 text-sm">{tier.min_points} pts</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className={isCurrentOrLower ? 'text-zinc-300' : 'text-zinc-600'}>
                    {benefits.discount_percent}% 折扣
                  </div>
                  <div className={isCurrentOrLower ? 'text-zinc-300' : 'text-zinc-600'}>
                    {benefits.points_multiplier}x 积分
                  </div>
                  <div className={isCurrentOrLower ? 'text-zinc-300' : 'text-zinc-600'}>
                    {benefits.priority_booking ? '优先预约' : '—'}
                  </div>
                  <div className={isCurrentOrLower ? 'text-zinc-300' : 'text-zinc-600'}>
                    {benefits.birthday_bonus_multiplier}x 生日奖励
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {tab === 'rewards' && (
        <div className="space-y-3">
          {rewards.length === 0 ? (
            <div className="text-center py-8 text-zinc-500">暂无可兑换奖励</div>
          ) : (
            rewards.map(reward => {
              const canAfford = totalPoints >= reward.points_cost
              const tierIdx = tiers.findIndex(t => t.slug === reward.min_tier)
              const meetsMinTier = currentIdx >= tierIdx
              const canRedeem = canAfford && meetsMinTier
              return (
                <div key={reward.id} className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-[18px]">{reward.name}</div>
                      <div className="text-zinc-500 text-sm">{reward.description}</div>
                      {!meetsMinTier && (
                        <div className="text-amber-500 text-xs mt-1">需要 {reward.min_tier} 等级</div>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-semibold mb-1">{reward.points_cost} pts</div>
                      <button
                        onClick={() => canRedeem && handleRedeem(reward.id)}
                        disabled={!canRedeem || redeeming === reward.id}
                        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                          canRedeem
                            ? 'bg-white text-black hover:bg-zinc-200'
                            : 'bg-zinc-800 text-zinc-600 cursor-not-allowed'
                        }`}
                      >
                        {redeeming === reward.id ? '...' : '兑换'}
                      </button>
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-2">
          {ledger.length === 0 ? (
            <div className="text-center py-8 text-zinc-500">暂无积分记录</div>
          ) : (
            ledger.map(entry => (
              <div key={entry.id} className="flex items-center justify-between bg-zinc-900 rounded-xl border border-zinc-800 p-3">
                <div>
                  <div className="text-sm">{entry.description}</div>
                  <div className="text-zinc-500 text-xs">
                    {new Date(entry.created_at).toLocaleDateString('zh-CN')}
                  </div>
                </div>
                <div className={`font-semibold ${entry.points > 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {entry.points > 0 ? '+' : ''}{entry.points}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
