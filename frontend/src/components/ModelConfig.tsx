import { useState, useEffect } from 'react';
import { Button, Form, Input, InputNumber, Switch, Modal, Space, Tag, Popconfirm, message } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, RobotOutlined, CheckCircleOutlined } from '@ant-design/icons';
import type { ModelConfig as ModelConfigType } from '../types';
import * as api from '../services/api';

export default function ModelConfig() {
  const [models, setModels] = useState<ModelConfigType[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingModel, setEditingModel] = useState<ModelConfigType | null>(null);
  const [form] = Form.useForm();

  const load = async () => {
    try {
      setModels(await api.getModels());
    } catch {}
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEditingModel(null);
    form.resetFields();
    form.setFieldsValue({
      name: '',
      provider: 'deepseek',
      model: 'deepseek-chat',
      api_key: '',
      base_url: 'https://api.deepseek.com',
      temperature: 0.7,
      max_tokens: 4096,
      is_default: models.length === 0,
    });
    setModalOpen(true);
  };

  const openEdit = (m: ModelConfigType) => {
    setEditingModel(m);
    form.setFieldsValue(m);
    setModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      if (editingModel) {
        await api.updateModel(editingModel.id, values);
        message.success('模型已更新');
      } else {
        await api.createModel(values);
        message.success('模型已添加');
      }
      setModalOpen(false);
      load();
    } catch {}
  };

  const handleDelete = async (id: string) => {
    await api.deleteModel(id);
    message.success('模型已删除');
    load();
  };

  return (
    <div className="config-page">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h2 style={{ margin: 0 }}>模型配置中心</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          添加模型
        </Button>
      </div>

      {models.length === 0 && (
        <div className="empty-state">
          <RobotOutlined />
          <p>暂无模型配置</p>
          <p style={{ fontSize: 13 }}>点击「添加模型」配置你的第一个 AI 模型</p>
        </div>
      )}

      {models.map((m) => (
        <div className="config-card" key={m.id}>
          <div className="config-card-header">
            <div className="config-card-title">
              <RobotOutlined style={{ color: '#6c5ce7' }} />
              {m.name}
              {m.is_default && (
                <Tag color="purple" icon={<CheckCircleOutlined />} style={{ marginLeft: 4 }}>
                  默认
                </Tag>
              )}
            </div>
            <Space>
              <Button size="small" type="text" icon={<EditOutlined />} onClick={() => openEdit(m)} />
              <Popconfirm title="确定删除该模型？" onConfirm={() => handleDelete(m.id)} okText="删除" cancelText="取消">
                <Button size="small" type="text" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            </Space>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 24px', fontSize: 13, color: '#a6adc8' }}>
            <div>Provider: <span style={{ color: '#cdd6f4' }}>{m.provider}</span></div>
            <div>Model: <span style={{ color: '#cdd6f4' }}>{m.model}</span></div>
            <div>Base URL: <span style={{ color: '#cdd6f4' }}>{m.base_url}</span></div>
            <div>API Key: <span style={{ color: '#cdd6f4' }}>{m.api_key ? '••••••' + m.api_key.slice(-4) : '未设置'}</span></div>
            <div>Temperature: <span style={{ color: '#cdd6f4' }}>{m.temperature}</span></div>
            <div>Max Tokens: <span style={{ color: '#cdd6f4' }}>{m.max_tokens}</span></div>
          </div>
        </div>
      ))}

      <Modal
        title={editingModel ? '编辑模型' : '添加模型'}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => setModalOpen(false)}
        okText="保存"
        cancelText="取消"
        width={520}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="name" label="名称" rules={[{ required: true, message: '请输入名称' }]}>
            <Input placeholder="例: DeepSeek Chat" />
          </Form.Item>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
            <Form.Item name="provider" label="Provider" rules={[{ required: true }]}>
              <Input placeholder="deepseek" />
            </Form.Item>
            <Form.Item name="model" label="模型标识" rules={[{ required: true }]}>
              <Input placeholder="deepseek-chat" />
            </Form.Item>
          </div>
          <Form.Item name="base_url" label="API Base URL" rules={[{ required: true }]}>
            <Input placeholder="https://api.deepseek.com" />
          </Form.Item>
          <Form.Item name="api_key" label="API Key" rules={[{ required: true, message: '请输入 API Key' }]}>
            <Input.Password placeholder="sk-..." />
          </Form.Item>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
            <Form.Item name="temperature" label="Temperature">
              <InputNumber min={0} max={2} step={0.1} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="max_tokens" label="Max Tokens">
              <InputNumber min={1} max={128000} step={256} style={{ width: '100%' }} />
            </Form.Item>
          </div>
          <Form.Item name="is_default" label="设为默认模型" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
