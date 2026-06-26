import { useCallback, useEffect, useRef, useState } from 'react'
import { http } from '../lib/api'
import { useWebSocket } from '../lib/useWebSocket'
import type { VoiceCheck, WSMessage } from '../types'

type ResultState = 'idle' | 'submitting' | 'done' | 'timeout' | 'error'

export default function VoiceCheckModal() {
  const { message } = useWebSocket()
  const [voiceCheck, setVoiceCheck] = useState<VoiceCheck | null>(null)
  const [response, setResponse] = useState('')
  const [result, setResult] = useState<VoiceCheck | null>(null)
  const [state, setState] = useState<ResultState>('idle')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  // 记录当前处理的 voice_check id，避免重复弹出
  const currentIdRef = useRef<number | null>(null)

  // 监听 WebSocket 消息
  useEffect(() => {
    if (!message) return
    const msg = message as WSMessage<VoiceCheck>

    // 新的语音确认请求
    if (msg.type === 'voice_check_start') {
      const vc = msg.payload
      if (!vc || vc.id === currentIdRef.current) return
      currentIdRef.current = vc.id
      setVoiceCheck(vc)
      setResult(null)
      setResponse('')
      setErrorMsg(null)
      setState('idle')
      return
    }

    // 当前语音确认超时
    if (msg.type === 'voice_check_timeout') {
      const vc = msg.payload
      if (!vc || vc.id !== currentIdRef.current) return
      setState('timeout')
      return
    }

    // 已被响应（其他端处理）
    if (msg.type === 'voice_check_responded') {
      const vc = msg.payload
      if (!vc || vc.id !== currentIdRef.current) return
      setResult(vc)
      setState('done')
    }
  }, [message])

  // 提交回复
  const handleSubmit = useCallback(async () => {
    if (!voiceCheck) return
    const trimmed = response.trim()
    if (!trimmed) {
      setErrorMsg('请输入老人的回复')
      return
    }
    setState('submitting')
    setErrorMsg(null)
    try {
      const updated = await http.post<VoiceCheck>(
        `/voice-checks/${voiceCheck.id}/respond`,
        { response: trimmed }
      )
      setResult(updated)
      setState('done')
    } catch (err) {
      console.error('[VoiceCheckModal] 提交回复失败:', err)
      setState('error')
      setErrorMsg('提交失败，请稍后重试')
    }
  }, [voiceCheck, response])

  // 关闭弹窗
  const handleClose = useCallback(() => {
    setVoiceCheck(null)
    setResult(null)
    setResponse('')
    setErrorMsg(null)
    setState('idle')
    currentIdRef.current = null
  }, [])

  if (!voiceCheck) return null

  // 判断结果展示
  const judgment = result?.llm_judgment
  let resultBanner: React.ReactNode = null
  if (state === 'done' && judgment) {
    if (judgment === 'safe') {
      resultBanner = (
        <div className="rounded-xl bg-safeBg border border-safe/20 px-4 py-3 text-sm text-safe flex items-center gap-2">
          <span className="text-base">✓</span>
          <span>老人安全</span>
        </div>
      )
    } else if (judgment === 'unsafe') {
      resultBanner = (
        <div className="rounded-xl bg-dangerBg border border-danger/20 px-4 py-3 text-sm text-danger flex items-center gap-2">
          <span className="text-base">⚠</span>
          <span>需关注，AI 判断老人可能存在异常</span>
        </div>
      )
    } else {
      resultBanner = (
        <div className="rounded-xl bg-warnBg border border-warn/20 px-4 py-3 text-sm text-warn flex items-center gap-2">
          <span className="text-base">?</span>
          <span>无法判断，建议进一步联系</span>
        </div>
      )
    }
  } else if (state === 'timeout') {
    resultBanner = (
      <div className="rounded-xl bg-dangerBg border border-danger/20 px-4 py-3 text-sm text-danger flex items-center gap-2">
        <span className="text-base">⏰</span>
        <span>语音确认已超时，系统将升级处置</span>
      </div>
    )
  } else if (state === 'error') {
    resultBanner = (
      <div className="rounded-xl bg-dangerBg border border-danger/20 px-4 py-3 text-sm text-danger">
        {errorMsg ?? '提交失败'}
      </div>
    )
  }

  const isDone = state === 'done' || state === 'timeout'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-fade-in">
      <div className="w-full max-w-md rounded-2xl border border-rule bg-bg2 shadow-card-hover">
        {/* 标题栏 */}
        <div className="flex items-center justify-between border-b border-rule px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accentBg flex items-center justify-center">
              <span className="text-lg">🎤</span>
            </div>
            <h3 className="text-base font-semibold text-ink">语音确认</h3>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="text-muted hover:text-ink text-xl leading-none transition-colors"
            aria-label="关闭"
          >
            ×
          </button>
        </div>

        {/* 内容区 */}
        <div className="px-6 py-5 space-y-4">
          {/* 问题 */}
          <div>
            <div className="mb-2 text-xs text-muted font-medium">系统提问</div>
            <div className="rounded-xl bg-bg3 border border-rule px-4 py-3 text-sm text-ink leading-relaxed">
              {voiceCheck.question ?? '请确认老人当前状态'}
            </div>
          </div>

          {/* 回复输入（仅在未完成时显示） */}
          {!isDone && (
            <div>
              <div className="mb-2 text-xs text-muted font-medium">老人回复</div>
              <textarea
                value={response}
                onChange={(e) => setResponse(e.target.value)}
                placeholder="请输入老人的回复..."
                rows={3}
                disabled={state === 'submitting'}
                className="w-full rounded-xl border border-rule bg-bg2 px-4 py-3 text-sm text-ink placeholder:text-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 disabled:opacity-50 resize-none transition-all"
              />
              {errorMsg && state !== 'error' && (
                <div className="mt-2 text-xs text-danger">{errorMsg}</div>
              )}
            </div>
          )}

          {/* 结果横幅 */}
          {resultBanner}

          {/* 已完成时展示回复内容 */}
          {isDone && result?.response && (
            <div>
              <div className="mb-2 text-xs text-muted font-medium">老人回复</div>
              <div className="rounded-xl bg-bg3 border border-rule px-4 py-3 text-sm text-ink">
                {result.response}
              </div>
            </div>
          )}
        </div>

        {/* 操作栏 */}
        <div className="flex justify-end gap-3 border-t border-rule px-6 py-4">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-xl border border-rule px-5 py-2.5 text-sm font-medium text-muted hover:text-ink hover:bg-bg3 transition-colors"
          >
            {isDone ? '关闭' : '稍后再说'}
          </button>
          {!isDone && (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={state === 'submitting'}
              className="rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-bg2 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-accentLight transition-colors"
            >
              {state === 'submitting' ? '提交中...' : '提交回复'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
