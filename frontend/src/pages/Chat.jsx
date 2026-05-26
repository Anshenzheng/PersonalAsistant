import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Input, Button, Card, Avatar, Spin, Select, Tag, message, Empty } from 'antd';
import {
  SendOutlined,
  RobotOutlined,
  UserOutlined,
  ClearOutlined,
  LoadingOutlined,
} from '@ant-design/icons';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { chat, getModels, getResults } from '../services/api';

export default function Chat() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [models, setModels] = useState([]);
  const [selectedModel, setSelectedModel] = useState(null);
  const [results, setResults] = useState([]);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    getModels().then((data) => {
      setModels(data);
      const def = data.find((m) => m.is_default);
      if (def) setSelectedModel(def.id);
      else if (data.length > 0) setSelectedModel(data[0].id);
    }).catch(() => {});
    getResults().then(setResults).catch(() => {});
  }, []);

  useEffect(() => { scrollToBottom(); }, [messages, scrollToBottom]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;
    if (!selectedModel) {
      message.warning('请先在「模型配置」中添加并配置模型');
      return;
    }

    const userMsg = { role: 'user', content: input.trim(), timestamp: new Date().toISOString() };
    setMessages((prev) => [...prev, userMsg]);
    const currentInput = input.trim();
    setInput('');
    setLoading(true);

    try {
      const data = await chat(currentInput, selectedModel);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: data.response, timestamp: new Date().toISOString(), model: data.model },
      ]);
    } catch (err) {
      const errMsg = err?.response?.data?.detail || err.message || '请求失败';
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `❌ 错误：${errMsg}`, timestamp: new Date().toISOString() },
      ]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const clearChat = () => {
    setMessages([]);
    inputRef.current?.focus();
  };

  const modelOptions = models.map((m) => ({
    value: m.id,
    label: `${m.name}${m.is_default ? ' (默认)' : ''}`,
  }));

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

  return (
    <div className="chat-page">
      <div className="chat-header-bar">
        <div>
          <h1 className="page-title">💬 智能对话</h1>
          <p className="page-subtitle">与 AI 助手交流，获取信息和帮助</p>
        </div>
        <div className="chat-header-actions">
          <Select
            value={selectedModel}
            onChange={setSelectedModel}
            options={modelOptions}
            placeholder="选择模型"
            style={{ width: 200 }}
            size="large"
          />
          <Button icon={<ClearOutlined />} onClick={clearChat}>清空</Button>
        </div>
      </div>

      <div className="chat-container">
        <div className="chat-messages">
          {messages.length === 0 && !loading && (
            <div className="chat-welcome">
              <div className="chat-welcome-icon">🤖</div>
              <h2>欢迎使用个人智能助理</h2>
              <p>输入消息开始对话，AI 将以 Markdown 格式回复</p>
              {models.length === 0 && (
                <Tag color="warning" style={{ marginTop: 12, fontSize: 13, padding: '4px 12px' }}>
                  ⚠️ 请先前往「模型配置」添加模型
                </Tag>
              )}
              {results.length > 0 && (
                <div style={{ marginTop: 24, textAlign: 'left', maxWidth: 500 }}>
                  <h3 style={{ marginBottom: 12, color: '#64748b', fontSize: 14 }}>📋 最近的定时任务结果：</h3>
                  {results.slice(0, 3).map((r, i) => (
                    <Card key={i} size="small" style={{ marginBottom: 8, borderRadius: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span><strong>{r.task_name}</strong> — {r.keyword}</span>
                        <span style={{ color: '#94a3b8', fontSize: 12 }}>
                          {new Date(r.timestamp).toLocaleString('zh-CN')}
                        </span>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {messages.map((msg, index) => (
            <div key={index} className={`chat-message chat-message-${msg.role}`}>
              <Avatar
                className={`chat-avatar chat-avatar-${msg.role}`}
                icon={msg.role === 'user' ? <UserOutlined /> : <RobotOutlined />}
              />
              <div className={`chat-bubble chat-bubble-${msg.role}`}>
                {msg.role === 'assistant' ? (
                  <div className="markdown-body">
                    <ReactMarkdown remarkPlugins={[remarkGfm]} components={codeComponents}>
                      {msg.content}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <div className="chat-text">{msg.content}</div>
                )}
                <div className="chat-time">
                  {new Date(msg.timestamp).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                  {msg.model && <span style={{ marginLeft: 8, opacity: 0.7 }}>· {msg.model}</span>}
                </div>
              </div>
            </div>
          ))}

          {loading && (
            <div className="chat-message chat-message-assistant">
              <Avatar className="chat-avatar chat-avatar-assistant" icon={<RobotOutlined />} />
              <div className="chat-bubble chat-bubble-assistant">
                <Spin indicator={<LoadingOutlined style={{ fontSize: 20 }} spin />} />
                <span style={{ marginLeft: 12, color: '#64748b' }}>AI 正在思考…</span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        <div className="chat-input-area">
          <Input.TextArea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={selectedModel ? '输入消息，Enter 发送，Shift+Enter 换行…' : '请先配置模型…'}
            autoSize={{ minRows: 1, maxRows: 4 }}
            disabled={!selectedModel || loading}
          />
          <Button
            type="primary"
            icon={<SendOutlined />}
            onClick={handleSend}
            loading={loading}
            disabled={!input.trim() || !selectedModel}
            className="chat-send-btn"
          />
        </div>
      </div>
    </div>
  );
}
