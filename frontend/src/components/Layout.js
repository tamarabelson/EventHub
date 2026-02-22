import React, { useState, useEffect } from 'react';
import { Outlet, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import './Layout.css';

function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [whatsappStatus, setWhatsappStatus] = useState('disconnected');

  useEffect(() => {
    checkWhatsappStatus();
    const interval = setInterval(checkWhatsappStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  const checkWhatsappStatus = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/whatsapp/status');
      const data = await response.json();
      setWhatsappStatus(data.status);
    } catch (error) {
      setWhatsappStatus('disconnected');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getStatusColor = () => {
    switch (whatsappStatus) {
      case 'connected':
        return '#10B981';
      case 'qr_needed':
        return '#F59E0B';
      default:
        return '#EF4444';
    }
  };

  const getStatusText = () => {
    switch (whatsappStatus) {
      case 'connected':
        return 'Connected';
      case 'qr_needed':
        return 'QR Needed';
      case 'authenticated':
        return 'Authenticating...';
      default:
        return 'Disconnected';
    }
  };

  return (
    <div className="layout">
      <nav className="navbar">
        <div className="navbar-content">
          <Link to="/dashboard" className="navbar-brand">
            EventHub
          </Link>

          <div className="navbar-right">
            <div className="whatsapp-status">
              <span
                className="status-dot"
                style={{ backgroundColor: getStatusColor() }}
              ></span>
              <span className="status-text">WhatsApp: {getStatusText()}</span>
            </div>

            <div className="user-menu">
              <span className="user-name">{user?.name}</span>
              <button onClick={handleLogout} className="btn btn-outline btn-sm">
                Logout
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}

export default Layout;
