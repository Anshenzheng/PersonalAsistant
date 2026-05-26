import React, { useState } from 'react'
import { Layout, Menu } from 'antd'
import {
  MessageOutlined,
  SettingOutlined,
  ScheduleOutlined,
} from '@ant-design/icons'
import ChatPage from './pages/ChatPage.jsx'
import ModelConfig from './pages/ModelConfig.jsx'
import TaskConfig from './pages/TaskConfig.jsx'
import './App.css'

const { Sider, Content } = Layout

export default function App() {
  const [collapsed, setCollapsed] = useState(false)
  const [selected, setSelected] = useState('chat')

  const items = [
    { key: 'chat',  icon: <MessageOutlined />,  label: '对话' },
    { key: 'model', icon: <SettingOutlined />,  label: '模型配置' },
    { key: 'task',  icon: <ScheduleOutlined />, label: '任务配置' },
  ]

  const render = () => {
    switch (selected) {
      case 'model': return <ModelConfig />
      case 'task':  return <TaskConfig />
      default:      return <ChatPage />
    }
  }

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        theme="dark"
        style={{ boxShadow: '2px 0 8px rgba(0,0,0,0.12)' }}
      >
        <div className="logo">
          <span className="logo-icon">🤖</span>
          {!collapsed && <span className="logo-text">AI 助理</span>}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selected]}
          items={items}
          onClick={({ key }) => setSelected(key)}
        />
      </Sider>
      <Layout>
        <Content style={{ background: '#f0f2f5' }}>
          {render()}
        </Content>
      </Layout>
    </Layout>
  )
}
