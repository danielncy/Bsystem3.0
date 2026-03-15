'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import Link from 'next/link'
import type { CustomerHealthScore, CustomerRiskEvent } from '@/types/loyalty'

const RISK_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  healthy: { bg: 'bg-green-900/30', text: 'text-green-400', label: '健康' },
  cooling: { bg: 'bg-amber-900/30', text: 'text-amber-400', label: '降温中' },
  at_risk: { bg: 'bg-red-900/30', text: 'text-red-400', label: '流失风险' },
  churned: { bg: 'bg-zinc-800', text: 'text-zinc-400', label: '已流失' },
}

const TREND_ARROWS: Record<string, string> = {
  'healthy→cooling': '↘',
  'healthy→at_risk': '⬇',
  'healthy→churned': '⬇⬇',
  'cooling→at_risk': '↘',
  'cooling→churned': '⬇',
  'at_risk→churned': '↘',
  'cooling→healthy': '↗',
  'at_risk→healthy': '⬆',
  'at_risk→cooling': '↗',
  'churned→at_risk': '↗',
  'churned→cooling': '⬆',
  'churned→healthy': '⬆⬆',
}

export default function CrmPage() {
  const [scores, setScores] = useState<(CustomerHealthScore & { customer?: { full_name: string } })[]>([])
  const [transitions, setTransitions] = useState<(CustomerRiskEvent & { customer?: { full_name: string } })[]>([])
  const [loading, setLoading] = useState(true)
  const [recalculating, setRecalculating] = useState(false)

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    try {
      const { data: brands } = await supabase.from('brands').select('id').eq('slug', 'beaume').single()
      if (!brands) return

      const [scoresRes, transitionsRes] = await Promise.all([
        supabase.from('customer_health_scores').select('*, customers(full_name)').eq('brand_id', brands.id).order('health_score'),
        supabase.from('customer_risk_events').select('*, customers(full_name)').eq('brand_id', brands.id).order('detected_at', { ascending: false }).limit(20),
      ])

      setScores((scoresRes.data || []).map((d: any) => ({ ...d, customer: d.customers ? { full_name: d.customers.full_name } : undefined })))
      setTransitions((transitionsRes.data || []).map((d: any) => ({ ...d, customer: d.customers ? { full_name: d.customers.full_name } : undefined })))
    } catch (e) {
      console.error('Failed to load CRM data:', e)
    } finally {
      setLoading(false)
    }
  }

  async function handleRecalculate() {
    setRecalculating(true)
    try {
      const { data: brands } = await supabase.from('brands').select('id').eq('slug', 'beaume').single()
      if (!brands) return
      await supabase.rpc('calculate_health_scores', { p_brand_id: brands.id })
      await loadData()
    } catch (e: any) {
      alert(e.message || '重新计算失败')
    } finally {
      setRecalculating(false)
    }
  }

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[50vh]">
        <div className="text-zinc-500 text-lg">加载中...</div>
      </div>
    )
  }

  const riskCounts = {
    healthy: scores.filter(s => s.risk_level === 'healthy').length,
    cooling: scores.filter(s => s.risk_level === 'cooling').length,
    at_risk: scores.filter(s => s.risk_level === 'at_risk').length,
    churned: scores.filter(s => s.risk_level === 'churned').length,
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">客户健康</h1>
          <p className="text-zinc-400 text-[18px]">CRM Health Dashboard</p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/admin/crm/alerts"
            className="px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm hover:bg-zinc-700 transition-colors"
          >
            流失预警
          </Link>
          <button
            onClick={handleRecalculate}
            disabled={recalculating}
            className="px-3 py-2 bg-white text-black rounded-lg text-sm font-medium hover:bg-zinc-200 transition-colors disabled:opacity-50"
          >
            {recalculating ? '计算中...' : '重新计算'}
          </button>
        </div>
      </div>

      {/* Risk distribution */}
      <div className="grid grid-cols-4 gap-3 mb-6">
        {(['healthy', 'cooling', 'at_risk', 'churned'] as const).map(level => {
          const rc = RISK_COLORS[level]
          return (
            <div key={level} className={`${rc.bg} rounded-xl p-4 border border-zinc-800`}>
              <div className={`text-3xl font-bold ${rc.text}`}>{riskCounts[level]}</div>
              <div className="text-zinc-400 text-sm mt-1">{rc.label}</div>
            </div>
          )
        })}
      </div>

      {/* Recent Risk Transitions */}
      {transitions.length > 0 && (
        <div className="mb-6">
          <h2 className="text-lg font-semibold mb-3">最近风险变化</h2>
          <div className="space-y-2">
            {transitions.map(t => {
              const arrow = TREND_ARROWS[`${t.from_level}→${t.to_level}`] || '→'
              const fromRisk = RISK_COLORS[t.from_level] || RISK_COLORS.healthy
              const toRisk = RISK_COLORS[t.to_level] || RISK_COLORS.healthy
              const isDowngrade = ['cooling', 'at_risk', 'churned'].indexOf(t.to_level) > ['cooling', 'at_risk', 'churned'].indexOf(t.from_level)
              return (
                <div key={t.id} className={`rounded-xl p-3 border ${isDowngrade ? 'bg-red-900/10 border-red-900/30' : 'bg-green-900/10 border-green-900/30'}`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{t.customer?.full_name || '客户'}</span>
                      <span className={`text-sm ${fromRisk.text}`}>{fromRisk.label}</span>
                      <span className="text-lg">{arrow}</span>
                      <span className={`text-sm ${toRisk.text}`}>{toRisk.label}</span>
                    </div>
                    <span className="text-zinc-500 text-xs">
                      {new Date(t.detected_at).toLocaleDateString('zh-CN')}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* All customers health table */}
      <div>
        <h2 className="text-lg font-semibold mb-3">客户健康概览</h2>
        {scores.length === 0 ? (
          <div className="text-center py-8 text-zinc-500">
            还没有健康数据，点击&quot;重新计算&quot;开始分析
          </div>
        ) : (
          <div className="bg-zinc-900 rounded-xl border border-zinc-800 overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-zinc-800 text-sm text-zinc-400">
                  <th className="text-left px-4 py-3">客户</th>
                  <th className="text-center px-4 py-3">健康分</th>
                  <th className="text-center px-4 py-3">R</th>
                  <th className="text-center px-4 py-3">F</th>
                  <th className="text-center px-4 py-3">M</th>
                  <th className="text-center px-4 py-3">风险</th>
                </tr>
              </thead>
              <tbody>
                {scores.map(s => {
                  const rc = RISK_COLORS[s.risk_level] || RISK_COLORS.healthy
                  return (
                    <tr key={s.id} className="border-b border-zinc-800/50 text-sm">
                      <td className="px-4 py-3">{s.customer?.full_name || '—'}</td>
                      <td className="px-4 py-3 text-center font-mono">{Number(s.health_score).toFixed(0)}</td>
                      <td className="px-4 py-3 text-center font-mono text-zinc-400">{Number(s.recency_score).toFixed(2)}</td>
                      <td className="px-4 py-3 text-center font-mono text-zinc-400">{Number(s.frequency_score).toFixed(2)}</td>
                      <td className="px-4 py-3 text-center font-mono text-zinc-400">{Number(s.monetary_score).toFixed(2)}</td>
                      <td className="px-4 py-3 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-xs ${rc.bg} ${rc.text}`}>
                          {rc.label}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
