import React, { useState, useEffect } from 'react';
import {
  Table, Button, Modal, Form, Input, Select, Switch, Tag, Space,
  message, Popconfirm, Card, Tabs, Tooltip, Empty,
} from 'antd';
import {
  PlusOutlined, EditOutlined, DeleteOutlined, PlayCircleOutlined,
  PauseCircleOutlined, CheckCircleOutlined, CloseCircleOutlined,
  EyeOutlined, ReloadOutlined,
} from '@ant-design/icons';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import {
  getTasks, addTask, updateTask, deleteTask,
  executeTask, pauseTask, resumeTask, getModels, getResults,
} from '../services/api';

const CRON_PRESETS = [
  { label: '每天 09:00', value: '0 9 * * *' },
  { label: '每天 18:00', value: '0 18 * * *' },
  { label: '工作日 09:00', value: '0 9 * * 1-5' },
  { label: '每小时', value: '0 * * * *' },
  { label: '每周一 09:00', value: '0 9 * * 1' },
  { label: '自定义', value: 'custom' },
];

const codeComponents = {
  code({ node, inline, className, children, ...props }) {
    const match = /language-(\w+)/.exec(className || '');
    return !inline && match ? (
      <SyntaxHighlighter style={oneDark} language={match[1]} PreTag="div" {...props}>
        {String(children).replace(/\n$/, '')}
      </SyntaxHighlighter>
    ) : (
      <code className={className} {...props}>{children}</code>
    );
  },
};

export default function TaskConfig() {
  const [tasks, setTasks] = useState([]);
  const [models, setModels] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [currentResult, setCurrentResult] = useState(null);
  const [cronPreset, setCronPreset] = useState('0 9 * * *');
  const [form] = Form.useForm();

  const fetchTasks = async () => {
    setLoading(true);
    try { setTasks(await getTasks()); } catch { /* ignore */ }
    setLoading(false);
  };

  const fetchModels = async () => {
    try { setModels(await getModels()); } catch { /* ignore */ }
  };

  const fetchResults = async () => {
    try { setResults(await getResults()); } catch { /* ignore */ }
  };

  useEffect(() => {
    fetchTasks();
    fetchModels();
    fetchResults();
  }, []);

  const openAdd = () => {
    setEditingTask(null);
    form.resetFields();
    form.setFieldsValue({ enabled: true, cron: '0 9 * * *' });
    setCronPreset('0 9 * * *');
    setModalOpen(true);
  };

  const openEdit = (task) => {
    setEditingTask(task);
    form.setFieldsValue(task);
    const isPreset = CRON_PRESETS.find((p) => p.value === task.cron);
    setCronPreset(isPreset ? task.cron : 'custom');
    setModalOpen(true);
  };

  const handleCronPresetChange = (value) => {
    setCronPreset(value);
    if (value !== 'custom') form.setFieldsValue({ cron: value });
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);
      if (editingTask) {
        await updateTask(editingTask.id, values);
        message.success('任务更新成功');
      } else {
        await addTask(values);
        message.success('任务添加成功');
      }
      setModalOpen(false);
      fetchTasks();
    } catch (err) {
      if (err.errorFields) return;
      message.error(err?.response?.data?.detail || '操作失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    await deleteTask(id);
    message.success('任务已删除');
    fetchTasks();
  };

  const handleExecute = async (id) => {
    const hide = message.loading('正在执行任务，请稍候…', 0);
    try {
      await executeTask(id);
      hide();
      message.success('任务执行完成！');
      fetchResults();
      fetchTasks();
    } catch (err) {
      hide();
      message.error(err?.response?.data?.detail || '执行失败');
    }
  };

  const handleTogglePause = async (task) => {
    try {
      if (task.enabled) {
        await pauseTask(task.id);
        message.success('任务已暂停');
      } else {
        await resumeTask(task.id);
        message.success('任务已恢复');
      }
      fetchTasks();
    } catch (err) {
      message.error(err?.response?.data?.detail || '操作失败');
    }
  };

  const viewResult = (taskId) => {
    const result = results.find((r) => r.task_id === taskId);
    if (result) {
      setCurrentResult(result);
      setResultModalOpen(true);
    } else {
      message.info('暂无结果，请先执行任务或等待定时执行');
    }
  };

  const modelMap = {};
  models.forEach((m) => { modelMap[m.id] = m.name; });

  const columns = [
    {
      title: '状态', dataIndex: 'enabled', key: 'enabled', width: 80, align: 'center',
      render: (v) =>
        v ? <Tag icon={<CheckCircleOutlined />} color="success">运行中</Tag>
          : <Tag icon={<CloseCircleOutlined />} color="default">已暂停</Tag>,
    },
    {
      title: '任务名称', dataIndex: 'name', key: 'name',
      render: (text) => <strong>{text}</strong>,
    },
    {
      title: '搜索关键词', dataIndex: 'keyword', key: 'keyword',
      render: (text) => <Tag color="processing">{text}</Tag>,
    },
    {
      title: '调度时间', dataIndex: 'cron', key: 'cron',
      render: (text) => {
        const preset = CRON_PRESETS.find((p) => p.value === text);
        return <code>{preset ? preset.label : text}</code>;
      },
    },
    {
      title: '使用模型', dataIndex: 'model_id', key: 'model_id',
      render: (id) => <span>{modelMap[id] || '默认'}</span>,
    },
    {
      title: '上次执行', dataIndex: 'last_run', key: 'last_run', width: 170,
      render: (t) => t ? new Date(t).toLocaleString('zh-CN') : <span style={{ color: '#ccc' }}>—</span>,
    },
    {
      title: '操作', key: 'actions', width: 260, fixed: 'right',
      render: (_, record) => (
        <Space size="small">
          <Tooltip title="编辑"><Button type="text" size="small" icon={<EditOutlined />} onClick={() => openEdit(record)} /></Tooltip>
          <Tooltip title={record.enabled ? '暂停' : '恢复'}>
            <Button
              type="text" size="small"
              icon={record.enabled ? <PauseCircleOutlined style={{ color: '#f59e0b' }} /> : <PlayCircleOutlined style={{ color: '#22c55e' }} />}
              onClick={() => handleTogglePause(record)}
            />
          </Tooltip>
          <Tooltip title="立即执行">
            <Button type="text" size="small" icon={<PlayCircleOutlined />} onClick={() => handleExecute(record.id)} />
          </Tooltip>
          <Tooltip title="查看结果">
            <Button type="text" size="small" icon={<EyeOutlined />} onClick={() => viewResult(record.id)} />
          </Tooltip>
          <Popconfirm title="确定删除此任务？" onConfirm={() => handleDelete(record.id)}>
            <Button type="text" size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const taskResults = results.map((r) => ({ ...r, key: r.task_id }));

  return (
    <div className="task-config-page">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 className="page-title">📋 任务配置中心</h1>
          <p className="page-subtitle">设置定时搜索任务，系统将自动搜集信息并用 AI 整理成 Markdown 报告</p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={openAdd} size="large">
          添加任务
        </Button>
      </div>

      <Tabs
        defaultActiveKey="tasks"
        items={[
          {
            key: 'tasks',
            label: '任务列表',
            children: (
              <Table
                columns={columns}
                dataSource={tasks.map((t) => ({ ...t, key: t.id }))}
                loading={loading}
                pagination={false}
                scroll={{ x: 1000 }}
                locale={{ emptyText: <Empty description="暂无定时任务" /> }}
              />
            ),
          },
          {
            key: 'results',
            label: (
              <span>
                执行结果
                {results.length > 0 && <Tag color="blue" style={{ marginLeft: 6 }}>{results.length}</Tag>}
              </span>
            ),
            children: (
              <div>
                <div style={{ marginBottom: 16, textAlign: 'right' }}>
                  <Button icon={<ReloadOutlined />} onClick={fetchResults}>刷新</Button>
                </div>
                {taskResults.length === 0 ? (
                  <Empty description="暂无执行结果" />
                ) : (
                  taskResults.map((r) => (
                    <Card
                      key={r.task_id}
                      style={{ marginBottom: 12, borderRadius: 8 }}
                      title={
                        <Space>
                          <strong>{r.task_name}</strong>
                          <Tag color="processing">{r.keyword}</Tag>
                        </Space>
                      }
                      extra={
                        <Space>
                          <span style={{ color: '#94a3b8', fontSize: 12 }}>
                            {r.timestamp ? new Date(r.timestamp).toLocaleString('zh-CN') : ''}
                          </span>
                          <Button size="small" icon={<EyeOutlined />} onClick={() => { setCurrentResult(r); setResultModalOpen(true); }}>
                            查看完整报告
                          </Button>
                        </Space>
                      }
                    >
                      <div className="markdown-body" style={{ maxHeight: 200, overflow: 'hidden', position: 'relative' }}>
                        <ReactMarkdown remarkPlugins={[remarkGfm]} components={codeComponents}>
                          {r.result?.slice(0, 500) || '无内容'}
                        </ReactMarkdown>
                        <div style={{
                          position: 'absolute', bottom: 0, left: 0, right: 0, height: 60,
                          background: 'linear-gradient(transparent, white)',
                        }} />
                      </div>
                    </Card>
                  ))
                )}
              </div>
            ),
          },
        ]}
      />

      {/* ===== 添加/编辑任务弹窗 ===== */}
      <Modal
        title={editingTask ? '编辑任务' : '添加定时搜索任务'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={handleSubmit}
        confirmLoading={submitting}
        okText={editingTask ? '保存' : '添加'}
        width={520}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item label="任务名称" name="name" rules={[{ required: true, message: '请输入任务名称' }]}>
            <Input placeholder="例如: 每日 AI 新闻" />
          </Form.Item>
          <Form.Item label="搜索关键词" name="keyword" rules={[{ required: true, message: '请输入搜索关键词' }]}>
            <Input placeholder="例如: AI 最新新闻" />
          </Form.Item>
          <Form.Item label="快捷选择">
            <Select value={cronPreset} onChange={handleCronPresetChange} options={CRON_PRESETS} />
          </Form.Item>
          <Form.Item
            label="Cron 表达式"
            name="cron"
            rules={[{ required: true, message: '请输入 Cron 表达式' }]}
            extra="格式: 分 时 日 月 周（例: 0 9 * * * = 每天9点）"
          >
            <Input placeholder="0 9 * * *" disabled={cronPreset !== 'custom'} />
          </Form.Item>
          <Form.Item label="使用模型" name="model_id">
            <Select
              placeholder="使用默认模型"
              allowClear
              options={[
                ...models.filter((m) => m.is_default).map((m) => ({ value: m.id, label: `${m.name} (默认)` })),
                ...models.filter((m) => !m.is_default).map((m) => ({ value: m.id, label: m.name })),
              ]}
            />
          </Form.Item>
          <Form.Item label="自定义提示词" name="prompt" extra="可选，覆盖默认整理提示词">
            <Input.TextArea rows={3} placeholder="留空使用默认提示词" />
          </Form.Item>
          <Form.Item label="启用" name="enabled" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      {/* ===== 结果查看弹窗 ===== */}
      <Modal
        title={
          currentResult ? (
            <Space>
              <span>📊 {currentResult.task_name}</span>
              <Tag color="processing">{currentResult.keyword}</Tag>
            </Space>
          ) : '结果'
        }
        open={resultModalOpen}
        onCancel={() => setResultModalOpen(false)}
        footer={[
          <Button key="close" onClick={() => setResultModalOpen(false)}>关闭</Button>,
        ]}
        width={800}
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}
      >
        {currentResult && (
          <div>
            <div style={{ color: '#94a3b8', marginBottom: 16, fontSize: 13 }}>
              生成时间：{currentResult.timestamp ? new Date(currentResult.timestamp).toLocaleString('zh-CN') : '未知'}
            </div>
            <div className="markdown-body">
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={codeComponents}>
                {currentResult.result || '无内容'}
              </ReactMarkdown>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
