import React from 'react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Title,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const COLORS = {
  Sunny: {
    solid: '#f59e0b',
    light: 'rgba(245, 158, 11, 0.16)',
    border: '#d97706',
  },
  Cloudy: {
    solid: '#64748b',
    light: 'rgba(100, 116, 139, 0.16)',
    border: '#475569',
  },
  Rainy: {
    solid: '#0284c7',
    light: 'rgba(2, 132, 199, 0.16)',
    border: '#0369a1',
  },
};

const baseFont = {
  family: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
};

export function ProbabilityBarChart({ percentages, title = 'Probability (%)' }) {
  const states = ['Sunny', 'Cloudy', 'Rainy'];
  const data = {
    labels: states,
    datasets: [
      {
        label: title,
        data: states.map((s) => Number(percentages?.[s] ?? 0)),
        backgroundColor: states.map((s) => COLORS[s].solid),
        borderColor: states.map((s) => COLORS[s].border),
        borderWidth: 1.5,
        borderRadius: 10,
        maxBarThickness: 64,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#0f172a',
        titleFont: { ...baseFont, weight: '600' },
        bodyFont: baseFont,
        padding: 10,
        cornerRadius: 8,
        callbacks: {
          label: (ctx) => `${ctx.parsed.y.toFixed(2)}%`,
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        max: 100,
        grid: { color: '#e2e8f0' },
        ticks: {
          font: baseFont,
          color: '#64748b',
          callback: (value) => `${value}%`,
        },
      },
      x: {
        grid: { display: false },
        ticks: {
          font: { ...baseFont, weight: '600' },
          color: '#334155',
        },
      },
    },
  };

  return (
    <div className="chart-box">
      <Bar data={data} options={options} />
    </div>
  );
}

export function ForecastTrendChart({ forecast, steadyStatePct = null }) {
  const labels = (forecast || []).map((f) => (f.day === 1 ? 'Day +1' : `Day +${f.day}`));
  const datasets = ['Sunny', 'Cloudy', 'Rainy'].map((state) => ({
    label: state,
    data: (forecast || []).map((f) => Number(f.percentages?.[state] ?? 0)),
    borderColor: COLORS[state].solid,
    backgroundColor: COLORS[state].light,
    borderWidth: 2.6,
    pointRadius: forecast?.length > 18 ? 2.5 : 4,
    pointHoverRadius: 6,
    tension: 0.34,
    fill: false,
  }));

  if (steadyStatePct && forecast?.length >= 3) {
    datasets.push({
      label: 'Sunny (Steady π)',
      data: forecast.map(() => Number(steadyStatePct.Sunny ?? 0)),
      borderColor: 'rgba(245, 158, 11, 0.45)',
      borderDash: [5, 5],
      borderWidth: 1.5,
      pointRadius: 0,
      fill: false,
    });
  }

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        position: 'top',
        labels: {
          usePointStyle: true,
          pointStyle: 'circle',
          boxWidth: 8,
          font: { ...baseFont, size: 12, weight: '600' },
          color: '#334155',
        },
      },
      tooltip: {
        backgroundColor: '#0f172a',
        titleFont: { ...baseFont, weight: '600' },
        bodyFont: baseFont,
        padding: 10,
        cornerRadius: 8,
        callbacks: {
          label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y.toFixed(2)}%`,
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        max: 100,
        grid: { color: '#e2e8f0' },
        ticks: {
          font: baseFont,
          color: '#64748b',
          callback: (val) => `${val}%`,
        },
      },
      x: {
        grid: { display: false },
        ticks: {
          font: baseFont,
          color: '#64748b',
          maxRotation: 0,
          autoSkip: true,
        },
      },
    },
  };

  return (
    <div className="chart-box tall">
      <Line data={{ labels, datasets }} options={options} />
    </div>
  );
}

export function DistributionDoughnutChart({ distribution }) {
  const states = ['Sunny', 'Cloudy', 'Rainy'];
  const data = {
    labels: states,
    datasets: [
      {
        data: states.map((s) => Number(distribution?.[s]?.count ?? 0)),
        backgroundColor: states.map((s) => COLORS[s].solid),
        borderColor: '#ffffff',
        borderWidth: 3,
        hoverOffset: 8,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '64%',
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          usePointStyle: true,
          pointStyle: 'circle',
          padding: 16,
          font: { ...baseFont, size: 12, weight: '600' },
          color: '#334155',
        },
      },
      tooltip: {
        backgroundColor: '#0f172a',
        padding: 10,
        cornerRadius: 8,
        callbacks: {
          label: (ctx) => {
            const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
            const pct = total ? ((ctx.parsed / total) * 100).toFixed(1) : '0.0';
            return `${ctx.label}: ${ctx.parsed} days (${pct}%)`;
          },
        },
      },
    },
  };

  return (
    <div className="chart-box">
      <Doughnut data={data} options={options} />
    </div>
  );
}

export function EmpiricalVsSteadyChart({ distribution, steadyStatePct }) {
  const states = ['Sunny', 'Cloudy', 'Rainy'];
  const data = {
    labels: states,
    datasets: [
      {
        label: 'Historical Observation (%)',
        data: states.map((s) => Number(distribution?.[s]?.percentage ?? 0)),
        backgroundColor: '#2563eb',
        borderRadius: 8,
        maxBarThickness: 42,
      },
      {
        label: 'Steady-State π (%)',
        data: states.map((s) => Number(steadyStatePct?.[s] ?? 0)),
        backgroundColor: '#38bdf8',
        borderRadius: 8,
        maxBarThickness: 42,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          usePointStyle: true,
          pointStyle: 'circle',
          font: { ...baseFont, size: 12, weight: '600' },
          color: '#334155',
        },
      },
      tooltip: {
        backgroundColor: '#0f172a',
        padding: 10,
        cornerRadius: 8,
        callbacks: {
          label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y.toFixed(2)}%`,
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        max: Math.max(
          60,
          Math.ceil(
            Math.max(
              ...states.map((s) => Number(distribution?.[s]?.percentage ?? 0)),
              ...states.map((s) => Number(steadyStatePct?.[s] ?? 0))
            ) / 10
          ) * 10 + 10
        ),
        grid: { color: '#e2e8f0' },
        ticks: {
          font: baseFont,
          color: '#64748b',
          callback: (val) => `${val}%`,
        },
      },
      x: {
        grid: { display: false },
        ticks: { font: { ...baseFont, weight: '600' }, color: '#334155' },
      },
    },
  };

  return (
    <div className="chart-box">
      <Bar data={data} options={options} />
    </div>
  );
}

export function MonthlyStackedChart({ monthly }) {
  const labels = (monthly || []).map((m) => m.label);
  const datasets = ['Sunny', 'Cloudy', 'Rainy'].map((state) => ({
    label: state,
    data: (monthly || []).map((m) => m.counts?.[state] ?? 0),
    backgroundColor: COLORS[state].solid,
    borderRadius: 4,
  }));

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          usePointStyle: true,
          pointStyle: 'circle',
          font: { ...baseFont, size: 12, weight: '600' },
          color: '#334155',
        },
      },
      tooltip: {
        backgroundColor: '#0f172a',
        padding: 10,
        cornerRadius: 8,
      },
    },
    scales: {
      x: {
        stacked: true,
        grid: { display: false },
        ticks: { font: baseFont, color: '#64748b' },
      },
      y: {
        stacked: true,
        beginAtZero: true,
        grid: { color: '#e2e8f0' },
        ticks: {
          font: baseFont,
          color: '#64748b',
          precision: 0,
        },
      },
    },
  };

  return (
    <div className="chart-box tall">
      <Bar data={{ labels, datasets }} options={options} />
    </div>
  );
}

export function TransitionComparisonChart({ matrix }) {
  const states = ['Sunny', 'Cloudy', 'Rainy'];
  const data = {
    labels: states.map((s) => `If Today is ${s}`),
    datasets: states.map((nextState, colIdx) => ({
      label: `→ ${nextState}`,
      data: states.map((_, rowIdx) => Number(((matrix?.[rowIdx]?.[colIdx] ?? 0) * 100).toFixed(2))),
      backgroundColor: COLORS[nextState].solid,
      borderRadius: 6,
      maxBarThickness: 36,
    })),
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          usePointStyle: true,
          pointStyle: 'circle',
          font: { ...baseFont, size: 12, weight: '600' },
          color: '#334155',
        },
      },
      tooltip: {
        backgroundColor: '#0f172a',
        padding: 10,
        cornerRadius: 8,
        callbacks: {
          label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y.toFixed(2)}%`,
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        max: 100,
        grid: { color: '#e2e8f0' },
        ticks: {
          font: baseFont,
          color: '#64748b',
          callback: (val) => `${val}%`,
        },
      },
      x: {
        grid: { display: false },
        ticks: { font: { ...baseFont, weight: '600' }, color: '#334155' },
      },
    },
  };

  return (
    <div className="chart-box">
      <Bar data={data} options={options} />
    </div>
  );
}
