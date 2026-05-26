import React, { useState, useEffect } from 'react'
import {
  Table, Button, Modal, Form, Input, Select, InputNumber, Switch,
  Popconfirm, Tag, Space, message, Tooltip, Typography, Badge, Tabs,
} from 'antd'
import {
  PlusOutlined, PlayCircleOutlined, PauseCircleOutlined,
  ThunderboltOutlined, HistoryOutlined,
} from '@ant-design/icons'
import ReactMarkdown from 'react-markdown'

const { Paragraph } = Typography

const API = ''

const SCHEDULE_LABELS = {
  daily:           '每天',
  weekly:          '每周',
  interval_hours:  '每隔 N 小时',
  interval_minutes:'每隔 N 分钟',
}

const emptyTask = {
  name: '', search_keywords: [], schedule_type: 'daily',
  cron_hour: 9, cron_minute: 0, cron_weekday: 0,
  system_prompt: '请帮我整理以下主题的最新资讯，要求条理清晰，使用markdown格式。',
  active: true,
}

export default function TaskConfig() {
  const [tasks, setTasks]     = useState([])
  const [open, setOpen]       = useState(false)
  const [editId, setEditId]   = useState(null)
  const [executing, setExec]  = useState(null)
  const [histOpen, setHO]     = useState(false)
  const [history, setHistory] = useState([])
  const [form]                = Form.useForm()
  const [loading, setLoading] = useState(false)
  const [schedType, setSched] = useState('daily')

  const load = async () => {
    try {
      const r = await fetch(`${API}/api/tasks`)
      const d = await r.json()
      setTasks(d.tasks ?? [])
    } catch { message.error('加载任务失败') }
  }
  useEffect(() => { load() }, [])

  const openCreate = () => {
    setEditId(null)
    form.resetFields()
    form.setFieldsValue(emptyTask)
    setSched('daily')
    setOpen(true)
  }

  const openEdit = row => {
    setEditId(row.task_id)
    form.setFieldsValue(row)
    setSched(row.schedule_type ?? 'daily')
    setOpen(true)
  }

  const doSave = async () => {
    try {
      const data = await form.validateFields()
      setLoading(true)
      if (editId) {
        await fetch(`${API}/api/tasks/${editId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        })
        message.success('任务已更新')
      } else {
        await fetch(`${API}/api/tasks`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        })
        message.success('任务已创建')
      }
      setOpen(false)
      await load()
    } catch (e) {
      if (e.status) message.error('操作失败')
    } finally { setLoading(false) }
  }

  const doDelete = async id => {
    await fetch(`${API}/api/tasks/${id}`, { method: 'DELETE' })
    message.success('已删除')
    await load()
  }

  const doPause  = async id => { await fetch(`${API}/api/tasks/${id}/pause`,  { method: 'POST' }); await load() }
  const doResume = async id => { await fetch(`${API}/api/tasks/${id}/resume`, { method: 'POST' }); await load() }

  const doExecute = async id => {
    setExec(id)
    try {
      const r = await fetch(`${API}/api/tasks/${id}/execute`, { method: 'POST' })
      const d = await r.json()
      // show result in a modal with markdown rendering
      Modal.info({
        title: '执行结果',
        width: 780,
        content: (
          <div
            className="msg-md"
            style={{ maxHeight: '60vh', overflowY: 'auto', fontSize: 13, lineHeight: 1.8, marginTop: 12 }}
          >
            <ReactMarkdown>{d.result ?? '（空结果）'}</ReactMarkdown>
          </div>
        ),
      })
      message.success('执行完成')
      await load()
    } catch { message.error('执行失败') }
    finally { setExec(null) }
  }

  const showHistory = async id => {
    const r = await fetch(`${API}/api/tasks/${id}/history`)
    const d = await r.json()
    setHistory(d.history ?? [])
    setHO(true)
  }

  const columns = [
    { title: '名称', dataIndex: 'name', width: 150 },
    {
      title: '搜索关键词', dataIndex: 'search_keywords', width: 200,
      render: v => <Space wrap size={4}>{(v ?? []).map((k, i) => <Tag key={i}>{k}</Tag>)}</Space>,
    },
    {
      title: '调度方式', key: 'schedule', width: 140,
      render: (_, row) => {
        const t = row.schedule_type
        if (t === 'interval_hours' || t === 'interval_minutes') {
          return <Tag color="geekblue">{SCHEDULE_LABELS[t]}：{row.cron_hour}</Tag>
        }
        const wd = ['一','二','三','四','五','六','日'][row.cron_weekday ?? 0] ?? '?'
        return (
          <Tag color="blue">
            {t === 'weekly' ? `每周${wd}` : '每天'}
            {' '}{row.cron_hour ?? 9}:{String(row.cron_minute ?? 0).padStart(2, '0')}
          </Tag>
        )
      },
    },
    {
      title: '状态', dataIndex: 'active', width: 90,
      render: v => v
        ? <Badge status="success" text="运行中" />
        : <Badge status="default" text="已暂停" />,
    },
    {
      title: '上次运行', dataIndex: 'last_run', width: 155,
      render: v => v
        ? <Typography.Text type="secondary" style={{ fontSize: 12 }}>{v}</Typography.Text>
        : <Tag>未运行</Tag>,
    },
    {
      title: '操作', key: 'actions', width: 280,
      render: (_, row) => (
        <Space size="small">
          <Tooltip title="立即执行">
            <Button
              size="small"
              type="text"
              icon={<ThunderboltOutlined />}
              loading={executing === row.task_id}
              onClick={() => doExecute(row.task_id)}
            />
          </Tooltip>
          {row.active
            ? <Tooltip title="暂停">
                <Button size="small" type="text" icon={<PauseCircleOutlined />} onClick={() => doPause(row.task_id)} />
              </Tooltip>
            : <Tooltip title="恢复">
                <Button size="small" type="text" icon={<PlayCircleOutlined />} onClick={() => doResume(row.task_id)} />
              </Tooltip>
          }
          <Tooltip title="执行历史">
            <Button size="small" type="text" icon={<HistoryOutlined />} onClick={() => showHistory(row.task_id)} />
          </Tooltip>
          <Button size="small" type="link" onClick={() => openEdit(row)}>编辑</Button>
          <Popconfirm title="确定删除此任务？" onConfirm={() => doDelete(row.task_id)}>
            <Button size="small" type="link" danger>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div className="config-page">
      <div className="config-header">
        <h2>任务配置</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          添加定时任务
        </Button>
      </div>

      <Table
        columns={columns}
        dataSource={tasks}
        rowKey="task_id"
        pagination={false}
        scroll={{ x: 1040 }}
        locale={{ emptyText: <div style={{ padding: '40px 0', color: '#bfbfbf' }}>
          暂无定时任务，点击右上角添加后系统将按计划自动执行
        </div> }}
      />

      {/* create / edit modal */}
      <Modal
        title={editId ? '编辑任务' : '添加定时搜集任务'}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={doSave}
        confirmLoading={loading}
        width={560}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="任务名称" rules={[{ required: true, message: '必填' }]}>
            <Input placeholder="如：每日AI新闻" />
          </Form.Item>

          <Form.Item
            name="search_keywords"
            label="搜索关键词"
            tooltip="输入关键词后按回车、逗号或空格分隔"
            rules={[{ required: true, message: '必填' }]}
          >
            <Select
              mode="tags"
              placeholder="如：AI新闻, 科技动态, 大模型"
              tokenSeparators={[',', '，', '、', ' ']}
            />
          </Form.Item>

          <Form.Item name="schedule_type" label="调度类型" rules={[{ required: true }]}>
            <Select
              value={schedType}
              onChange={v => { setSched(v); form.setFieldValue('schedule_type', v) }}
              options={[
                { label: '每天',        value: 'daily' },
                { label: '每周',        value: 'weekly' },
                { label: '每隔 N 小时', value: 'interval_hours' },
                { label: '每隔 N 分钟', value: 'interval_minutes' },
              ]}
            />
          </Form.Item>

          {schedType === 'weekly' && (
            <Form.Item name="cron_weekday" label="星期几">
              <Select
                options={[
                  { label: '周一', value: 0 }, { label: '周二', value: 1 },
                  { label: '周三', value: 2 }, { label: '周四', value: 3 },
                  { label: '周五', value: 4 }, { label: '周六', value: 5 },
                  { label: '周日', value: 6 },
                ]}
              />
            </Form.Item>
          )}

          {(schedType === 'daily' || schedType === 'weekly') && (
            <Space size={16}>
              <Form.Item name="cron_hour" label="时" style={{ width: 110 }}>
                <InputNumber min={0} max={23} style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item name="cron_minute" label="分" style={{ width: 110 }}>
                <InputNumber min={0} max={59} style={{ width: '100%' }} />
              </Form.Item>
            </Space>
          )}

          {(schedType === 'interval_hours' || schedType === 'interval_minutes') && (
            <Form.Item
              name="cron_hour"
              label={schedType === 'interval_hours' ? '间隔小时数' : '间隔分钟数'}
            >
              <InputNumber min={1} max={1440} style={{ width: 200 }} />
            </Form.Item>
          )}

          <Form.Item name="system_prompt" label="系统提示词">
            <Input.TextArea rows={2} />
          </Form.Item>

          <Form.Item name="active" label="启用定时调度" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      {/* history modal */}
      <Modal
        title="执行历史"
        open={histOpen}
        onCancel={() => setHO(false)}
        footer={null}
        width={780}
      >
        {history.length === 0
          ? <div style={{ padding: 40, textAlign: 'center', color: '#bfbfbf' }}>暂无历史记录</div>
          : (
            <Tabs
              items={history.map((h, i) => ({
                key: String(i),
                label: h.time,
                children: (
                  <div
                    className="msg-md"
                    style={{ maxHeight: '55vh', overflowY: 'auto', fontSize: 13, lineHeight: 1.8 }}
                  >
                    <ReactMarkdown>{h.result ?? '（执行失败）'}</ReactMarkdown>
                  </div>
                ),
              }))}
            />
          )
        }
      </Modal>
    </div>
  )
}
