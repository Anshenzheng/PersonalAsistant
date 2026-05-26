import { useState, useEffect } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { fetchTasks, fetchModels, createTask, updateTask, deleteTask, setTaskStatus, runTaskNow, fetchResults } from '../services/api'

const scheduleTypes = [
  { value: 'daily', label: '每天' },
  { value: 'interval', label: '间隔(分钟)' },
  { value: 'weekly', label: '每周' },
  { value: 'once', label: '单次' },
]

const emptyTask = {
  name: '',
  query: '',
  schedule_type: 'daily',
  schedule_expr: '09:00',
  status: 'active',
  model_id: '',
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
  fieldFull: { display: 'flex', flexDirection: 'column' as const, gap: 4, gridColumn: '1 / -1' },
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
  select: {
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
  statusBadge: (active: boolean) => ({
    display: 'inline-block',
    padding: '2px 10px',
    borderRadius: 20,
    fontSize: 11,
    fontWeight: 600,
    background: active ? '#065f46' : '#7f1d1d',
    color: active ? '#6ee7b7' : '#fca5a5',
    marginLeft: 8,
  }),
  resultCard: {
    background: '#12121e',
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
    border: '1px solid #2a2a4a',
  },
}

export default function TaskConfig() {
  const [tasks, setTasks] = useState<any[]>([])
  const [models, setModels] = useState<any[]>([])
  const [results, setResults] = useState<any[]>([])
  const [form, setForm] = useState({ ...emptyTask })
  const [editingId, setEditingId] = useState<string | null>(null)
  const [expandedTask, setExpandedTask] = useState<string | null>(null)

  const load = async () => {
    setTasks(await fetchTasks())
    setModels(await fetchModels())
    setResults(await fetchResults(30))
  }
  useEffect(() => { load() }, [])

  const set = (k: string, v: any) => setForm(prev => ({ ...prev, [k]: v }))

  const handleSave = async () => {
    if (!form.name || !form.query) return
    try {
      if (editingId) {
        await updateTask(editingId, form)
      } else {
        await createTask(form)
      }
      setForm({ ...emptyTask })
      setEditingId(null)
      load()
    } catch (e) {
      alert('操作失败: ' + (e as Error).message)
    }
  }

  const handleEdit = (t: any) => {
    setForm({ ...t })
    setEditingId(t.id)
  }

  const handleDelete = async (id: string) => {
    if (!confirm('确认删除该任务？')) return
    await deleteTask(id)
    load()
  }

  const handleCancel = () => {
    setForm({ ...emptyTask })
    setEditingId(null)
  }

  const toggleStatus = async (t: any) => {
    const newStatus = t.status === 'active' ? 'paused' : 'active'
    await setTaskStatus(t.id, newStatus)
    load()
  }

  const handleRunNow = async (id: string) => {
    await runTaskNow(id)
    setTimeout(load, 3000)
  }

  const getTaskResults = (taskId: string) => results.filter((r: any) => r.task_id === taskId)

  const scheduleHint = (type: string) => {
    switch (type) {
      case 'daily': return '格式: HH:MM (如 09:00)'
      case 'interval': return '分钟数 (如 30)'
      case 'weekly': return '星期 时间 (如 monday 09:00)'
      case 'once': return 'YYYY-MM-DD HH:MM (如 2026-06-01 09:00)'
      default: return ''
    }
  }

  return (
    <div>
      <div style={styles.section}>
        <div style={styles.heading}>{editingId ? '编辑任务' : '添加任务'}</div>
        <div style={styles.card}>
          <div style={styles.formGrid}>
            <div style={styles.field}>
              <label style={styles.label}>任务名称</label>
              <input style={styles.input} value={form.name} onChange={e => set('name', e.target.value)} placeholder="每日AI新闻" />
            </div>
            <div style={styles.field}>
              <label style={styles.label}>使用模型</label>
              <select style={styles.select} value={form.model_id} onChange={e => set('model_id', e.target.value)}>
                <option value="">默认模型</option>
                {models.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <div style={styles.fieldFull}>
              <label style={styles.label}>搜索关键词</label>
              <input style={styles.input} value={form.query} onChange={e => set('query', e.target.value)} placeholder="AI新闻 最新进展" />
            </div>
            <div style={styles.field}>
              <label style={styles.label}>调度类型</label>
              <select style={styles.select} value={form.schedule_type} onChange={e => set('schedule_type', e.target.value)}>
                {scheduleTypes.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
            <div style={styles.field}>
              <label style={styles.label}>调度表达式 <span style={{ fontSize: 11, color: '#666' }}>{scheduleHint(form.schedule_type)}</span></label>
              <input style={styles.input} value={form.schedule_expr} onChange={e => set('schedule_expr', e.target.value)} placeholder="09:00" />
            </div>
          </div>
          <div style={styles.btnGroup}>
            <button style={styles.btn(true)} onClick={handleSave}>{editingId ? '更新' : '添加'}</button>
            {editingId && <button style={styles.btn(false)} onClick={handleCancel}>取消</button>}
          </div>
        </div>
      </div>

      <div style={styles.section}>
        <div style={styles.heading}>任务列表</div>
        {tasks.length === 0 && <div style={{ color: '#666', fontSize: 13 }}>暂无任务。</div>}
        {tasks.map(t => (
          <div key={t.id} style={styles.card}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' as const, gap: 8 }}>
              <div>
                <strong style={{ color: '#e0e0e0' }}>{t.name}</strong>
                <span style={styles.statusBadge(t.status === 'active')}>{t.status === 'active' ? '运行中' : '已暂停'}</span>
                <span style={{ fontSize: 12, color: '#888', marginLeft: 8 }}>{t.schedule_type} | {t.schedule_expr}</span>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' as const }}>
                <button style={styles.btn(false)} onClick={() => toggleStatus(t)}>{t.status === 'active' ? '暂停' : '恢复'}</button>
                <button style={styles.btn(true)} onClick={() => handleRunNow(t.id)}>立即执行</button>
                <button style={styles.btn(false)} onClick={() => handleEdit(t)}>编辑</button>
                <button style={styles.dangerBtn} onClick={() => handleDelete(t.id)}>删除</button>
                <button style={styles.btn(false)} onClick={() => setExpandedTask(expandedTask === t.id ? null : t.id)}>
                  {expandedTask === t.id ? '收起结果' : '查看结果'}
                </button>
              </div>
            </div>
            <div style={{ fontSize: 12, color: '#666', marginTop: 6 }}>
              关键词: {t.query} {t.last_run && `| 上次执行: ${t.last_run.slice(5, 16)}`}
            </div>
            {expandedTask === t.id && (
              <div style={{ marginTop: 12 }}>
                {getTaskResults(t.id).length === 0 && <div style={{ color: '#666', fontSize: 12 }}>暂无执行结果</div>}
                {getTaskResults(t.id).slice(-3).reverse().map((r: any, i: number) => (
                  <div key={i} style={styles.resultCard}>
                    <div style={{ fontSize: 12, color: '#888', marginBottom: 6 }}>{r.run_at?.slice(0, 16)}</div>
                    <div className="markdown-body">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{r.summary || r.raw_search}</ReactMarkdown>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
