import { useState, useEffect, useRef } from 'react';
import { Button, Input, Select, Tooltip, Popconfirm } from 'antd';
import { SendOutlined, DeleteOutlined, RobotOutlined, UserOutlined, ScheduleOutlined } from '@ant-design/icons';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { ChatMessage, ModelConfig } from '../types';
import * as api from '../services/api';

const { TextArea } = Input;

export default function ChatWindow() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState('');
  const [models, setModels] = useState<ModelConfig[]>([]);
  const [selectedModel, setSelectedModel] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<number>();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const loadMessages = async () => {
    try {
      const msgs = await api.getMessages();
      setMessages(msgs);
    } catch {}
  };

  const loadModels = async () => {
    try {
      const ms = await api.getModels();
      setModels(ms);
      const def = ms.find(m => m.is_default);
      if (def) setSelectedModel(def.id);
    } catch {}
  };

  useEffect(() => {
    loadMessages();
    loadModels();
    pollRef.current = window.setInterval(loadMessages, 5000);
    return () => clearInterval(pollRef.current);
  }, []);

  useEffect(scrollToBottom, [messages, streaming]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || loading) return;
    setInput('');
    setLoading(true);
    setStreaming('');

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: text,
      timestamp: Date.now() / 1000,
    };
    setMessages(prev => [...prev, userMsg]);

    let full = '';
    await api.sendMessage(
      text,
      selectedModel,
      (chunk) => {
        full += chunk;
        setStreaming(full);
      },
      () => {
        setStreaming('');
        setMessages(prev => [
          ...prev,
          { id: Date.now().toString(), role: 'assistant', content: full, timestamp: Date.now() / 1000 },
        ]);
        setLoading(false);
      },
      (err) => {
        setStreaming('');
        setMessages(prev => [
          ...prev,
          { id: Date.now().toString(), role: 'assistant', content: `Error: ${err}`, timestamp: Date.now() / 1000 },
        ]);
        setLoading(false);
      },
    );
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleClear = async () => {
    await api.clearMessages();
    setMessages([]);
  };

  const formatTime = (ts: number) => {
    const d = new Date(ts * 1000);
    return d.toLocaleString('zh-CN', { hour: '2-digit', minute: '2-digit', month: '2-digit', day: '2-digit' });
  };

  const getAvatar = (role: string) => {
    if (role === 'user') return <UserOutlined />;
    if (role === 'task') return <ScheduleOutlined />;
    return <RobotOutlined />;
  };

  return (
    <div className="chat-container">
      <div className="chat-header">
        <h2>智能对话</h2>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <Select
            placeholder="选择模型"
            value={selectedModel}
            onChange={setSelectedModel}
            style={{ width: 180 }}
            size="small"
            options={models.map(m => ({ value: m.id, label: m.name }))}
          />
          <Popconfirm title="确定清空所有对话记录？" onConfirm={handleClear} okText="清空" cancelText="取消">
            <Tooltip title="清空记录">
              <Button size="small" icon={<DeleteOutlined />} type="text" />
            </Tooltip>
          </Popconfirm>
        </div>
      </div>
      <div className="chat-messages">
        {messages.length === 0 && !streaming && (
          <div className="welcome-msg">
            <h3>欢迎使用 AI 智能助理</h3>
            <p>输入消息开始对话，或前往「任务中心」配置定时搜集任务</p>
          </div>
        )}
        {messages.map((msg) => (
          <div key={msg.id}>
            <div className={`message ${msg.role}`}>
              <div className="message-avatar">{getAvatar(msg.role)}</div>
              <div className="message-content">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
              </div>
            </div>
            <div className={`message-time ${msg.role === 'user' ? 'user' : ''}`} style={{ marginLeft: msg.role === 'user' ? 0 : 48, textAlign: msg.role === 'user' ? 'right' : 'left' }}>
              {formatTime(msg.timestamp)}
              {msg.task_name && <span style={{ marginLeft: 8, color: '#6c5ce7' }}>[ {msg.task_name} ]</span>}
            </div>
          </div>
        ))}
        {streaming && (
          <div className="message assistant">
            <div className="message-avatar"><RobotOutlined /></div>
            <div className="message-content">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{streaming}</ReactMarkdown>
              <span className="typing-cursor">|</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
      <div className="chat-input-area">
        <div className="chat-input-wrapper">
          <TextArea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入消息... (Enter 发送, Shift+Enter 换行)"
            autoSize={{ minRows: 1, maxRows: 4 }}
            disabled={loading}
          />
          <Button
            type="primary"
            icon={<SendOutlined />}
            onClick={handleSend}
            loading={loading}
            style={{ borderRadius: 12, height: 44, width: 44 }}
          />
        </div>
      </div>
    </div>
  );
}
