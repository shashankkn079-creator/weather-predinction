import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Calendar,
  CheckCircle2,
  Grid3x3,
  PieChart,
  Sigma,
  TrendingUp,
} from 'lucide-react';
import TransitionMatrix from '../components/TransitionMatrix.jsx';
import {
  DistributionDoughnutChart,
  EmpiricalVsSteadyChart,
  MonthlyStackedChart,
  TransitionComparisonChart,
} from '../components/Charts.jsx';
import { WeatherBadge } from '../components/WeatherIcon.jsx';

const STATES = ['Sunny', 'Cloudy', 'Rainy'];
const POWER_OPTIONS = ['1', '2', '3', '7', '14'];

export default function Analysis({ summary }) {
  const [selectedPower, setSelectedPower] = useState('1');
  const [displayMode, setDisplayMode] = useState('percent'); // 'percent' | 'decimal'

  if (!summary) return null;

  const {
    distribution,
    transition_counts,
    row_totals,
    matrix_powers,
    steady_state_percentages,
    streaks,
    monthly_distribution,
    chain_properties,
    dataset,
  } = summary;

  const activeMatrix = matrix_powers?.[selectedPower] || summary.transition_matrix;

  return (
    <div className="stack-20">
      <div className="page-header">
        <div>
          <h1 className="page-title">Graphical Analysis &amp; Markov Matrix</h1>
          <p className="page-subtitle">
            Explore transition probabilities, matrix powers <span className="mono">T^n</span>, weather distributions, and stationary properties for{' '}
            <strong>{dataset.name}</strong>.
          </p>
        </div>
        <span className="badge-soft-blue">
          {dataset.total_observations.toLocaleString()} observations analyzed
        </span>
      </div>

      {/* Transition Matrix with Power Selector */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <Grid3x3 size={18} className="card-icon" />
              Transition Probability Matrix (T^{selectedPower})
            </h2>
            <p className="card-desc">
              {selectedPower === '1'
                ? 'One-step empirical transition probabilities with raw observation counts.'
                : `${selectedPower}-step transition probabilities showing how rows converge toward the steady-state distribution π.`}
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <div className="segmented" role="group" aria-label="Matrix power selector">
              {POWER_OPTIONS.map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`segmented-btn mono ${selectedPower === p ? 'active' : ''}`}
                  onClick={() => setSelectedPower(p)}
                >
                  T^{p}
                </button>
              ))}
            </div>
            <div className="segmented">
              <button
                type="button"
                className={`segmented-btn ${displayMode === 'percent' ? 'active' : ''}`}
                onClick={() => setDisplayMode('percent')}
              >
                %
              </button>
              <button
                type="button"
                className={`segmented-btn ${displayMode === 'decimal' ? 'active' : ''}`}
                onClick={() => setDisplayMode('decimal')}
              >
                0.00
              </button>
            </div>
          </div>
        </div>
        <TransitionMatrix
          matrix={activeMatrix}
          counts={selectedPower === '1' ? transition_counts : null}
          rowTotals={selectedPower === '1' ? row_totals : null}
          showCounts={selectedPower === '1'}
          showPercentages={displayMode === 'percent'}
        />
      </section>

      {/* Probability Charts */}
      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                <BarChart3 size={18} className="card-icon" />
                Conditional Transition Probabilities
              </h2>
              <p className="card-desc">
                Next-day probability comparison grouped by today&apos;s weather state (for T^{selectedPower}).
              </p>
            </div>
          </div>
          <TransitionComparisonChart matrix={activeMatrix} />
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                <PieChart size={18} className="card-icon" />
                Overall Weather Distribution
              </h2>
              <p className="card-desc">
                Total count and proportion of Sunny, Cloudy, and Rainy days observed.
              </p>
            </div>
          </div>
          <DistributionDoughnutChart distribution={distribution} />
        </section>
      </div>

      {/* Empirical vs Steady-State & Markov Properties */}
      <div className="grid-asymmetric">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                <TrendingUp size={18} className="card-icon" />
                Observed vs. Steady-State Distribution (π)
              </h2>
              <p className="card-desc">
                Comparing empirical historical frequency against the theoretical equilibrium π = π × T.
              </p>
            </div>
          </div>
          <EmpiricalVsSteadyChart
            distribution={distribution}
            steadyStatePct={steady_state_percentages}
          />
        </section>

        <section className="card stack-20">
          <div>
            <h2 className="card-title" style={{ marginBottom: 4 }}>
              <Sigma size={18} className="card-icon" />
              Markov Chain Properties
            </h2>
            <p className="card-desc">
              Structural diagnostics computed directly from matrix T.
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="stat-tile" style={{ padding: 12 }}>
              <div className="stat-tile-label">Stochastic</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: chain_properties?.is_stochastic ? 'var(--success)' : 'var(--danger)' }}>
                <CheckCircle2 size={16} />
                {chain_properties?.is_stochastic ? 'Valid (Σ=1)' : 'Invalid'}
              </div>
            </div>
            <div className="stat-tile" style={{ padding: 12 }}>
              <div className="stat-tile-label">Irreducible</div>
              <div style={{ fontWeight: 700, color: chain_properties?.is_irreducible ? 'var(--success)' : 'var(--warning)' }}>
                {chain_properties?.is_irreducible ? 'Yes (all reachable)' : 'No (reducible)'}
              </div>
            </div>
            <div className="stat-tile" style={{ padding: 12 }}>
              <div className="stat-tile-label">Regular Chain</div>
              <div style={{ fontWeight: 700, color: chain_properties?.is_regular ? 'var(--primary)' : 'var(--text-secondary)' }}>
                {chain_properties?.is_regular ? 'Yes (ergodic)' : 'No'}
              </div>
            </div>
            <div className="stat-tile" style={{ padding: 12 }}>
              <div className="stat-tile-label">Convergence</div>
              <div className="mono" style={{ fontWeight: 700, color: 'var(--primary-deep)' }}>
                {chain_properties?.convergence_steps_1e4
                  ? `${chain_properties.convergence_steps_1e4} steps`
                  : 'N/A'}
              </div>
            </div>
          </div>

          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>State</th>
                  <th>Longest</th>
                  <th>Avg Run</th>
                  <th>Markov E[run]</th>
                  <th>Return Time</th>
                </tr>
              </thead>
              <tbody>
                {STATES.map((s) => (
                  <tr key={s}>
                    <td>
                      <WeatherBadge condition={s} />
                    </td>
                    <td className="mono">{streaks?.[s]?.longest ?? 0}d</td>
                    <td className="mono">{streaks?.[s]?.observed_avg ?? 0}d</td>
                    <td className="mono">{streaks?.[s]?.expected_markov_run ?? 0}d</td>
                    <td className="mono">
                      {chain_properties?.mean_recurrence_days?.[s]
                        ? `${chain_properties.mean_recurrence_days[s]}d`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Monthly Weather Breakdown */}
      {monthly_distribution?.length > 0 && (
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                <Calendar size={18} className="card-icon" />
                Monthly Weather Composition
              </h2>
              <p className="card-desc">
                Stacked distribution of Sunny, Cloudy, and Rainy days across each recorded month.
              </p>
            </div>
          </div>
          <MonthlyStackedChart monthly={monthly_distribution} />
        </section>
      )}

      {/* Raw Transition Count Matrix */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <Activity size={18} className="card-icon" />
              Observed Transition Frequency Matrix (Counts C)
            </h2>
            <p className="card-desc">
              Number of consecutive day pairs (state i → state j) counted directly from the dataset.
            </p>
          </div>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>From State (Day t)</th>
                <th>→ Sunny</th>
                <th>→ Cloudy</th>
                <th>→ Rainy</th>
                <th>Row Total</th>
              </tr>
            </thead>
            <tbody>
              {STATES.map((state, rIdx) => (
                <tr key={state}>
                  <td>
                    <WeatherBadge condition={state} />
                  </td>
                  {STATES.map((col, cIdx) => (
                    <td key={col} className="mono" style={{ fontWeight: 600 }}>
                      {transition_counts?.[rIdx]?.[cIdx] ?? 0}
                    </td>
                  ))}
                  <td className="mono" style={{ fontWeight: 800, color: 'var(--primary-deep)' }}>
                    {row_totals?.[rIdx] ?? 0}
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
