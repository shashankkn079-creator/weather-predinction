import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CloudSun,
  Database,
  LayoutDashboard,
  Menu,
  Sparkles,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'predict', label: 'Predict', icon: Sparkles },
  { id: 'data', label: 'Dataset', icon: Database },
  { id: 'analysis', label: 'Analysis', icon: BarChart3 },
  { id: 'about', label: 'About', icon: BookOpen },
];

export default function Navbar({ activeTab, onNavigate, datasetName, isConnected }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleSelect = (id) => {
    onNavigate(id);
    setMenuOpen(false);
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <button
          type="button"
          className="brand"
          onClick={() => handleSelect('dashboard')}
          aria-label="Go to home dashboard"
        >
          <span className="brand-mark">
            <CloudSun size={22} />
          </span>
          <span className="brand-text">
            <span className="brand-title">MarkovWeather</span>
            <span className="brand-subtitle">Weather Prediction Using Markov Chains</span>
          </span>
        </button>

        <nav className="nav-links" aria-label="Main navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`nav-link ${activeTab === id ? 'active' : ''}`}
              onClick={() => handleSelect(id)}
            >
              <Icon size={15} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="nav-right">
          <button
            type="button"
            className="dataset-pill"
            onClick={() => handleSelect('data')}
            title={`Active dataset: ${datasetName || 'Loading...'}`}
          >
            <span
              className="status-dot"
              style={{ background: isConnected ? 'var(--success)' : 'var(--warning)' }}
            />
            <span>{datasetName || 'Loading dataset...'}</span>
          </button>

          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      <div className={`mobile-drawer ${menuOpen ? 'open' : ''}`}>
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`mobile-nav-link ${activeTab === id ? 'active' : ''}`}
            onClick={() => handleSelect(id)}
          >
            <Icon size={17} />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </header>
  );
}
