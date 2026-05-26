import { useState, useEffect, useRef } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { sendChat, fetchModels, fetchResults } from '../services/api'

interface Message {
  role: 'user' | 'assistant'
  content: string
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const styles: Record<string, any> = {
  wrapper: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
  },
  messages: {
    flex: 1,
    overflowY: 'auto',
    padding: '20px 24px',
  },
  msgRow: (isUser: boolean) => ({
    display: 'flex',
    justifyContent: isUser ? 'flex-end' : 'flex-start',
    marginBottom: 16,
  }),
  msgBubble: (isUser: boolean) => ({
    maxWidth: '72%',
    padding: '12px 16px',
    borderRadius: isUser ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
    background: isUser ? '#8b5cf6' : '#1e1e36',
    color: '#e0e0e0',
    fontSize: 14,
    lineHeight: 1.7,
    wordBreak: 'break-word' as const,
  }),
  mdContent: {
    // markdown inside bubble
  },
  inputBar: {
    display: 'flex',
    gap: 12,
    padding: '16px 24px',
    borderTop: '1px solid #2a2a4a',
    background: '#1a1a2e',
  },
  input: {
    flex: 1,
    padding: '10px 16px',
    borderRadius: 12,
    border: '1px solid #3a3a5a',
    background: '#12121e',
    color: '#e0e0e0',
    fontSize: 14,
    outline: 'none',
  },
  sendBtn: {
    padding: '10px 24px',
    borderRadius: 12,
    border: 'none',
    background: '#8b5cf6',
    color: '#fff',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: 14,
  },
  modelSelect: {
    padding: '8px 12px',
    borderRadius: 8,
    border: '1px solid #3a3a5a',
    background: '#12121e',
    color: '#e0e0e0',
    fontSize: 13,
    outline: 'none',
  },
  resultsBanner: {
    padding: '8px 24px',
    background: '#1a1a2e',
    borderBottom: '1px solid #2a2a4a',
    fontSize: 12,
    color: '#888',
  },
}

export default function ChatWindow() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [models, setModels] = useState<any[]>([])
  const [selectedModel, setSelectedModel] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<any[]>([])
  const msgEnd = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetchModels().then(setModels)
    fetchResults(10).then(setResults)
  }, [])

  useEffect(() => {
    msgEnd.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = async () => {
    if (!input.trim() || loading) return
    const userMsg: Message = { role: 'user', content: input }
    const newMsgs = [...messages, userMsg]
    setMessages(newMsgs)
    setInput('')
    setLoading(true)
    try {
      const res = await sendChat(
        newMsgs.map(m => ({ role: m.role, content: m.content })),
        selectedModel || undefined,  // 空字符串 -> undefined -> 不传 model_id
      )
      setMessages([...newMsgs, { role: 'assistant', content: res.reply || '无响应' }])
    } catch {
      setMessages([...newMsgs, { role: 'assistant', content: '请求失败，请检查后端是否启动。' }])
    }
    setLoading(false)
  }

  const showResult = (r: any) => {
    setMessages(prev => [
      ...prev,
      { role: 'assistant', content: `## 📋 任务: ${r.task_name}\n\n${r.summary}` },
    ])
  }

  return (
    <div style={styles.wrapper}>
      {results.length > 0 && (
        <div style={styles.resultsBanner}>
          📬 近期任务结果：
          {results.slice(-3).reverse().map((r, i) => (
            <span key={i} style={{ marginLeft: 12, cursor: 'pointer', color: '#8b5cf6' }} onClick={() => showResult(r)}>
              {r.task_name} ({r.run_at?.slice(5, 16)})
            </span>
          ))}
        </div>
      )}
      <div style={styles.messages}>
        {messages.map((m, i) => (
          <div key={i} style={styles.msgRow(m.role === 'user')}>
            <div style={styles.msgBubble(m.role === 'user')}>
              <div className="markdown-body" style={styles.mdContent}>
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
              </div>
            </div>
          </div>
        ))}
        {loading && (
          <div style={styles.msgRow(false)}>
            <div style={styles.msgBubble(false)}>
              <span>思考中...</span>
            </div>
          </div>
        )}
        <div ref={msgEnd} />
      </div>
      <div style={styles.inputBar}>
        <select style={styles.modelSelect} value={selectedModel} onChange={e => setSelectedModel(e.target.value)}>
          <option value="">默认模型</option>
          {models.map(m => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>
        <input
          style={styles.input}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSend()}
          placeholder="输入消息..."
        />
        <button style={styles.sendBtn} onClick={handleSend} disabled={loading}>发送</button>
      </div>
    </div>
  )
}
