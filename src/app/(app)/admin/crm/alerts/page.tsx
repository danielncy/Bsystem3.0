'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import Link from 'next/link'
import type { Notification } from '@/types/loyalty'

export default function ChurnAlertsPage() {
  const [alerts, setAlerts] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadAlerts()
  }, [])

  async function loadAlerts() {
    try {
      const { data: brands } = await supabase.from('brands').select('id').eq('slug', 'beaume').single()
      if (!brands) return

      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('brand_id', brands.id)
        .eq('type', 'churn_alert')
        .order('created_at', { ascending: false })
        .limit(50)

      if (error) throw error
      setAlerts(data || [])
    } catch (e) {
      console.error('Failed to load alerts:', e)
    } finally {
      setLoading(false)
    }
  }

  async function markRead(id: string) {
    await supabase.from('notifications').update({ read: true }).eq('id', id)
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, read: true } : a))
  }

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[50vh]">
        <div className="text-zinc-500 text-lg">加载中...</div>
      </div>
    )
  }

  const unreadCount = alerts.filter(a => !a.read).length

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">流失预警</h1>
          <p className="text-zinc-400 text-[18px]">Churn Alerts ({unreadCount} unread)</p>
        </div>
        <Link
          href="/admin/crm"
          className="px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm hover:bg-zinc-700 transition-colors"
        >
          返回 CRM
        </Link>
      </div>

      {alerts.length === 0 ? (
        <div className="text-center py-12 text-zinc-500">
          <div className="text-4xl mb-3">🎉</div>
          <div className="text-lg">暂无流失预警</div>
          <div className="text-sm mt-1">所有客户状态良好</div>
        </div>
      ) : (
        <div className="space-y-2">
          {alerts.map(alert => {
            const data = alert.data as Record<string, string>
            return (
              <div
                key={alert.id}
                className={`rounded-xl p-4 border transition-colors ${
                  alert.read
                    ? 'bg-zinc-900 border-zinc-800'
                    : 'bg-red-900/10 border-red-900/30'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      {!alert.read && <span className="w-2 h-2 rounded-full bg-red-400" />}
                      <span className="font-medium">{data.customer_name || '客户'}</span>
                    </div>
                    <div className="text-sm text-zinc-400">{alert.body}</div>
                    <div className="text-xs text-zinc-500 mt-1">
                      {new Date(alert.created_at).toLocaleString('zh-CN')}
                    </div>
                  </div>
                  <div className="flex gap-2 ml-3">
                    {!alert.read && (
                      <button
                        onClick={() => markRead(alert.id)}
                        className="px-2 py-1 bg-zinc-800 rounded text-xs text-zinc-400 hover:text-white transition-colors"
                      >
                        已读
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
