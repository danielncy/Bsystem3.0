export interface Brand {
  id: string
  name: string
  slug: string
  logo_url: string | null
  created_at: string
}

export interface LoyaltyTier {
  id: string
  brand_id: string
  name: string
  slug: string
  min_points: number
  benefits: TierBenefits
  color: string
  sort_order: number
}

export interface TierBenefits {
  discount_percent: number
  points_multiplier: number
  priority_booking: boolean
  birthday_bonus_multiplier: number
}

export interface CustomerBrandMembership {
  id: string
  customer_id: string
  brand_id: string
  membership_tier: string
  total_points: number
  total_visits: number
  current_streak: number
  longest_streak: number
  last_visit_at: string | null
  joined_at: string
}

export interface LoyaltyLedgerEntry {
  id: string
  customer_id: string
  brand_id: string
  entry_type: 'earn_booking' | 'earn_referral' | 'earn_birthday' | 'earn_streak' | 'earn_promo' | 'earn_manual' | 'redeem' | 'expire' | 'adjust'
  points: number
  description: string | null
  reference_id: string | null
  created_at: string
}

export interface LoyaltyReward {
  id: string
  brand_id: string
  name: string
  description: string | null
  points_cost: number
  min_tier: string
  reward_type: 'discount' | 'free_service' | 'gift' | 'upgrade'
  is_active: boolean
  created_at: string
}

export interface RewardRedemption {
  id: string
  customer_id: string
  reward_id: string
  brand_id: string
  points_spent: number
  status: 'pending' | 'used' | 'expired'
  redeemed_at: string
  expires_at: string
}

export interface TierProgress {
  currentTier: LoyaltyTier
  nextTier: LoyaltyTier | null
  totalPoints: number
  pointsToNextTier: number
  progressPercent: number
}

export interface StreakInfo {
  currentStreak: number
  longestStreak: number
  lastVisitAt: string | null
  nextMilestone: number | null
  nextMilestonePoints: number | null
}

export interface CustomerHealthScore {
  id: string
  customer_id: string
  brand_id: string
  recency_score: number
  frequency_score: number
  monetary_score: number
  health_score: number
  risk_level: 'healthy' | 'cooling' | 'at_risk' | 'churned'
  previous_risk_level: string | null
  last_calculated_at: string
}

export interface CustomerRiskEvent {
  id: string
  customer_id: string
  brand_id: string
  from_level: string
  to_level: string
  detected_at: string
  customer?: { full_name: string }
}

export interface Notification {
  id: string
  customer_id: string
  brand_id: string
  type: string
  title: string
  body: string | null
  data: Record<string, unknown>
  read: boolean
  created_at: string
}
