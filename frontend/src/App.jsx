import React, { useState } from 'react';
import { Layout, Menu, ConfigProvider } from 'antd';
import {
  MessageOutlined,
  SettingOutlined,
  ScheduleOutlined,
} from '@ant-design/icons';
import Chat from './pages/Chat';
import ModelConfig from './pages/ModelConfig';
import TaskConfig from './pages/TaskConfig';
import './App.css';

const { Sider, Content } = Layout;

const PAGES = {
  chat: { label: '智能对话', icon: <MessageOutlined />, component: Chat },
  models: { label: '模型配置', icon: <SettingOutlined />, component: ModelConfig },
  tasks: { label: '任务配置', icon: <ScheduleOutlined />, component: TaskConfig },
};

export default function App() {
  const [current, setCurrent] = useState('chat');
  const PageComponent = PAGES[current].component;

  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: '#4f46e5',
          borderRadius: 8,
          colorBgContainer: '#ffffff',
        },
      }}
    >
      <Layout className="app-layout">
        <Sider width={220} className="app-sider">
          <div className="app-logo">
            <div className="app-logo-icon">🤖</div>
            <div className="app-logo-text">个人智能助理</div>
          </div>
          <Menu
            theme="dark"
            mode="inline"
            selectedKeys={[current]}
            onClick={({ key }) => setCurrent(key)}
            items={Object.entries(PAGES).map(([key, { label, icon }]) => ({
              key,
              icon,
              label,
            }))}
          />
          <div className="app-version">v1.0.0</div>
        </Sider>
        <Layout>
          <Content className="app-content">
            <PageComponent />
          </Content>
        </Layout>
      </Layout>
    </ConfigProvider>
  );
}
