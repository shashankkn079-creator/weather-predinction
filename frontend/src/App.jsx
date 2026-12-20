import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { fetchSummary } from './api.js';
import Navbar from './components/Navbar.jsx';
import ToastContainer from './components/Toast.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Predict from './pages/Predict.jsx';
import DataUpload from './pages/DataUpload.jsx';
import Analysis from './pages/Analysis.jsx';
import About from './pages/About.jsx';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [predictSeedState, setPredictSeedState] = useState('Sunny');
  const [toasts, setToasts] = useState([]);

  const notify = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchSummary();
      setSummary(data);
    } catch (err) {
      setError(
        err.message ||
          'Unable to connect to the Flask backend. Ensure the backend server is running on port 5000.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const handleNavigate = useCallback((tab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectPredictState = useCallback(
    (state) => {
      setPredictSeedState(state);
      handleNavigate('predict');
    },
    [handleNavigate]
  );

  const handleDatasetUpdated = useCallback((newSummary) => {
    setSummary(newSummary);
  }, []);

  return (
    <div className="app-shell">
      <Navbar
        activeTab={activeTab}
        onNavigate={handleNavigate}
        datasetName={summary?.dataset?.name}
        isConnected={Boolean(summary) && !error}
      />

      <main className="main-content" key={activeTab}>
        {loading && !summary ? (
          <div className="loading-state">
            <div className="spinner" />
            <div style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>
              Loading Markov Chain Weather Engine...
            </div>
            <div style={{ fontSize: '0.84rem' }}>
              Computing transition matrix T and stationary probabilities from CSV data.
            </div>
          </div>
        ) : error && !summary ? (
          <div className="card" style={{ maxWidth: 620, margin: '40px auto', textAlign: 'center' }}>
            <AlertCircle size={40} style={{ color: 'var(--danger)', marginBottom: 12 }} />
            <h2 style={{ margin: '0 0 8px' }}>Backend Connection Unavailable</h2>
            <p style={{ margin: '0 0 18px', color: 'var(--text-muted)', fontSize: '0.92rem' }}>
              {error}
            </p>
            <button type="button" className="btn btn-primary" onClick={loadSummary}>
              <RefreshCw size={15} />
              Retry Connection
            </button>
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <Dashboard
                summary={summary}
                onNavigate={handleNavigate}
                onSelectPredictState={handleSelectPredictState}
              />
            )}
            {activeTab === 'predict' && (
              <Predict
                summary={summary}
                initialState={predictSeedState}
                onNotify={notify}
              />
            )}
            {activeTab === 'data' && (
              <DataUpload
                summary={summary}
                onDatasetUpdated={handleDatasetUpdated}
                onNotify={notify}
              />
            )}
            {activeTab === 'analysis' && <Analysis summary={summary} />}
            {activeTab === 'about' && (
              <About summary={summary} onNavigate={handleNavigate} />
            )}
          </>
        )}
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <div>
            <strong>Weather Prediction Using Markov Chains</strong> • Built with React, Chart.js, Python Flask &amp; NumPy
          </div>
          <div className="mono" style={{ fontSize: '0.78rem' }}>
            P(n) = P(0) × T^n
          </div>
        </div>
      </footer>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
