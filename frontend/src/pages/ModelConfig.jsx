import React, { useState, useEffect } from 'react';
import {
  Card, Button, Modal, Form, Input, Switch, message, Popconfirm,
  Tag, Space, Empty, Row, Col, Tooltip,
} from 'antd';
import {
  PlusOutlined, EditOutlined, DeleteOutlined,
  StarOutlined, StarFilled, ApiOutlined, CheckCircleOutlined,
} from '@ant-design/icons';
import { getModels, addModel, updateModel, deleteModel, setDefaultModel } from '../services/api';

const PROVIDER_PRESETS = {
  deepseek: { name: 'DeepSeek', api_base: 'https://api.deepseek.com/v1', model_name: 'deepseek-chat' },
  openai: { name: 'OpenAI', api_base: 'https://api.openai.com/v1', model_name: 'gpt-4o' },
  custom: { name: '自定义', api_base: '', model_name: '' },
};

export default function ModelConfig() {
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingModel, setEditingModel] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();

  const fetchModels = async () => {
    setLoading(true);
    try {
      setModels(await getModels());
    } catch { /* ignore */ }
    setLoading(false);
  };

  useEffect(() => { fetchModels(); }, []);

  const openAdd = () => {
    setEditingModel(null);
    form.resetFields();
    form.setFieldsValue({ provider: 'deepseek', is_default: false, ...PROVIDER_PRESETS.deepseek });
    setModalOpen(true);
  };

  const openEdit = (model) => {
    setEditingModel(model);
    form.setFieldsValue(model);
    setModalOpen(true);
  };

  const handleProviderChange = (provider) => {
    const preset = PROVIDER_PRESETS[provider];
    if (preset && !editingModel) {
      form.setFieldsValue({ api_base: preset.api_base, model_name: preset.model_name, name: preset.name });
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);
      if (editingModel) {
        await updateModel(editingModel.id, values);
        message.success('模型更新成功');
      } else {
        await addModel(values);
        message.success('模型添加成功');
      }
      setModalOpen(false);
      fetchModels();
    } catch (err) {
      if (err.errorFields) return;
      message.error(err?.response?.data?.detail || '操作失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    await deleteModel(id);
    message.success('模型已删除');
    fetchModels();
  };

  const handleSetDefault = async (id) => {
    await setDefaultModel(id);
    message.success('已设为默认');
    fetchModels();
  };

  const handleTest = async (model) => {
    const hide = message.loading(`正在测试 ${model.name}…`, 0);
    try {
      const { chat } = await import('../services/api');
      const data = await chat('请回复：连接成功', model.id);
      hide();
      Modal.success({
        title: '✅ 连接成功',
        content: (
          <div className="markdown-body" style={{ maxHeight: 300, overflow: 'auto' }}>
            <p>{data.response?.slice(0, 500)}</p>
          </div>
        ),
      });
    } catch (err) {
      hide();
      message.error(`测试失败: ${err?.response?.data?.detail || err.message}`);
    }
  };

  return (
    <div className="model-config-page">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 className="page-title">⚙️ 模型配置中心</h1>
          <p className="page-subtitle">管理 AI 大模型的连接配置，支持 DeepSeek / OpenAI 及任何兼容 OpenAI API 的服务</p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openAdd} size="large">
          添加模型
        </Button>
      </div>

      {models.length === 0 && !loading ? (
        <Card style={{ textAlign: 'center', padding: '60px 0' }}>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <span style={{ color: '#94a3b8', fontSize: 15 }}>
                暂无模型配置，点击右上角「添加模型」开始
              </span>
            }
          />
        </Card>
      ) : (
        <Row gutter={[16, 16]}>
          {models.map((model) => (
            <Col xs={24} sm={12} lg={8} key={model.id}>
              <Card
                className={`model-card${model.is_default ? ' model-card-default' : ''}`}
                hoverable
                actions={[
                  <Tooltip title="编辑" key="edit">
                    <EditOutlined onClick={() => openEdit(model)} />
                  </Tooltip>,
                  <Tooltip title="测试连接" key="test">
                    <ApiOutlined onClick={() => handleTest(model)} />
                  </Tooltip>,
                  model.is_default ? (
                    <Tooltip title="默认模型" key="default">
                      <StarFilled style={{ color: '#f59e0b' }} />
                    </Tooltip>
                  ) : (
                    <Tooltip title="设为默认" key="default">
                      <StarOutlined onClick={() => handleSetDefault(model.id)} />
                    </Tooltip>
                  ),
                  <Popconfirm
                    title="确定删除此模型？"
                    onConfirm={() => handleDelete(model.id)}
                    key="delete"
                  >
                    <DeleteOutlined style={{ color: '#ef4444' }} />
                  </Popconfirm>,
                ]}
              >
                <Card.Meta
                  title={
                    <Space>
                      <span style={{ fontSize: 16 }}>{model.name}</span>
                      {model.is_default && <Tag color="gold">默认</Tag>}
                      <Tag color="blue">{model.provider || 'custom'}</Tag>
                    </Space>
                  }
                  description={
                    <div style={{ marginTop: 8 }}>
                      <div style={{ marginBottom: 4 }}>
                        <span style={{ color: '#94a3b8' }}>模型：</span>
                        <code style={{ fontSize: 13 }}>{model.model_name}</code>
                      </div>
                      <div style={{ marginBottom: 4, wordBreak: 'break-all' }}>
                        <span style={{ color: '#94a3b8' }}>接口：</span>
                        <span style={{ fontSize: 12, color: '#64748b' }}>{model.api_base}</span>
                      </div>
                      <div>
                        <span style={{ color: '#94a3b8' }}>密钥：</span>
                        <span style={{ fontSize: 12, color: '#64748b' }}>
                          {model.api_key ? '••••' + model.api_key.slice(-4) : '未设置'}
                        </span>
                      </div>
                    </div>
                  }
                />
              </Card>
            </Col>
          ))}
        </Row>
      )}

      <Modal
        title={editingModel ? '编辑模型' : '添加模型'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={handleSubmit}
        confirmLoading={submitting}
        okText={editingModel ? '保存' : '添加'}
        width={520}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item label="服务商" name="provider" rules={[{ required: true }]}>
            <Input placeholder="deepseek / openai / 自定义" onChange={(e) => handleProviderChange(e.target.value)} />
          </Form.Item>
          <Form.Item label="模型名称" name="name" rules={[{ required: true, message: '请输入显示名称' }]}>
            <Input placeholder="例如: DeepSeek V3" />
          </Form.Item>
          <Form.Item
            label="API Base URL"
            name="api_base"
            rules={[{ required: true, message: '请输入 API 地址' }]}
            extra="不需要末尾斜杠，例如 https://api.deepseek.com/v1"
          >
            <Input placeholder="https://api.deepseek.com/v1" />
          </Form.Item>
          <Form.Item
            label="API Key"
            name="api_key"
            rules={[{ required: true, message: '请输入 API Key' }]}
          >
            <Input.Password placeholder="sk-..." />
          </Form.Item>
          <Form.Item
            label="模型标识"
            name="model_name"
            rules={[{ required: true, message: '请输入模型标识' }]}
            extra="例如: deepseek-chat, gpt-4o, qwen-turbo"
          >
            <Input placeholder="deepseek-chat" />
          </Form.Item>
          <Form.Item label="设为默认模型" name="is_default" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
