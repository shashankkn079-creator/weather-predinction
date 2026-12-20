import React, { useEffect, useState } from 'react';
import {
  Calculator,
  CalendarRange,
  Grid3x3,
  RefreshCw,
  Sigma,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { fetchPrediction } from '../api.js';
import { WeatherBadge, WeatherIcon } from '../components/WeatherIcon.jsx';
import TransitionMatrix from '../components/TransitionMatrix.jsx';
import { ForecastTrendChart, ProbabilityBarChart } from '../components/Charts.jsx';

const STATES = ['Sunny', 'Cloudy', 'Rainy'];
const QUICK_DAYS = [1, 3, 5, 7, 10, 14, 21, 30];

export default function Predict({ summary, initialState, onNotify }) {
  const [mode, setMode] = useState('single'); // 'single' | 'custom'
  const [selectedState, setSelectedState] = useState(initialState || 'Sunny');
  const [customProbs, setCustomProbs] = useState({ Sunny: 0.6, Cloudy: 0.3, Rainy: 0.1 });
  const [days, setDays] = useState(7);
  const [targetDay, setTargetDay] = useState(1);
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (initialState && STATES.includes(initialState)) {
      setSelectedState(initialState);
      setMode('single');
    }
  }, [initialState]);

  const runPrediction = async (overrideTarget = targetDay) => {
    setLoading(true);
    setError(null);
    try {
      const payload =
        mode === 'custom'
          ? {
              initialProbs: [
                Number(customProbs.Sunny) || 0,
                Number(customProbs.Cloudy) || 0,
                Number(customProbs.Rainy) || 0,
              ],
              days,
              targetDay: Math.min(overrideTarget, days),
            }
          : {
              state: selectedState,
              days,
              targetDay: Math.min(overrideTarget, days),
            };
      const result = await fetchPrediction(payload);
      setPrediction(result);
    } catch (err) {
      setError(err.message || 'Unable to compute Markov Chain prediction.');
      onNotify?.(err.message || 'Prediction error', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!summary) return;
    const safeTarget = Math.min(targetDay, days);
    if (safeTarget !== targetDay) {
      setTargetDay(safeTarget);
    }
    runPrediction(safeTarget);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summary?.dataset?.name, summary?.dataset?.total_observations, selectedState, days, mode]);

  const handleCustomChange = (state, val) => {
    const num = Math.max(0, Number(val) || 0);
    setCustomProbs((prev) => ({ ...prev, [state]: num }));
  };

  const normalizeCustom = () => {
    const total = customProbs.Sunny + customProbs.Cloudy + customProbs.Rainy;
    if (total <= 0) {
      setCustomProbs({ Sunny: 0.34, Cloudy: 0.33, Rainy: 0.33 });
      return;
    }
    setCustomProbs({
      Sunny: Number((customProbs.Sunny / total).toFixed(3)),
      Cloudy: Number((customProbs.Cloudy / total).toFixed(3)),
      Rainy: Number((customProbs.Rainy / total).toFixed(3)),
    });
  };

  const customSum = customProbs.Sunny + customProbs.Cloudy + customProbs.Rainy;

  const activeForecast =
    prediction?.forecast?.find((f) => f.day === Math.min(targetDay, days)) ||
    prediction?.tomorrow;

  const activePowerMatrix =
    prediction?.matrix_powers?.[String(Math.min(targetDay, days))] ||
    prediction?.target_matrix_power ||
    summary?.transition_matrix;

  const steadyPct = summary?.steady_state_percentages || { Sunny: 0, Cloudy: 0, Rainy: 0 };

  return (
    <div className="stack-20">
      <div className="page-header">
        <div>
          <h1 className="page-title">Weather Prediction Simulator</h1>
          <p className="page-subtitle">
            Select today&apos;s condition or a custom initial vector P(0) and forecast future weather using{' '}
            <span className="mono" style={{ fontWeight: 600 }}>P(n) = P(0) × T^n</span>.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => runPrediction(targetDay)}
          disabled={loading}
        >
          <RefreshCw size={14} className={loading ? 'icon-sun-rays' : ''} />
          <span>Recalculate</span>
        </button>
      </div>

      <div className="grid-predict">
        {/* Controls Panel */}
        <aside className="card stack-20">
          <div>
            <div className="form-label" style={{ marginBottom: 10 }}>
              <span>Initial Input Mode</span>
              <span className="badge-soft-blue">P(0)</span>
            </div>
            <div className="segmented" style={{ width: '100%' }}>
              <button
                type="button"
                className={`segmented-btn ${mode === 'single' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setMode('single')}
              >
                Today&apos;s Weather
              </button>
              <button
                type="button"
                className={`segmented-btn ${mode === 'custom' ? 'active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setMode('custom')}
              >
                Custom P(0) Vector
              </button>
            </div>
          </div>

          {mode === 'single' ? (
            <div className="form-group">
              <div className="form-label">Select Today&apos;s Weather Condition</div>
              <div className="state-selector-grid">
                {STATES.map((state) => {
                  const cls = state.toLowerCase();
                  return (
                    <button
                      key={state}
                      type="button"
                      className={`state-btn ${cls} ${selectedState === state ? 'active' : ''}`}
                      onClick={() => setSelectedState(state)}
                    >
                      <WeatherIcon condition={state} size={36} animated={selectedState === state} />
                      <span>{state}</span>
                    </button>
                  );
                })}
              </div>
              <div
                style={{
                  fontSize: '0.78rem',
                  color: 'var(--text-muted)',
                  marginTop: 6,
                  background: 'var(--bg-subtle)',
                  padding: '8px 10px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border)',
                }}
              >
                Initial vector:{' '}
                <span className="mono" style={{ fontWeight: 600, color: 'var(--primary-deep)' }}>
                  P(0) = [{selectedState === 'Sunny' ? 1 : 0}, {selectedState === 'Cloudy' ? 1 : 0},{' '}
                  {selectedState === 'Rainy' ? 1 : 0}]
                </span>
              </div>
            </div>
          ) : (
            <div className="form-group">
              <div className="form-label">
                <span>Custom Weights [Sunny, Cloudy, Rainy]</span>
                <button
                  type="button"
                  onClick={normalizeCustom}
                  style={{
                    border: 'none',
                    background: 'none',
                    color: 'var(--primary)',
                    fontWeight: 600,
                    fontSize: '0.76rem',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  Normalize to 1.0
                </button>
              </div>
              {STATES.map((state) => (
                <div
                  key={state}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '92px 1fr 74px',
                    gap: 10,
                    alignItems: 'center',
                  }}
                >
                  <WeatherBadge condition={state} />
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    className="slider-input"
                    value={customProbs[state]}
                    onChange={(e) => handleCustomChange(state, e.target.value)}
                  />
                  <input
                    type="number"
                    min="0"
                    step="0.05"
                    className="number-input mono"
                    style={{ padding: '5px 8px', width: '100%' }}
                    value={customProbs[state]}
                    onChange={(e) => handleCustomChange(state, e.target.value)}
                  />
                </div>
              ))}
              <div
                style={{
                  fontSize: '0.77rem',
                  color: customSum <= 0 ? 'var(--danger)' : 'var(--text-muted)',
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <span>Sum: {customSum.toFixed(3)} (auto-normalized on submit)</span>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => runPrediction(targetDay)}
                disabled={loading || customSum <= 0}
              >
                <Sparkles size={14} />
                Apply Custom P(0) Vector
              </button>
            </div>
          )}

          {/* Forecast Horizon Slider */}
          <div className="form-group">
            <div className="form-label">
              <span>Forecast Horizon (Days Ahead)</span>
              <span className="badge-soft-blue mono">{days} {days === 1 ? 'day' : 'days'}</span>
            </div>
            <input
              type="range"
              min="1"
              max="30"
              value={days}
              onChange={(e) => {
                const next = Number(e.target.value);
                setDays(next);
                if (targetDay > next) setTargetDay(next);
              }}
              className="slider-input"
            />
            <div className="quick-days">
              {QUICK_DAYS.map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`quick-day-btn ${days === d ? 'active' : ''}`}
                  onClick={() => {
                    setDays(d);
                    if (targetDay > d) setTargetDay(d);
                  }}
                >
                  {d}d
                </button>
              ))}
            </div>
          </div>

          {/* Active Formula Card */}
          <div className="formula-banner">
            <div>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Active Equation
              </div>
              <div className="formula-code">
                P({Math.min(targetDay, days)}) = P(0) × T^{Math.min(targetDay, days)}
              </div>
            </div>
            <Sigma size={22} style={{ color: 'var(--primary)' }} />
          </div>

          {/* Steady State Summary */}
          <div
            style={{
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)',
              padding: 14,
            }}
          >
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>
              Long-Run Steady-State Distribution (π)
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              {STATES.map((s) => (
                <div key={s} style={{ textAlign: 'center', flex: 1 }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    {s}
                  </div>
                  <div className="mono" style={{ fontSize: '0.96rem', fontWeight: 700, color: 'var(--primary-deep)' }}>
                    {(steadyPct[s] ?? 0).toFixed(1)}%
                  </div>
                </div>
              ))}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 8 }}>
              As n → ∞, P(n) converges toward π regardless of today&apos;s weather.
            </div>
          </div>
        </aside>

        {/* Results Panel */}
        <div className="stack-20">
          {error && (
            <div className="alert alert-danger">
              <div>{error}</div>
            </div>
          )}

          {activeForecast && (
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">
                    <Sparkles size={18} className="card-icon" />
                    {activeForecast.day === 1
                      ? "Tomorrow's Weather Prediction (Day +1)"
                      : `Prediction for Day +${activeForecast.day}`}
                  </h2>
                  <p className="card-desc">
                    Calculated dynamically from <strong style={{ color: 'var(--text-primary)' }}>{prediction?.dataset_name}</strong> using exact matrix multiplication.
                  </p>
                </div>
                <span className="badge-soft-blue mono">
                  n = {activeForecast.day}
                </span>
              </div>

              <div className={`prediction-hero ${activeForecast.most_probable.toLowerCase()}`}>
                <div className="prediction-hero-left">
                  <WeatherIcon condition={activeForecast.most_probable} size={64} />
                  <div>
                    <div className="prediction-hero-eyebrow">Most Probable Weather</div>
                    <div className="prediction-hero-state">{activeForecast.most_probable}</div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                      {mode === 'single'
                        ? `Starting from ${selectedState} today`
                        : 'Starting from custom probability vector P(0)'}
                    </div>
                  </div>
                </div>
                <div className="prediction-hero-conf">
                  <div className="prediction-conf-num tabular">
                    {activeForecast.confidence.toFixed(1)}%
                  </div>
                  <div className="prediction-conf-label">Predicted probability</div>
                </div>
              </div>

              <div className="grid-2" style={{ alignItems: 'center' }}>
                <div className="prob-bar-list">
                  {STATES.map((state) => {
                    const pct = activeForecast.percentages[state] ?? 0;
                    const prob = activeForecast.probabilities[state] ?? 0;
                    const isBest = activeForecast.most_probable === state;
                    return (
                      <div key={state} className="prob-bar-row">
                        <div className="prob-bar-head">
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <WeatherBadge condition={state} />
                            {isBest && <span className="badge-success">Most Likely</span>}
                          </span>
                          <span className="mono">
                            {pct.toFixed(2)}%{' '}
                            <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                              ({prob.toFixed(4)})
                            </span>
                          </span>
                        </div>
                        <div className="prob-bar-track">
                          <div
                            className={`prob-bar-fill ${state.toLowerCase()}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div>
                  <ProbabilityBarChart
                    percentages={activeForecast.percentages}
                    title={`Day +${activeForecast.day} Probability (%)`}
                  />
                </div>
              </div>
            </section>
          )}

          {/* Multi-Day Forecast Strip & Line Chart */}
          {prediction?.forecast && (
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">
                    <CalendarRange size={18} className="card-icon" />
                    {days}-Day Forecast Timeline
                  </h2>
                  <p className="card-desc">
                    Click any future day card to inspect its probability distribution, T^n matrix, and dot-product breakdown.
                  </p>
                </div>
              </div>

              <div className="forecast-strip mb-20">
                {prediction.forecast.map((item) => (
                  <button
                    key={item.day}
                    type="button"
                    className={`forecast-day-card ${Math.min(targetDay, days) === item.day ? 'active' : ''}`}
                    onClick={() => {
                      setTargetDay(item.day);
                      runPrediction(item.day);
                    }}
                  >
                    <div className="forecast-day-label">
                      {item.day === 1 ? 'Tomorrow' : `Day +${item.day}`}
                    </div>
                    <WeatherIcon condition={item.most_probable} size={32} animated={false} />
                    <div className="forecast-day-state">{item.most_probable}</div>
                    <div className="forecast-day-pct">{item.confidence.toFixed(1)}%</div>
                  </button>
                ))}
              </div>

              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 18 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, fontWeight: 700, fontSize: '0.92rem' }}>
                  <TrendingUp size={16} className="card-icon" />
                  <span>Probability Convergence Over {days} {days === 1 ? 'Day' : 'Days'}</span>
                </div>
                <ForecastTrendChart
                  forecast={prediction.forecast}
                  steadyStatePct={steadyPct}
                />
              </div>
            </section>
          )}

          {/* Step-by-Step Formula Breakdown & T^n Matrix */}
          {prediction && (
            <div className="grid-2">
              <section className="card">
                <div className="card-header">
                  <div>
                    <h2 className="card-title">
                      <Calculator size={18} className="card-icon" />
                      Step-by-Step Calculation
                    </h2>
                    <p className="card-desc">
                      Exact row-vector × matrix product for{' '}
                      <span className="mono">{prediction.formula}</span>.
                    </p>
                  </div>
                </div>
                <div className="breakdown-grid">
                  {(prediction.calculation_breakdown || []).map((row) => (
                    <div key={row.state} className="breakdown-row">
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <WeatherBadge condition={row.state} />
                        <div className="breakdown-expr">
                          {row.terms
                            .map((t) => `(${t.p0.toFixed(2)} × ${t.t_entry.toFixed(3)})`)
                            .join(' + ')}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div className="mono" style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--primary-deep)' }}>
                          {row.percentage.toFixed(2)}%
                        </div>
                        <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          = {row.result.toFixed(4)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="card">
                <div className="card-header">
                  <div>
                    <h2 className="card-title">
                      <Grid3x3 size={18} className="card-icon" />
                      Transition Matrix Power (T^{Math.min(targetDay, days)})
                    </h2>
                    <p className="card-desc">
                      {Math.min(targetDay, days)}-step transition probabilities obtained by multiplying T by itself {Math.min(targetDay, days)} time{Math.min(targetDay, days) === 1 ? '' : 's'}.
                    </p>
                  </div>
                </div>
                <TransitionMatrix
                  matrix={activePowerMatrix}
                  showCounts={false}
                  showPercentages={true}
                  highlightRow={mode === 'single' ? selectedState : null}
                />
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
