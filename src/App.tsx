import React from 'react';
import { AppShell } from './components/AppShell';
import { LoginView } from './components/LoginView';
import { ToastContainer } from './components/ToastContainer';
import { SimonProvider, useSimon } from './context/SimonContext';

const SimonRoot: React.FC = () => {
  const { currentUser } = useSimon();

  return (
    <>
      <ToastContainer />
      {currentUser ? <AppShell /> : <LoginView />}
    </>
  );
};

export default function App() {
  return (
    <SimonProvider>
      <SimonRoot />
    </SimonProvider>
  );
}
