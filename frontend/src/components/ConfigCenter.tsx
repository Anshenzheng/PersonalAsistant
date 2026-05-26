import { useState } from 'react'
import ModelConfig from './ModelConfig'
import TaskConfig from './TaskConfig'

type SubTab = 'models' | 'tasks'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const styles: Record<string, any> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
  },
  subHeader: {
    display: 'flex',
    gap: 16,
    padding: '16px 24px',
    background: '#1a1a2e',
    borderBottom: '1px solid #2a2a4a',
  },
  subTab: (active: boolean) => ({
    padding: '8px 20px',
    borderRadius: 8,
    border: 'none',
    background: active ? '#8b5cf6' : 'transparent',
    color: active ? '#fff' : '#999',
    cursor: 'pointer',
    fontWeight: 600,
    fontSize: 14,
  }),
  body: {
    flex: 1,
    overflowY: 'auto',
    padding: '20px 24px',
  },
}

export default function ConfigCenter() {
  const [subTab, setSubTab] = useState<SubTab>('models')

  return (
    <div style={styles.container}>
      <div style={styles.subHeader}>
        <button style={styles.subTab(subTab === 'models')} onClick={() => setSubTab('models')}>
          模型配置
        </button>
        <button style={styles.subTab(subTab === 'tasks')} onClick={() => setSubTab('tasks')}>
          任务配置
        </button>
      </div>
      <div style={styles.body}>
        {subTab === 'models' ? <ModelConfig /> : <TaskConfig />}
      </div>
    </div>
  )
}