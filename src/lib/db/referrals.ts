import { supabase, createServerClient } from '@/lib/supabase'
import type { Referral, ReferralStats } from '@/types/referral'

const DEFAULT_BRAND_SLUG = 'beaume'

async function getDefaultBrandId(): Promise<string> {
  const { data } = await supabase
    .from('brands')
    .select('id')
    .eq('slug', DEFAULT_BRAND_SLUG)
    .single()
  return data!.id
}

export async function getMyReferralCode(customerId: string): Promise<string | null> {
  const { data } = await supabase
    .from('customers')
    .select('referral_code')
    .eq('id', customerId)
    .single()
  return data?.referral_code || null
}

export async function applyReferralCode(customerId: string, code: string, brandId?: string) {
  const bid = brandId || await getDefaultBrandId()
  const sb = createServerClient()
  const { data, error } = await sb.rpc('apply_referral_code', {
    p_customer_id: customerId,
    p_referral_code: code,
    p_brand_id: bid,
  })
  if (error) throw error
  return data
}

export async function getMyReferrals(customerId: string, brandId?: string): Promise<Referral[]> {
  const bid = brandId || await getDefaultBrandId()
  const { data, error } = await supabase
    .from('referrals')
    .select('*, referred:referred_id(full_name)')
    .eq('referrer_id', customerId)
    .eq('brand_id', bid)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data || []).map((d: any) => ({
    ...d,
    referred: d.referred ? { full_name: d.referred.full_name } : undefined,
  }))
}

export async function getMyReferralStats(customerId: string, brandId?: string): Promise<ReferralStats> {
  const bid = brandId || await getDefaultBrandId()
  const { data: referrals } = await supabase
    .from('referrals')
    .select('status')
    .eq('referrer_id', customerId)
    .eq('brand_id', bid)

  const { data: pointsData } = await supabase
    .from('loyalty_ledger')
    .select('points')
    .eq('customer_id', customerId)
    .eq('brand_id', bid)
    .eq('entry_type', 'earn_referral')

  const all = referrals || []
  return {
    totalInvited: all.length,
    totalCompleted: all.filter(r => r.status === 'completed' || r.status === 'rewarded').length,
    totalRewarded: all.filter(r => r.status === 'rewarded').length,
    totalPointsEarned: (pointsData || []).reduce((sum, p) => sum + p.points, 0),
  }
}
