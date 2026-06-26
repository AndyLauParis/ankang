import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Filter, Users } from 'lucide-react'
import Card from '../components/ui/Card'
import Tag from '../components/ui/Tag'
import EmptyState from '../components/ui/EmptyState'
import { http } from '../lib/api'
import { statusColor, statusLabel } from '../lib/format'
import type { EldersResponse, Elder } from '../types'

const PAGE_SIZE = 10

type StatusFilter = 'all' | Elder['status']

export default function Elders() {
  const navigate = useNavigate()
  const [elders, setElders] = useState<Elder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [keyword, setKeyword] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [page, setPage] = useState(1)

  const loadElders = useCallback(async () => {
    setLoading(true)
    try {
      setError(null)
      const params: Record<string, unknown> = {}
      if (status !== 'all') params.status = status
      if (keyword.trim()) params.q = keyword.trim()
      const res = await http.get<EldersResponse>('/elders', params)
      setElders(res.items)
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [status, keyword])

  useEffect(() => {
    void loadElders()
  }, [loadElders])

  useEffect(() => {
    setPage(1)
  }, [keyword, status])

  const totalPages = Math.max(1, Math.ceil(elders.length / PAGE_SIZE))
  const pagedElders = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return elders.slice(start, start + PAGE_SIZE)
  }, [elders, page])

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-1 h-5 rounded-full bg-accent"></div>
            <h2 className="text-base font-semibold text-ink">老人档案</h2>
          </div>
          <p className="text-xs text-muted ml-3">管理辖区内的老人信息</p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-accentBg border border-accent/20">
          <Users className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
          <span className="text-xs text-accent font-medium">共 {elders.length} 人</span>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-danger/20 bg-dangerBg px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}

      {/* 筛选区 */}
      <Card title="筛选条件" icon={Filter}>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[240px] relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" aria-hidden="true" />
            <input
              type="text"
              placeholder="搜索老人姓名…"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              className="w-full bg-bg2 border border-rule rounded-xl pl-10 pr-4 py-2.5 text-sm text-ink placeholder:text-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-all"
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusFilter)}
            className="bg-bg2 border border-rule rounded-xl px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-accent transition-colors cursor-pointer"
          >
            <option value="all">全部状态</option>
            <option value="normal">正常</option>
            <option value="watch">关注</option>
            <option value="alert">告警</option>
          </select>
          <button
            onClick={() => void loadElders()}
            className="px-5 py-2.5 rounded-xl text-sm font-medium bg-accent text-bg2 hover:bg-accentLight transition-colors"
          >
            搜索
          </button>
        </div>
      </Card>

      {/* 列表 */}
      <Card title="老人列表" icon={Users}>
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="flex items-center gap-3 text-muted">
              <div className="w-5 h-5 border-2 border-accent border-t-transparent rounded-full animate-spin"></div>
              <span>加载中…</span>
            </div>
          </div>
        ) : pagedElders.length === 0 ? (
          <EmptyState text="暂无老人数据" />
        ) : (
          <>
            <div className="overflow-hidden rounded-xl border border-rule">
              <table className="w-full text-sm">
                <thead className="bg-bg3/50">
                  <tr>
                    <th className="py-3 px-4 text-left font-medium text-muted text-xs">姓名</th>
                    <th className="py-3 px-4 text-left font-medium text-muted text-xs">年龄</th>
                    <th className="py-3 px-4 text-left font-medium text-muted text-xs">性别</th>
                    <th className="py-3 px-4 text-left font-medium text-muted text-xs">地址</th>
                    <th className="py-3 px-4 text-left font-medium text-muted text-xs">状态</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {pagedElders.map((e) => (
                    <tr
                      key={e.id}
                      onClick={() => navigate(`/elders/${e.id}`)}
                      className="group hover:bg-bg3/30 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 text-ink font-medium group-hover:text-accent transition-colors">{e.name}</td>
                      <td className="py-3 px-4 text-muted">{e.age} 岁</td>
                      <td className="py-3 px-4 text-muted">
                        {e.gender === 'male' ? '男' : '女'}
                      </td>
                      <td className="py-3 px-4 text-muted">{e.address || '--'}</td>
                      <td className="py-3 px-4">
                        <Tag color={statusColor(e.status)}>
                          {statusLabel(e.status)}
                        </Tag>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 分页 */}
            <div className="flex items-center justify-between mt-6 pt-6 border-t border-rule">
              <span className="text-sm text-muted">
                共 {elders.length} 条，第 {page}/{totalPages} 页
              </span>
              <div className="flex gap-3">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="px-5 py-2.5 rounded-xl border border-rule text-sm font-medium text-ink hover:bg-bg3 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  上一页
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="px-5 py-2.5 rounded-xl border border-rule text-sm font-medium text-ink hover:bg-bg3 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  下一页
                </button>
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  )
}
