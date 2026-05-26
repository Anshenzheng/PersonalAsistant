import React from 'react';
import ReactDOM from 'react-dom/client';
import { ConfigProvider, theme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import App from './App';
import './App.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ConfigProvider
      locale={zhCN}
      theme={{
        algorithm: theme.darkAlgorithm,
        token: {
          colorPrimary: '#6c5ce7',
          borderRadius: 8,
          colorBgContainer: '#1e1e2e',
          colorBgElevated: '#262637',
          colorBgLayout: '#11111b',
          colorText: '#cdd6f4',
          colorTextSecondary: '#a6adc8',
        },
      }}
    >
      <App />
    </ConfigProvider>
  </React.StrictMode>,
);
