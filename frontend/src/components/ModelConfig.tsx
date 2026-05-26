import { useState, useEffect } from 'react'
import { fetchModels, createModel, updateModel, deleteModel } from '../services/api'

const emptyModel = {
  name: '',
  provider: 'deepseek',
  api_key: '',
  api_base: 'https://api.deepseek.com',
  model_name: 'deepseek-chat',
  is_default: false,
  max_tokens: 4096,
  temperature: 0.7,
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const styles: Record<string, any> = {
  section: { marginBottom: 24 },
  heading: { fontSize: 16, fontWeight: 700, color: '#8b5cf6', marginBottom: 12 },
  card: {
    background: '#1e1e36',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    border: '1px solid #2a2a4a',
  },
  formGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 12,
  },
  field: { display: 'flex', flexDirection: 'column' as const, gap: 4 },
  label: { fontSize: 12, color: '#888', fontWeight: 600 },
  input: {
    padding: '8px 12px',
    borderRadius: 8,
    border: '1px solid #3a3a5a',
    background: '#12121e',
    color: '#e0e0e0',
    fontSize: 14,
    outline: 'none',
  },
  btnGroup: { display: 'flex', gap: 8, marginTop: 12 },
  btn: (primary: boolean) => ({
    padding: '6px 16px',
    borderRadius: 8,
    border: 'none',
    background: primary ? '#8b5cf6' : '#333',
    color: primary ? '#fff' : '#ccc',
    cursor: 'pointer',
    fontSize: 13,
    fontWeight: 600,
  }),
  dangerBtn: {
    padding: '6px 16px',
    borderRadius: 8,
    border: 'none',
    background: '#dc2626',
    color: '#fff',
    cursor: 'pointer',
    fontSize: 13,
    fontWeight: 600,
  },
  tag: { fontSize: 11, color: '#8b5cf6', marginLeft: 8 },
}

export default function ModelConfig() {
  const [models, setModels] = useState<any[]>([])
  const [form, setForm] = useState({ ...emptyModel })
  const [editingId, setEditingId] = useState<string | null>(null)

  const load = () => fetchModels().then(setModels)
  useEffect(() => { load() }, [])

  const set = (k: string, v: any) => setForm(prev => ({ ...prev, [k]: v }))

  const handleSave = async () => {
    if (!form.name || !form.api_key) return
    const payload = {
      name: form.name,
      provider: form.provider,
      api_key: form.api_key,
      api_base: form.api_base,
      model_name: form.model_name,
      is_default: form.is_default,
      max_tokens: form.max_tokens,
      temperature: form.temperature,
    }
    try {
      if (editingId) {
        await updateModel(editingId, payload)
      } else {
        await createModel(payload)
      }
      setForm({ ...emptyModel })
      setEditingId(null)
      load()
    } catch (e) {
      alert('操作失败: ' + (e as Error).message)
    }
  }

  const handleEdit = (m: any) => {
    setForm({ ...m })
    setEditingId(m.id)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('确认删除该模型？')) return
    await deleteModel(id)
    load()
  }

  const handleCancel = () => {
    setForm({ ...emptyModel })
    setEditingId(null)
  }

  return (
    <div>
      <div style={styles.section}>
        <div style={styles.heading}>{editingId ? '编辑模型' : '添加模型'}</div>
        <div style={styles.card}>
          <div style={styles.formGrid}>
            <div style={styles.field}>
              <label style={styles.label}>名称</label>
              <input style={styles.input} value={form.name} onChange={e => set('name', e.target.value)} placeholder="DeepSeek" />
            </div>
            <div style={styles.field}>
              <label style={styles.label}>Provider</label>
              <input style={styles.input} value={form.provider} onChange={e => set('provider', e.target.value)} />
            </div>
            <div style={styles.field}>
              <label style={styles.label}>API Key</label>
              <input style={styles.input} type="password" value={form.api_key} onChange={e => set('api_key', e.target.value)} placeholder="sk-..." />
            </div>
            <div style={styles.field}>
              <label style={styles.label}>API Base URL</label>
              <input style={styles.input} value={form.api_base} onChange={e => set('api_base', e.target.value)} />
            </div>
            <div style={styles.field}>
              <label style={styles.label}>模型名称</label>
              <input style={styles.input} value={form.model_name} onChange={e => set('model_name', e.target.value)} />
            </div>
            <div style={styles.field}>
              <label style={styles.label}>Max Tokens</label>
              <input style={styles.input} type="number" value={form.max_tokens} onChange={e => set('max_tokens', Number(e.target.value))} />
            </div>
            <div style={styles.field}>
              <label style={styles.label}>Temperature</label>
              <input style={styles.input} type="number" step="0.1" value={form.temperature} onChange={e => set('temperature', Number(e.target.value))} />
            </div>
            <div style={{ ...styles.field, justifyContent: 'flex-end' }}>
              <label style={styles.label}>
                <input type="checkbox" checked={form.is_default} onChange={e => set('is_default', e.target.checked)} style={{ marginRight: 6 }} />
                设为默认
              </label>
            </div>
          </div>
          <div style={styles.btnGroup}>
            <button style={styles.btn(true)} onClick={handleSave}>{editingId ? '更新' : '添加'}</button>
            {editingId && <button style={styles.btn(false)} onClick={handleCancel}>取消</button>}
          </div>
        </div>
      </div>

      <div style={styles.section}>
        <div style={styles.heading}>已配置模型</div>
        {models.length === 0 && <div style={{ color: '#666', fontSize: 13 }}>暂无模型，请先添加。</div>}
        {models.map(m => (
          <div key={m.id} style={styles.card}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <strong style={{ color: '#e0e0e0' }}>{m.name}</strong>
                {m.is_default && <span style={styles.tag}>默认</span>}
                <span style={{ fontSize: 12, color: '#888', marginLeft: 12 }}>{m.model_name}</span>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button style={styles.btn(false)} onClick={() => handleEdit(m)}>编辑</button>
                <button style={styles.dangerBtn} onClick={() => handleDelete(m.id)}>删除</button>
              </div>
            </div>
            <div style={{ fontSize: 12, color: '#666', marginTop: 6 }}>
              {m.api_base} | max_tokens: {m.max_tokens} | temp: {m.temperature}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
