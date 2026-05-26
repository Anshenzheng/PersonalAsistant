import { useState } from 'react'
import ChatWindow from './components/ChatWindow'
import ConfigCenter from './components/ConfigCenter'

type Tab = 'chat' | 'config'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const styles: Record<string, any> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    background: '#0f0f1a',
    color: '#e0e0e0',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 32,
    padding: '12px 24px',
    background: '#1a1a2e',
    borderBottom: '1px solid #2a2a4a',
  },
  title: {
    fontSize: 18,
    fontWeight: 700,
    color: '#8b5cf6',
    letterSpacing: 1,
    marginRight: 40,
  },
  tab: (active: boolean) => ({
    padding: '8px 24px',
    border: 'none',
    borderRadius: 8,
    background: active ? '#8b5cf6' : 'transparent',
    color: active ? '#fff' : '#999',
    cursor: 'pointer',
    fontSize: 14,
    fontWeight: 600,
    transition: 'all 0.2s',
  }),
  body: {
    flex: 1,
    overflow: 'hidden',
  },
}

export default function App() {
  const [tab, setTab] = useState<Tab>('chat')

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <span style={styles.title}>Personal Assistant</span>
        <button style={styles.tab(tab === 'chat')} onClick={() => setTab('chat')}>
          对话
        </button>
        <button style={styles.tab(tab === 'config')} onClick={() => setTab('config')}>
          配置中心
        </button>
      </div>
      <div style={styles.body}>
        {tab === 'chat' ? <ChatWindow /> : <ConfigCenter />}
      </div>
    </div>
  )
}
