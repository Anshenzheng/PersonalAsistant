import { useState } from 'react';
import { Layout, Menu } from 'antd';
import {
  MessageOutlined,
  RobotOutlined,
  ScheduleOutlined,
} from '@ant-design/icons';
import ChatWindow from './components/ChatWindow';
import ModelConfig from './components/ModelConfig';
import TaskConfig from './components/TaskConfig';

const { Sider, Content } = Layout;

const menuItems = [
  { key: 'chat', icon: <MessageOutlined />, label: '智能对话' },
  { key: 'models', icon: <RobotOutlined />, label: '模型配置' },
  { key: 'tasks', icon: <ScheduleOutlined />, label: '任务中心' },
];

export default function App() {
  const [activeKey, setActiveKey] = useState('chat');

  return (
    <Layout style={{ height: '100vh' }}>
      <Sider
        width={200}
        style={{ background: '#181825', borderRight: '1px solid #313244' }}
      >
        <div className="logo">
          <RobotOutlined style={{ fontSize: 24, color: '#6c5ce7' }} />
          <span>AI 助理</span>
        </div>
        <Menu
          mode="inline"
          selectedKeys={[activeKey]}
          onClick={(e) => setActiveKey(e.key)}
          items={menuItems}
          style={{ background: 'transparent', borderRight: 'none' }}
        />
      </Sider>
      <Content style={{ background: '#11111b', overflow: 'hidden' }}>
        {activeKey === 'chat' && <ChatWindow />}
        {activeKey === 'models' && <ModelConfig />}
        {activeKey === 'tasks' && <TaskConfig />}
      </Content>
    </Layout>
  );
}
