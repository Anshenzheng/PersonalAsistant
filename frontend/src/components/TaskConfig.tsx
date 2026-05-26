import { useState, useEffect } from 'react';
import { Button, Form, Input, InputNumber, Select, Modal, Space, Popconfirm, message, Tooltip } from 'antd';
import {
  PlusOutlined, EditOutlined, DeleteOutlined, ScheduleOutlined,
  PlayCircleOutlined, PauseCircleOutlined, CaretRightOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import type { TaskConfig as TaskConfigType, ModelConfig } from '../types';
import * as api from '../services/api';

const { TextArea } = Input;

const DAYS_OPTIONS = [
  { value: 'mon-sun', label: '每天' },
  { value: 'mon-fri', label: '工作日' },
  { value: 'sat-sun', label: '周末' },
  { value: 'mon', label: '周一' },
  { value: 'tue', label: '周二' },
  { value: 'wed', label: '周三' },
  { value: 'thu', label: '周四' },
  { value: 'fri', label: '周五' },
  { value: 'sat', label: '周六' },
  { value: 'sun', label: '周日' },
];

const DEFAULT_PROMPT =
  '请根据以下搜索结果，整理出一份简洁的资讯摘要。' +
  '要求：使用 Markdown 格式，按重要性排序，每条包含标题、摘要和来源链接。\n\n' +
  '搜索结果：\n{search_results}';

export default function TaskConfig() {
  const [tasks, setTasks] = useState<TaskConfigType[]>([]);
  const [models, setModels] = useState<ModelConfig[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskConfigType | null>(null);
  const [form] = Form.useForm();

  const load = async () => {
    try {
      const [ts, ms] = await Promise.all([api.getTasks(), api.getModels()]);
      setTasks(ts);
      setModels(ms);
    } catch {}
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEditingTask(null);
    form.resetFields();
    form.setFieldsValue({
      name: '',
      keyword: '',
      cron_hour: 9,
      cron_minute: 0,
      cron_days: 'mon-sun',
      model_id: null,
      prompt_template: DEFAULT_PROMPT,
    });
    setModalOpen(true);
  };

  const openEdit = (t: TaskConfigType) => {
    setEditingTask(t);
    form.setFieldsValue(t);
    setModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      if (editingTask) {
        await api.updateTask(editingTask.id, values);
        message.success('任务已更新');
      } else {
        await api.createTask({ ...values, status: 'active' });
        message.success('任务已创建');
      }
      setModalOpen(false);
      load();
    } catch {}
  };

  const handleDelete = async (id: string) => {
    await api.deleteTask(id);
    message.success('任务已删除');
    load();
  };

  const handleExecute = async (id: string) => {
    const res = await api.executeTask(id);
    message.success(res.message);
  };

  const handlePause = async (id: string) => {
    await api.pauseTask(id);
    message.success('任务已暂停');
    load();
  };

  const handleResume = async (id: string) => {
    await api.resumeTask(id);
    message.success('任务已恢复');
    load();
  };

  const formatTime = (ts: number | null) => {
    if (!ts) return '从未执行';
    return new Date(ts * 1000).toLocaleString('zh-CN');
  };

  const getDaysLabel = (days: string) => {
    return DAYS_OPTIONS.find(d => d.value === days)?.label || days;
  };

  return (
    <div className="config-page">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h2 style={{ margin: 0 }}>任务配置中心</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          添加任务
        </Button>
      </div>

      {tasks.length === 0 && (
        <div className="empty-state">
          <ScheduleOutlined />
          <p>暂无定时任务</p>
          <p style={{ fontSize: 13 }}>点击「添加任务」创建你的第一个定时搜集任务</p>
        </div>
      )}

      {tasks.map((t) => (
        <div className="config-card" key={t.id}>
          <div className="config-card-header">
            <div className="config-card-title">
              <ScheduleOutlined style={{ color: '#6c5ce7' }} />
              {t.name}
              <span className={`task-status-badge ${t.status}`}>
                {t.status === 'active' ? '运行中' : '已暂停'}
              </span>
            </div>
            <Space>
              <Tooltip title="立即执行">
                <Button size="small" type="text" icon={<CaretRightOutlined style={{ color: '#a6e3a1' }} />} onClick={() => handleExecute(t.id)} />
              </Tooltip>
              {t.status === 'active' ? (
                <Tooltip title="暂停">
                  <Button size="small" type="text" icon={<PauseCircleOutlined style={{ color: '#f9e2af' }} />} onClick={() => handlePause(t.id)} />
                </Tooltip>
              ) : (
                <Tooltip title="恢复">
                  <Button size="small" type="text" icon={<PlayCircleOutlined style={{ color: '#a6e3a1' }} />} onClick={() => handleResume(t.id)} />
                </Tooltip>
              )}
              <Button size="small" type="text" icon={<EditOutlined />} onClick={() => openEdit(t)} />
              <Popconfirm title="确定删除该任务？" onConfirm={() => handleDelete(t.id)} okText="删除" cancelText="取消">
                <Button size="small" type="text" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            </Space>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 24px', fontSize: 13, color: '#a6adc8' }}>
            <div>搜索关键词: <span style={{ color: '#cdd6f4' }}>{t.keyword}</span></div>
            <div>
              <ClockCircleOutlined style={{ marginRight: 4 }} />
              执行时间: <span style={{ color: '#cdd6f4' }}>{getDaysLabel(t.cron_days)} {String(t.cron_hour).padStart(2, '0')}:{String(t.cron_minute).padStart(2, '0')}</span>
            </div>
            <div>关联模型: <span style={{ color: '#cdd6f4' }}>{t.model_id ? models.find(m => m.id === t.model_id)?.name || t.model_id : '默认'}</span></div>
            <div>上次执行: <span style={{ color: '#cdd6f4' }}>{formatTime(t.last_run)}</span></div>
          </div>
        </div>
      ))}

      <Modal
        title={editingTask ? '编辑任务' : '添加任务'}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => setModalOpen(false)}
        okText="保存"
        cancelText="取消"
        width={560}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="name" label="任务名称" rules={[{ required: true, message: '请输入任务名称' }]}>
            <Input placeholder="例: 每日 AI 新闻" />
          </Form.Item>
          <Form.Item name="keyword" label="搜索关键词" rules={[{ required: true, message: '请输入搜索关键词' }]}>
            <Input placeholder="例: AI新闻 最新动态" />
          </Form.Item>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0 16px' }}>
            <Form.Item name="cron_days" label="执行周期">
              <Select options={DAYS_OPTIONS} />
            </Form.Item>
            <Form.Item name="cron_hour" label="小时" rules={[{ required: true }]}>
              <InputNumber min={0} max={23} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="cron_minute" label="分钟" rules={[{ required: true }]}>
              <InputNumber min={0} max={59} style={{ width: '100%' }} />
            </Form.Item>
          </div>
          <Form.Item name="model_id" label="使用模型（留空则使用默认模型）">
            <Select
              allowClear
              placeholder="使用默认模型"
              options={models.map(m => ({ value: m.id, label: m.name }))}
            />
          </Form.Item>
          <Form.Item name="prompt_template" label="Prompt 模板（{search_results} 会被替换为搜索结果）">
            <TextArea rows={4} placeholder="整理搜索结果的 Prompt..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
