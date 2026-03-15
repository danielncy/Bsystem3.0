import { supabase, createServerClient } from '@/lib/supabase'
import type { CustomerHealthScore, CustomerRiskEvent } from '@/types/loyalty'

const DEFAULT_BRAND_SLUG = 'beaume'

async function getDefaultBrandId(): Promise<string> {
  const { data } = await supabase
    .from('brands')
    .select('id')
    .eq('slug', DEFAULT_BRAND_SLUG)
    .single()
  return data!.id
}

export async function getHealthScores(brandId?: string): Promise<(CustomerHealthScore & { customer?: { full_name: string } })[]> {
  const bid = brandId || await getDefaultBrandId()
  const { data, error } = await supabase
    .from('customer_health_scores')
    .select('*, customers(full_name)')
    .eq('brand_id', bid)
    .order('health_score', { ascending: true })
  if (error) throw error
  return (data || []).map((d: any) => ({
    ...d,
    customer: d.customers ? { full_name: d.customers.full_name } : undefined,
  }))
}

export async function getRiskTransitions(brandId?: string, limit = 50): Promise<(CustomerRiskEvent & { customer?: { full_name: string } })[]> {
  const bid = brandId || await getDefaultBrandId()
  const { data, error } = await supabase
    .from('customer_risk_events')
    .select('*, customers(full_name)')
    .eq('brand_id', bid)
    .order('detected_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data || []).map((d: any) => ({
    ...d,
    customer: d.customers ? { full_name: d.customers.full_name } : undefined,
  }))
}

export async function getChurnAlerts(brandId?: string, limit = 50) {
  const bid = brandId || await getDefaultBrandId()
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('brand_id', bid)
    .eq('type', 'churn_alert')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data || []
}

export async function recalculateHealthScores(brandId?: string) {
  const bid = brandId || await getDefaultBrandId()
  const sb = createServerClient()
  const { data, error } = await sb.rpc('calculate_health_scores', { p_brand_id: bid })
  if (error) throw error
  return data
}
