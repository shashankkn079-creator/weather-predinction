import React from 'react';
import { WeatherBadge } from './WeatherIcon.jsx';

const STATES = ['Sunny', 'Cloudy', 'Rainy'];

function getCellStyle(prob) {
  const clamped = Math.max(0, Math.min(1, Number(prob) || 0));
  const bgAlpha = 0.06 + clamped * 0.78;
  const isDark = clamped >= 0.56;
  return {
    backgroundColor: `rgba(37, 99, 235, ${bgAlpha.toFixed(3)})`,
    color: isDark ? '#ffffff' : '#0f172a',
    borderColor: `rgba(29, 78, 216, ${(0.08 + clamped * 0.25).toFixed(3)})`,
  };
}

export default function TransitionMatrix({
  matrix,
  counts = null,
  rowTotals = null,
  showCounts = false,
  showPercentages = true,
  highlightRow = null,
}) {
  if (!matrix || matrix.length !== 3) return null;

  return (
    <div className="matrix-wrap">
      <table className="matrix-table" aria-label="Markov Chain transition probability matrix">
        <thead>
          <tr>
            <th className="row-head">From ↓ / To →</th>
            {STATES.map((state) => (
              <th key={state}>{state}</th>
            ))}
            <th>Row Sum</th>
          </tr>
        </thead>
        <tbody>
          {STATES.map((fromState, rIdx) => {
            const row = matrix[rIdx] || [0, 0, 0];
            const sum = row.reduce((acc, v) => acc + Number(v || 0), 0);
            const isHighlighted = highlightRow === fromState;
            return (
              <tr key={fromState}>
                <th className="row-head">
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: isHighlighted ? '2px 4px' : 0,
                      borderRadius: 999,
                      outline: isHighlighted ? '2px solid var(--primary)' : 'none',
                    }}
                  >
                    <WeatherBadge condition={fromState} />
                  </div>
                </th>
                {STATES.map((toState, cIdx) => {
                  const val = Number(row[cIdx] || 0);
                  const countVal = counts?.[rIdx]?.[cIdx];
                  const rowTotal = rowTotals?.[rIdx];
                  return (
                    <td key={toState}>
                      <div
                        className="matrix-cell"
                        style={getCellStyle(val)}
                        title={`P(${toState} | ${fromState}) = ${val.toFixed(4)} (${(val * 100).toFixed(2)}%)${
                          countVal !== undefined ? ` • ${countVal}/${rowTotal ?? ''} days` : ''
                        }`}
                      >
                        <div className="matrix-cell-main">
                          {showPercentages ? `${(val * 100).toFixed(1)}%` : val.toFixed(3)}
                        </div>
                        <div className="matrix-cell-sub mono">
                          {showCounts && countVal !== undefined
                            ? `${countVal} / ${rowTotal ?? 0} obs`
                            : val.toFixed(3)}
                        </div>
                      </div>
                    </td>
                  );
                })}
                <td>
                  <div className="matrix-sum-cell">{sum.toFixed(2)}</div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
