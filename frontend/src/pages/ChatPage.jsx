import React, { useState, useEffect, useRef } from 'react'
import { Input, Button, Select, Spin, message as antMsg } from 'antd'
import { SendOutlined, RobotOutlined, UserOutlined, ThunderboltOutlined } from '@ant-design/icons'
import ReactMarkdown from 'react-markdown'

const API = ''  // Vite proxy handles /api prefix

export default function ChatPage() {
  const [models, setModels]   = useState([])
  const [modelId, setModelId] = useState(null)
  const [msgs, setMsgs]       = useState([])
  const [input, setInput]     = useState('')
  const [loading, setLoading] = useState(false)

  const endRef    = useRef(null)
  const streamRef = useRef('')

  // ── load models on mount ────────────────────────────────────────────────────

  useEffect(() => {
    ;(async () => {
      try {
        const r = await fetch(`${API}/api/models`)
        const d = await r.json()
        setModels(d.models ?? [])
        if (d.models?.length) {
          setModelId(d.active_model_id ?? d.models[0].model_id)
        }
      } catch {
        /* backend not yet up */
      }
    })()
  }, [])

  // ── auto-scroll on new messages ─────────────────────────────────────────────

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [msgs])

  // ── send message ────────────────────────────────────────────────────────────

  const send = async () => {
    const text = input.trim()
    if (!text || loading) return

    if (!models.length) {
      antMsg.warning('请先在左侧「模型配置」中添加一个模型')
      return
    }

    setInput('')
    setLoading(true)

    const userMsg = { id: uid(), role: 'user',      content: text }
    const botMsg  = { id: uid(), role: 'assistant', content: '', loading: true }
    setMsgs(prev => [...prev, userMsg, botMsg])
    streamToAPI([...msgs, userMsg], botMsg.id)
  }

  const streamToAPI = async (conversation, botId) => {
    streamRef.current = ''

    try {
      const resp = await fetch(`${API}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: conversation.map(m => ({ role: m.role, content: m.content })),
          model_id: modelId,
          stream: true,
        }),
      })

      const reader = resp.body.getReader()
      const dec    = new TextDecoder()

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const text = dec.decode(value, { stream: true })
        for (const raw of text.split('\n')) {
          if (!raw.startsWith('data: ')) continue
          const body = raw.slice(6).trim()
          if (body === '[DONE]') {
            commitMsg(botId, streamRef.current)
            setLoading(false)
            return
          }
          try {
            const parsed = JSON.parse(body)
            if (parsed.content) {
              streamRef.current += parsed.content
              setMsgs(prev =>
                prev.map(m => m.id === botId ? { ...m, content: streamRef.current } : m)
              )
            } else if (parsed.error) {
              commitMsg(botId, `❌ ${parsed.error}`, true)
              setLoading(false); return
            }
          } catch { /* ignore malformed lines */ }
        }
      }

      // stream ended without [DONE]
      if (streamRef.current) {
        commitMsg(botId, streamRef.current)
      } else {
        commitMsg(botId, '响应为空，请检查模型配置', true)
      }
    } catch (e) {
      commitMsg(botId, `请求失败：${e.message}\n请确保后端已启动`, true)
    } finally {
      setLoading(false)
    }
  }

  const commitMsg = (id, content, error = false) =>
    setMsgs(prev => prev.map(m => m.id === id ? { ...m, content, loading: false, error } : m))

  const uid = () => `${Date.now()}_${Math.random().toString(36).slice(2)}`

  // ── render ──────────────────────────────────────────────────────────────────

  return (
    <div className="chat-container">
      {/* header */}
      <div className="chat-header">
        <Select
          value={modelId}
          onChange={setModelId}
          placeholder="选择模型"
          style={{ width: 220 }}
          options={models.map(m => ({ label: m.name, value: m.model_id }))}
          notFoundContent="暂无模型，请在左侧「模型配置」中添加"
        />
      </div>

      {/* messages */}
      <div className="chat-messages">
        {msgs.length === 0 ? (
          <div className="chat-empty">
            <div className="chat-empty-inner">
              <div className="chat-empty-icon">
                <RobotOutlined style={{ fontSize: 56 }} />
              </div>
              <div className="chat-empty-title">你好！我可以帮你查资料、整理资讯，试着问我：</div>
              <div className="chat-empty-chips">
                {[
                  '今天AI领域有什么最新动态？',
                  '帮我整理一份Python学习路线图',
                  '解释什么是RAG技术？',
                ].map(p => (
                  <Button
                    key={p}
                    size="small"
                    icon={<ThunderboltOutlined />}
                    onClick={() => { setInput(p); setTimeout(send, 0) }}
                  >
                    {p}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div style={{ maxWidth: 960, margin: '0 auto' }}>
            {msgs.map(m => (
              <div
                key={m.id}
                className="msg-row"
                style={{
                  justifyContent: 'flex-start',
                  flexDirection:  m.role === 'user' ? 'row-reverse' : 'row',
                }}
              >
                <div className={`msg-avatar ${m.role}`}>
                  {m.role === 'user' ? <UserOutlined /> : <RobotOutlined />}
                </div>
                <div style={{ maxWidth: '78%' }}>
                  <div className={`msg-bubble ${m.role} ${m.loading ? 'loading' : ''}`}>
                    {m.loading && !m.content ? (
                      <Spin size="small" />
                    ) : m.role === 'assistant' ? (
                      m.error ? (
                        <span style={{ color: '#ff4d4f' }}>{m.content}</span>
                      ) : (
                        <div className="msg-md">
                          <ReactMarkdown
                            components={{ a: ({ node, ...props }) => <a {...props} target="_blank" rel="noreferrer" /> }}
                          >
                            {m.content || '…'}
                          </ReactMarkdown>
                        </div>
                      )
                    ) : (
                      m.content
                    )}
                  </div>
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* input */}
      <div className="chat-input-bar">
        <Input
          value={input}
          onChange={e => setInput(e.target.value)}
          onPressEnter={send}
          disabled={loading}
          placeholder={models.length ? '输入消息后按 Enter 发送…' : '请先在左侧「模型配置」中添加模型'}
          size="large"
          suffix={
            <Button
              type="text"
              size="small"
              icon={<SendOutlined />}
              onClick={send}
              disabled={!input.trim() || loading}
              style={{ color: input.trim() ? '#1677ff' : '#d9d9d9' }}
            />
          }
        />
      </div>
    </div>
  )
}
