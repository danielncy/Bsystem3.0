export interface Referral {
  id: string
  referrer_id: string
  referred_id: string
  brand_id: string
  status: 'pending' | 'completed' | 'rewarded'
  completed_at: string | null
  rewarded_at: string | null
  created_at: string
  referred?: { full_name: string }
}

export interface ReferralStats {
  totalInvited: number
  totalCompleted: number
  totalRewarded: number
  totalPointsEarned: number
}

export interface Customer {
  id: string
  auth_user_id: string | null
  full_name: string
  email: string | null
  phone: string | null
  referral_code: string
  referred_by: string | null
  referred_by_code: string | null
  date_of_birth: string | null
  expo_push_token: string | null
  created_at: string
  updated_at: string
}
