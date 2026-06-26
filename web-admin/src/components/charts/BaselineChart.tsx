import { useMemo } from 'react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ErrorBar,
  Cell
} from 'recharts'
import type { Baseline } from '../../types'
import { nodeKeyLabel } from '../../lib/format'

interface BaselineChartProps {
  baselines: Baseline[]
}

// 节点对应颜色（温暖主题）
const nodeColors: Record<string, string> = {
  wake_up: '#d97706',
  go_out: '#0891b2',
  come_home: '#7c3aed',
  sleep: '#059669'
}

/**
 * 基线对比图
 * 用 BarChart 展示各节点的 mean_minutes 与 p5-p95 范围（误差线）
 */
export default function BaselineChart({ baselines }: BaselineChartProps) {
  const data = useMemo(() => {
    return baselines.map((b) => ({
      name: nodeKeyLabel(b.node_key),
      mean: b.mean_minutes,
      // 误差线：下偏移 = mean - p5，上偏移 = p95 - mean
      error: [
        Math.max(b.mean_minutes - b.p5_minutes, 0),
        Math.max(b.p95_minutes - b.mean_minutes, 0)
      ],
      color: nodeColors[b.node_key] || '#d97706',
      sampleCount: b.sample_count
    }))
  }, [baselines])

  if (baselines.length === 0) {
    return <div className="text-sm text-muted py-6 text-center">暂无基线数据</div>
  }

  return (
    <div className="w-full h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(232, 224, 216, 0.5)" />
          <XAxis
            dataKey="name"
            stroke="#8a7e74"
            tick={{ fontSize: 12, fill: '#8a7e74' }}
          />
          <YAxis
            stroke="#8a7e74"
            tick={{ fontSize: 12, fill: '#8a7e74' }}
            label={{ value: '分钟', angle: -90, position: 'insideLeft', fill: '#8a7e74', fontSize: 12 }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#ffffff',
              border: '1px solid #e8e0d8',
              borderRadius: '12px',
              fontSize: '12px',
              boxShadow: '0 2px 8px 0 rgba(0, 0, 0, 0.04)'
            }}
            labelStyle={{ color: '#8a7e74', fontWeight: 600 }}
            itemStyle={{ color: '#2c2520' }}
            formatter={(value) => {
              if (Array.isArray(value)) {
                return [`p5-p95: ±[${value[0]}, ${value[1]}]`, '范围']
              }
              return [`${value} 分钟`, '均值']
            }}
          />
          <Bar dataKey="mean" radius={[8, 8, 0, 0]}>
            {data.map((entry, idx) => (
              <Cell key={idx} fill={entry.color} />
            ))}
            <ErrorBar
              dataKey="error"
              width={4}
              strokeWidth={1.5}
              stroke="#8a7e74"
              direction="y"
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
