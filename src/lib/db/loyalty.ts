import { supabase, createServerClient } from '@/lib/supabase'
import type { LoyaltyTier, TierProgress, StreakInfo, LoyaltyLedgerEntry, LoyaltyReward, RewardRedemption, CustomerBrandMembership } from '@/types/loyalty'

const DEFAULT_BRAND_SLUG = 'beaume'

async function getDefaultBrandId(): Promise<string> {
  const { data } = await supabase
    .from('brands')
    .select('id')
    .eq('slug', DEFAULT_BRAND_SLUG)
    .single()
  return data!.id
}

export async function getTiers(brandId?: string): Promise<LoyaltyTier[]> {
  const bid = brandId || await getDefaultBrandId()
  const { data, error } = await supabase
    .from('loyalty_tiers')
    .select('*')
    .eq('brand_id', bid)
    .order('sort_order')
  if (error) throw error
  return data || []
}

export async function getTierBenefits(brandId: string, tierSlug: string) {
  const { data, error } = await supabase
    .from('loyalty_tiers')
    .select('benefits')
    .eq('brand_id', brandId)
    .eq('slug', tierSlug)
    .single()
  if (error) throw error
  return data?.benefits
}

export async function getMembership(customerId: string, brandId?: string): Promise<CustomerBrandMembership | null> {
  const bid = brandId || await getDefaultBrandId()
  const { data } = await supabase
    .from('customer_brand_memberships')
    .select('*')
    .eq('customer_id', customerId)
    .eq('brand_id', bid)
    .single()
  return data
}

export async function getMyTierProgress(customerId: string, brandId?: string): Promise<TierProgress | null> {
  const bid = brandId || await getDefaultBrandId()
  const [membership, tiers] = await Promise.all([
    getMembership(customerId, bid),
    getTiers(bid),
  ])

  if (!membership || tiers.length === 0) return null

  const currentTier = tiers.find(t => t.slug === membership.membership_tier) || tiers[0]
  const currentIdx = tiers.findIndex(t => t.slug === membership.membership_tier)
  const nextTier = currentIdx < tiers.length - 1 ? tiers[currentIdx + 1] : null

  const pointsToNextTier = nextTier ? Math.max(0, nextTier.min_points - membership.total_points) : 0
  const progressPercent = nextTier
    ? Math.min(100, ((membership.total_points - currentTier.min_points) / (nextTier.min_points - currentTier.min_points)) * 100)
    : 100

  return {
    currentTier,
    nextTier,
    totalPoints: membership.total_points,
    pointsToNextTier,
    progressPercent,
  }
}

export async function getMyStreakInfo(customerId: string, brandId?: string): Promise<StreakInfo | null> {
  const bid = brandId || await getDefaultBrandId()
  const membership = await getMembership(customerId, bid)
  if (!membership) return null

  const milestones = [4, 8, 12, 24]
  const milestonePoints: Record<number, number> = { 4: 100, 8: 250, 12: 500, 24: 1000 }
  const nextMilestone = milestones.find(m => m > membership.current_streak) || null

  return {
    currentStreak: membership.current_streak,
    longestStreak: membership.longest_streak,
    lastVisitAt: membership.last_visit_at,
    nextMilestone,
    nextMilestonePoints: nextMilestone ? milestonePoints[nextMilestone] : null,
  }
}

export async function getLedgerHistory(customerId: string, brandId?: string, limit = 20): Promise<LoyaltyLedgerEntry[]> {
  const bid = brandId || await getDefaultBrandId()
  const { data, error } = await supabase
    .from('loyalty_ledger')
    .select('*')
    .eq('customer_id', customerId)
    .eq('brand_id', bid)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data || []
}

export async function getRewards(brandId?: string): Promise<LoyaltyReward[]> {
  const bid = brandId || await getDefaultBrandId()
  const { data, error } = await supabase
    .from('loyalty_rewards')
    .select('*')
    .eq('brand_id', bid)
    .eq('is_active', true)
    .order('points_cost')
  if (error) throw error
  return data || []
}

export async function redeemReward(customerId: string, rewardId: string, brandId?: string) {
  const bid = brandId || await getDefaultBrandId()
  const sb = createServerClient()
  const { data, error } = await sb.rpc('redeem_reward', {
    p_customer_id: customerId,
    p_reward_id: rewardId,
    p_brand_id: bid,
  })
  if (error) throw error
  return data
}

export async function getMyRedemptions(customerId: string, brandId?: string): Promise<(RewardRedemption & { reward?: LoyaltyReward })[]> {
  const bid = brandId || await getDefaultBrandId()
  const { data, error } = await supabase
    .from('reward_redemptions')
    .select('*, loyalty_rewards(*)')
    .eq('customer_id', customerId)
    .eq('brand_id', bid)
    .order('redeemed_at', { ascending: false })
  if (error) throw error
  return (data || []).map((d: any) => ({ ...d, reward: d.loyalty_rewards }))
}

export async function updateDateOfBirth(customerId: string, dob: string) {
  const { error } = await supabase
    .from('customers')
    .update({ date_of_birth: dob })
    .eq('id', customerId)
  if (error) throw error
}
