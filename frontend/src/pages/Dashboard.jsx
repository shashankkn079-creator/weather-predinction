import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Calendar,
  Compass,
  Database,
  Grid3x3,
  Layers,
  Sparkles,
  TrendingUp,
  UploadCloud,
} from 'lucide-react';
import { WeatherBadge, WeatherIcon } from '../components/WeatherIcon.jsx';
import TransitionMatrix from '../components/TransitionMatrix.jsx';
import { DistributionDoughnutChart } from '../components/Charts.jsx';

const STATES = ['Sunny', 'Cloudy', 'Rainy'];

export default function Dashboard({ summary, onNavigate, onSelectPredictState }) {
  if (!summary) return null;

  const { dataset, distribution, transition_matrix, transition_counts, row_totals, steady_state_percentages, streaks, weather_stats, recent_observations, warnings } = summary;
  const latestWeather = dataset.latest_observation?.weather || 'Sunny';
  const latestIdx = STATES.indexOf(latestWeather);
  const nextRow = transition_matrix[latestIdx >= 0 ? latestIdx : 0] || [0, 0, 0];
  const nextProbs = {
    Sunny: Number((nextRow[0] * 100).toFixed(1)),
    Cloudy: Number((nextRow[1] * 100).toFixed(1)),
    Rainy: Number((nextRow[2] * 100).toFixed(1)),
  };
  const mostLikelyIdx = nextRow.indexOf(Math.max(...nextRow));
  const mostLikelyState = STATES[mostLikelyIdx] || 'Sunny';
  const mostLikelyPct = (nextRow[mostLikelyIdx] * 100).toFixed(1);

  return (
    <div className="stack-20">
      {/* Hero Banner */}
      <section className="hero-card">
        <div className="hero-content">
          <div className="hero-badge">
            <Sparkles size={14} />
            <span>First-Order Discrete-Time Markov Chain Engine</span>
          </div>
          <h1 className="hero-title">Weather Prediction Using Markov Chains</h1>
          <p className="hero-desc">
            Analyze historical daily weather observations, construct an empirical transition probability matrix{' '}
            <strong style={{ color: '#fff' }}>T</strong>, and forecast Sunny, Cloudy, and Rainy conditions across single or multiple future days using{' '}
            <span className="mono" style={{ color: '#dbeafe', fontWeight: 600 }}>P(n) = P(0) × T^n</span>.
          </p>
          <div className="hero-actions">
            <button
              type="button"
              className="btn btn-white"
              onClick={() => onNavigate('predict')}
            >
              <Sparkles size={16} />
              <span>Predict Weather</span>
              <ArrowRight size={15} />
            </button>
            <button
              type="button"
              className="btn btn-ghost-white"
              onClick={() => onNavigate('data')}
            >
              <UploadCloud size={16} />
              <span>Upload Historical CSV</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost-white"
              onClick={() => onNavigate('analysis')}
            >
              <TrendingUp size={16} />
              <span>Graphical Analysis</span>
            </button>
          </div>
        </div>

        {/* Live Tomorrow Forecast Preview from Latest Observation */}
        <div className="hero-preview-panel">
          <div className="hero-preview-label">
            <span>Next-Day Forecast</span>
            <span className="mono">From: {latestWeather}</span>
          </div>
          <div className="hero-preview-main">
            <WeatherIcon condition={mostLikelyState} size={52} />
            <div>
              <div className="hero-preview-state">{mostLikelyState}</div>
              <div className="hero-preview-sub">
                {mostLikelyPct}% probability based on {dataset.name}
              </div>
            </div>
          </div>
          <div className="hero-mini-bars">
            {STATES.map((state) => (
              <div key={state} className="hero-mini-row">
                <span>{state}</span>
                <div className="hero-mini-track">
                  <div
                    className={`hero-mini-fill ${state.toLowerCase()}`}
                    style={{ width: `${nextProbs[state]}%` }}
                  />
                </div>
                <span className="mono" style={{ textAlign: 'right' }}>
                  {nextProbs[state].toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {warnings?.length > 0 && (
        <div className="alert alert-warning">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Dataset notes:</strong>
            <ul>
              {warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Three Weather Condition KPI Cards */}
      <section>
        <div className="grid-3">
          {STATES.map((state) => {
            const cls = state.toLowerCase();
            const info = distribution[state] || { count: 0, percentage: 0 };
            const streak = streaks[state] || { longest: 0, expected_markov_run: 0 };
            const stats = weather_stats?.[state] || {};
            return (
              <button
                key={state}
                type="button"
                className={`weather-kpi-card ${cls}`}
                onClick={() => onSelectPredictState(state)}
                title={`Click to forecast from ${state}`}
              >
                <div className="weather-kpi-top">
                  <div>
                    <div className="weather-kpi-label">{state} Conditions</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-faint)', marginTop: 2 }}>
                      Click to predict from {state} →
                    </div>
                  </div>
                  <div className={`weather-kpi-icon-wrap ${cls}`}>
                    <WeatherIcon condition={state} size={36} />
                  </div>
                </div>
                <div className="weather-kpi-value tabular">{info.percentage.toFixed(1)}%</div>
                <div className="weather-kpi-sub">
                  {info.count.toLocaleString()} observed days • Steady π: {(steady_state_percentages?.[state] ?? 0).toFixed(1)}%
                </div>
                <div className="weather-kpi-meta">
                  <span>
                    Max streak: <strong>{streak.longest}d</strong>
                  </span>
                  <span>
                    E[run]: <strong>{streak.expected_markov_run}d</strong>
                  </span>
                  {stats.avg_temperature !== null && stats.avg_temperature !== undefined && (
                    <span>
                      Avg temp: <strong>{stats.avg_temperature}°C</strong>
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Dataset KPI Strip */}
      <section className="grid-4">
        <div className="stat-tile">
          <div className="stat-tile-label">
            <Database size={13} />
            Active Dataset
          </div>
          <div className="stat-tile-value" style={{ fontSize: '1.08rem', wordBreak: 'break-word' }}>
            {dataset.name}
          </div>
          <div className="stat-tile-note">
            {dataset.is_sample ? 'Built-in sample data' : 'User uploaded CSV'}
          </div>
        </div>

        <div className="stat-tile">
          <div className="stat-tile-label">
            <Layers size={13} />
            Observations
          </div>
          <div className="stat-tile-value tabular">{dataset.total_observations.toLocaleString()}</div>
          <div className="stat-tile-note">
            {dataset.total_transitions.toLocaleString()} day-to-day transitions
          </div>
        </div>

        <div className="stat-tile">
          <div className="stat-tile-label">
            <Calendar size={13} />
            Date Coverage
          </div>
          <div className="stat-tile-value" style={{ fontSize: '1.05rem' }}>
            {dataset.date_range?.start && dataset.date_range?.end
              ? `${dataset.date_range.start} → ${dataset.date_range.end}`
              : 'Sequential rows'}
          </div>
          <div className="stat-tile-note">
            {dataset.date_range?.start ? 'Chronologically ordered' : 'No date column provided'}
          </div>
        </div>

        <div className="stat-tile">
          <div className="stat-tile-label">
            <Compass size={13} />
            Chain Status
          </div>
          <div className="stat-tile-value" style={{ fontSize: '1.15rem', color: 'var(--success)' }}>
            {summary.chain_properties?.is_regular ? 'Regular Ergodic' : 'Stochastic Chain'}
          </div>
          <div className="stat-tile-note">
            {summary.chain_properties?.convergence_steps_1e4
              ? `Converges in ~${summary.chain_properties.convergence_steps_1e4} steps`
              : 'Row sums strictly equal 1.00'}
          </div>
        </div>
      </section>

      {/* Matrix Preview & Distribution Chart */}
      <section className="grid-asymmetric">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                <Grid3x3 size={18} className="card-icon" />
                Transition Probability Matrix (T)
              </h2>
              <p className="card-desc">
                One-step conditional probabilities P(tomorrow | today) computed from your dataset.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => onNavigate('analysis')}
            >
              Full Analysis
              <ArrowRight size={13} />
            </button>
          </div>
          <TransitionMatrix
            matrix={transition_matrix}
            counts={transition_counts}
            rowTotals={row_totals}
            showCounts={true}
            showPercentages={true}
            highlightRow={latestWeather}
          />
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                <Activity size={18} className="card-icon" />
                Historical Weather Distribution
              </h2>
              <p className="card-desc">
                Share of Sunny, Cloudy, and Rainy days in the active dataset.
              </p>
            </div>
          </div>
          <DistributionDoughnutChart distribution={distribution} />
        </div>
      </section>

      {/* Recent Historical Observations */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <Calendar size={18} className="card-icon" />
              Latest Historical Observations
            </h2>
            <p className="card-desc">
              Most recent recorded days used to construct the Markov Chain transition counts.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => onNavigate('data')}
          >
            Browse All Rows
            <ArrowRight size={13} />
          </button>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Date</th>
                <th>Weather State</th>
                <th>Temperature</th>
                <th>Humidity</th>
                <th>Precipitation</th>
              </tr>
            </thead>
            <tbody>
              {(recent_observations || []).slice(0, 8).map((row) => (
                <tr key={row.index}>
                  <td className="mono">{row.index}</td>
                  <td className="mono">{row.date || `Day ${row.index}`}</td>
                  <td>
                    <WeatherBadge condition={row.weather} />
                  </td>
                  <td className="tabular">
                    {row.temperature !== null && row.temperature !== undefined
                      ? `${row.temperature}°C`
                      : '—'}
                  </td>
                  <td className="tabular">
                    {row.humidity !== null && row.humidity !== undefined ? `${row.humidity}%` : '—'}
                  </td>
                  <td className="tabular">
                    {row.precipitation !== null && row.precipitation !== undefined
                      ? `${row.precipitation} mm`
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
