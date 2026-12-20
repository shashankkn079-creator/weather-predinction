import React from 'react';
import {
  BookOpen,
  Compass,
  Cpu,
  Globe2,
  Layers,
  Sigma,
  Target,
  TrendingUp,
} from 'lucide-react';
import TransitionMatrix from '../components/TransitionMatrix.jsx';

export default function About({ summary, onNavigate }) {
  return (
    <div className="stack-20">
      <div className="page-header">
        <div>
          <h1 className="page-title">About the Project</h1>
          <p className="page-subtitle">
            Understanding Markov Chain probability theory, the mathematical formulation, methodology, and real-world applications.
          </p>
        </div>
      </div>

      {/* Introduction Card */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <BookOpen size={18} className="card-icon" />
              What Is a Markov Chain?
            </h2>
          </div>
        </div>
        <p style={{ margin: '0 0 12px', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          A <strong>Markov Chain</strong> is a stochastic mathematical model describing a sequence of possible events in which the probability of moving to the next state depends <strong>only on the current state</strong>—not on the full sequence of states that preceded it. This fundamental rule is known as the <strong>Markov property</strong> (or memorylessness):
        </p>
        <div className="math-display">
          <div className="math-display-eq">
            P(X<sub>t+1</sub> = j | X<sub>t</sub> = i, X<sub>t-1</sub>, …, X<sub>0</sub>) = P(X<sub>t+1</sub> = j | X<sub>t</sub> = i) = T<sub>ij</sub>
          </div>
          <div className="math-display-caption">
            The weather tomorrow depends probabilistically on today&apos;s weather state over the finite state space S = {'{Sunny, Cloudy, Rainy}'}.
          </div>
        </div>
        <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
          Because real atmospheric patterns exhibit strong short-term persistence (a rainy day is more likely to follow another rainy or cloudy day), a first-order Markov Chain offers an intuitive, transparent, and mathematically rigorous baseline model for probabilistic weather forecasting.
        </p>
      </section>

      {/* Mathematical Formula Section */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <Sigma size={18} className="card-icon" />
              The Multi-Step Prediction Formula
            </h2>
            <p className="card-desc">
              How multi-day weather forecasts and steady-state probabilities are computed inside the Python Flask backend.
            </p>
          </div>
        </div>

        <div className="math-display">
          <div className="math-display-eq">P(n) = P(0) × T<sup>n</sup></div>
          <div className="math-display-caption">
            Chapman–Kolmogorov matrix equation implemented with NumPy matrix exponentiation (<code>numpy.linalg.matrix_power</code>).
          </div>
        </div>

        <div className="grid-3">
          <div className="step-card" style={{ background: 'var(--bg-subtle)' }}>
            <h3 style={{ margin: '0 0 6px', fontSize: '0.96rem', color: 'var(--primary-deep)' }}>
              P(0) — Initial State Vector
            </h3>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              A 1×3 probability vector representing today&apos;s weather: <span className="mono">[1, 0, 0]</span> for Sunny,{' '}
              <span className="mono">[0, 1, 0]</span> for Cloudy, or <span className="mono">[0, 0, 1]</span> for Rainy (or any custom weighted distribution summing to 1).
            </p>
          </div>

          <div className="step-card" style={{ background: 'var(--bg-subtle)' }}>
            <h3 style={{ margin: '0 0 6px', fontSize: '0.96rem', color: 'var(--primary-deep)' }}>
              T — Transition Matrix (3×3)
            </h3>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              Each entry <span className="mono">T[i][j] = C[i][j] / ΣC[i][k]</span> measures the empirical frequency of transitioning from state <em>i</em> on day <em>t</em> to state <em>j</em> on day <em>t+1</em>. Every row sums to 1.
            </p>
          </div>

          <div className="step-card" style={{ background: 'var(--bg-subtle)' }}>
            <h3 style={{ margin: '0 0 6px', fontSize: '0.96rem', color: 'var(--primary-deep)' }}>
              P(n) &amp; Steady-State π
            </h3>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
              Multiplying <span className="mono">P(0)</span> by <span className="mono">T^n</span> yields weather probabilities <em>n</em> days ahead. As <span className="mono">n → ∞</span>, regular chains converge to the stationary vector <span className="mono">π = π × T</span>.
            </p>
          </div>
        </div>

        {summary?.transition_matrix && (
          <div style={{ marginTop: 18 }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>
              Live Transition Matrix Calculated from Active Dataset ({summary.dataset.name}):
            </div>
            <TransitionMatrix
              matrix={summary.transition_matrix}
              counts={summary.transition_counts}
              rowTotals={summary.row_totals}
              showCounts={true}
              showPercentages={true}
            />
          </div>
        )}
      </section>

      {/* Methodology Pipeline */}
      <section>
        <h2 className="page-title" style={{ fontSize: '1.25rem', marginBottom: 14 }}>
          Project Methodology
        </h2>
        <div className="grid-4">
          <div className="step-card">
            <div className="step-num">1</div>
            <h3 style={{ margin: '0 0 6px', fontSize: '0.96rem' }}>Data Ingestion</h3>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
              Load historical weather CSV datasets, validate headers and allowed labels, handle missing dates, and sort chronologically.
            </p>
          </div>

          <div className="step-card">
            <div className="step-num">2</div>
            <h3 style={{ margin: '0 0 6px', fontSize: '0.96rem' }}>Transition Counting</h3>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
              Pair every consecutive observation <span className="mono">(day t, day t+1)</span> to populate the 3×3 frequency matrix C.
            </p>
          </div>

          <div className="step-card">
            <div className="step-num">3</div>
            <h3 style={{ margin: '0 0 6px', fontSize: '0.96rem' }}>Matrix Normalization</h3>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
              Divide each row by its total outgoing transitions to obtain the row-stochastic transition probability matrix T.
            </p>
          </div>

          <div className="step-card">
            <div className="step-num">4</div>
            <h3 style={{ margin: '0 0 6px', fontSize: '0.96rem' }}>Forecast &amp; Visualize</h3>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
              Compute <span className="mono">P(n) = P(0) × T^n</span> for 1–30 days ahead, stationary π, and display interactive Chart.js visuals.
            </p>
          </div>
        </div>
      </section>

      {/* Objectives & Applications */}
      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                <Target size={18} className="card-icon" />
                Project Objectives
              </h2>
            </div>
          </div>
          <ul style={{ margin: 0, paddingLeft: 20, color: 'var(--text-secondary)', lineHeight: 1.85, fontSize: '0.9rem' }}>
            <li>Demonstrate a genuine, transparent Markov Chain implementation with zero hardcoded predictions.</li>
            <li>Calculate transition probabilities dynamically from user-uploaded historical CSV files.</li>
            <li>Enable single-day and multi-day weather forecasting via <span className="mono">P(n) = P(0) × T^n</span>.</li>
            <li>Visualize probability curves, state distributions, and transition matrices using Chart.js.</li>
            <li>Provide strict CSV validation, error reporting, and responsive desktop/mobile design.</li>
          </ul>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">
                <Globe2 size={18} className="card-icon" />
                Real-World Applications
              </h2>
            </div>
          </div>
          <ul style={{ margin: 0, paddingLeft: 20, color: 'var(--text-secondary)', lineHeight: 1.85, fontSize: '0.9rem' }}>
            <li><strong>Agriculture &amp; Irrigation:</strong> Estimating wet/dry spell lengths to schedule planting and watering.</li>
            <li><strong>Renewable Energy:</strong> Modeling solar irradiance and cloud-cover transitions for grid planning.</li>
            <li><strong>Event &amp; Logistics Planning:</strong> Assessing short-range rain risk using local historical patterns.</li>
            <li><strong>Hydrology &amp; Climate Modeling:</strong> Analyzing recurrence times and seasonal rainfall clustering.</li>
            <li><strong>Beyond Weather:</strong> Finance regime shifts, NLP text prediction, queuing systems, and PageRank.</li>
          </ul>
        </section>
      </div>

      {/* Tech Stack Summary */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              <Cpu size={18} className="card-icon" />
              Technology Stack &amp; Architecture
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onNavigate('predict')}
          >
            <TrendingUp size={14} />
            Try the Predictor
          </button>
        </div>
        <div className="grid-4">
          <div className="stat-tile">
            <div className="stat-tile-label"><Layers size={13} /> Frontend</div>
            <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>React.js + Vite</div>
            <div className="stat-tile-note">Responsive CSS Grid &amp; Flex</div>
          </div>
          <div className="stat-tile">
            <div className="stat-tile-label"><TrendingUp size={13} /> Visualization</div>
            <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>Chart.js</div>
            <div className="stat-tile-note">Bar, Line, Doughnut &amp; Stacked</div>
          </div>
          <div className="stat-tile">
            <div className="stat-tile-label"><Compass size={13} /> Backend API</div>
            <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>Python Flask</div>
            <div className="stat-tile-note">REST endpoints + CSV validation</div>
          </div>
          <div className="stat-tile">
            <div className="stat-tile-label"><Sigma size={13} /> Computation</div>
            <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>NumPy</div>
            <div className="stat-tile-note">Exact T^n &amp; steady-state π</div>
          </div>
        </div>
      </section>
    </div>
  );
}
