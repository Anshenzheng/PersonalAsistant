import React, { useState, useEffect } from 'react'
import {
  Table, Button, Modal, Form, Input, InputNumber, Switch,
  message, Popconfirm, Tag, Space, Row, Col,
} from 'antd'
import { PlusOutlined, CheckCircleFilled, StarFilled } from '@ant-design/icons'

const API = ''

const emptyForm = {
  name: '', api_key: '', base_url: 'https://api.deepseek.com',
  model_name: 'deepseek-chat', system_prompt: '', temperature: 0.7,
  max_tokens: 4096, active: false,
}

export default function ModelConfig() {
  const [models, setModels]     = useState([])
  const [activeId, setActiveId] = useState(null)
  const [open, setOpen]         = useState(false)
  const [editId, setEditId]     = useState(null)
  const [form]                  = Form.useForm()
  const [testing, setTesting]   = useState(false)
  const [loading, setLoading]   = useState(false)

  const load = async () => {
    try {
      const r = await fetch(`${API}/api/models`)
      const d = await r.json()
      setModels(d.models ?? [])
      setActiveId(d.active_model_id ?? null)
    } catch { message.error('加载模型列表失败') }
  }

  useEffect(() => { load() }, [])

  const openCreate = () => {
    setEditId(null)
    form.resetFields()
    form.setFieldsValue(emptyForm)
    setOpen(true)
  }

  const openEdit = row => {
    setEditId(row.model_id)
    form.setFieldsValue(row)
    setOpen(true)
  }

  const doSave = async () => {
    try {
      const data = await form.validateFields()
      setLoading(true)
      if (editId) {
        await fetch(`${API}/api/models/${editId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        })
        message.success('模型已更新')
      } else {
        await fetch(`${API}/api/models`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        })
        message.success('模型已创建')
      }
      setOpen(false)
      await load()
    } catch (e) {
      if (e.status) message.error('操作失败')
    } finally { setLoading(false) }
  }

  const doDelete = async id => {
    await fetch(`${API}/api/models/${id}`, { method: 'DELETE' })
    message.success('已删除')
    await load()
  }

  const doActivate = async id => {
    await fetch(`${API}/api/models/${id}/activate`, { method: 'POST' })
    message.success('已设为默认模型')
    await load()
  }

  const doTest = async () => {
    try {
      const data = await form.validateFields()
      setTesting(true)
      const r = await fetch(`${API}/api/models/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      const d = await r.json()
      d.success
        ? message.success('✅ 连接成功')
        : message.error(`连接失败：${d.error}`)
    } catch { /* validation error */ }
    finally { setTesting(false) }
  }

  const columns = [
    {
      title: '名称', dataIndex: 'name', width: 160,
      render: (t, row) => (
        <span>
          {t}
          {row.model_id === activeId && (
            <StarFilled style={{ color: '#faad14', fontSize: 12, marginLeft: 6 }} />
          )}
        </span>
      ),
    },
    { title: 'Base URL',  dataIndex: 'base_url',   width: 260 },
    { title: '模型',      dataIndex: 'model_name', width: 180 },
    {
      title: '温度', dataIndex: 'temperature', width: 70,
      render: v => <Tag>{v}</Tag>,
    },
    {
      title: '默认', dataIndex: 'active', width: 90,
      render: (v, row) => v
        ? <Tag icon={<CheckCircleFilled />} color="success">默认</Tag>
        : <Button size="small" type="link" onClick={() => doActivate(row.model_id)}>
            设为默认
          </Button>,
    },
    {
      title: '操作', key: 'actions', width: 140,
      render: (_, row) => (
        <Space>
          <Button size="small" type="link" onClick={() => openEdit(row)}>编辑</Button>
          <Popconfirm title="确定删除此模型？" onConfirm={() => doDelete(row.model_id)}>
            <Button size="small" type="link" danger>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div className="config-page">
      <div className="config-header">
        <h2>模型配置</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          添加模型
        </Button>
      </div>

      <Table
        columns={columns}
        dataSource={models}
        rowKey="model_id"
        pagination={false}
        locale={{ emptyText: <div style={{ padding: '40px 0', color: '#bfbfbf' }}>
          暂无模型，点击右上角「添加模型」开始配置 DeepSeek 或其他模型
        </div> }}
      />

      <Modal
        title={editId ? '编辑模型' : '添加模型'}
        open={open}
        onCancel={() => setOpen(false)}
        width={640}
        footer={[
          <Button key="test" onClick={doTest} loading={testing}>测试连接</Button>,
          <Button key="cancel" onClick={() => setOpen(false)}>取消</Button>,
          <Button key="save" type="primary" onClick={doSave} loading={loading}>保存</Button>,
        ]}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="name" label="名称" rules={[{ required: true, message: '必填' }]}>
                <Input placeholder="如：DeepSeek V3" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="model_name" label="模型名称" rules={[{ required: true }]}>
                <Input placeholder="如：deepseek-chat" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="api_key" label="API Key" rules={[{ required: true, message: '必填' }]}>
                <Input.Password placeholder="sk-..." />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="base_url" label="Base URL" rules={[{ required: true }]}>
                <Input placeholder="https://api.deepseek.com" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="temperature" label="Temperature">
                <InputNumber min={0} max={2} step={0.1} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="max_tokens" label="Max Tokens">
                <InputNumber min={256} max={131072} step={256} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="system_prompt" label="System Prompt">
            <Input.TextArea rows={3} placeholder="你是一个有用的AI助手…" />
          </Form.Item>

          <Form.Item name="active" label="设为默认模型" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
