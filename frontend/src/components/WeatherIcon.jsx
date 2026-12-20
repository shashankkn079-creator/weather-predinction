import React from 'react';

export function WeatherIcon({ condition, size = 40, animated = true }) {
  const key = (condition || 'Sunny').toLowerCase();

  if (key === 'sunny') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        aria-label="Sunny"
        role="img"
      >
        <g className={animated ? 'icon-sun-rays' : ''}>
          <line x1="24" y1="4" x2="24" y2="10" stroke="#F59E0B" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="24" y1="38" x2="24" y2="44" stroke="#F59E0B" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="4" y1="24" x2="10" y2="24" stroke="#F59E0B" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="38" y1="24" x2="44" y2="24" stroke="#F59E0B" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="9.86" y1="9.86" x2="14.1" y2="14.1" stroke="#FBBF24" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="33.9" y1="33.9" x2="38.14" y2="38.14" stroke="#FBBF24" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="38.14" y1="9.86" x2="33.9" y2="14.1" stroke="#FBBF24" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="14.1" y1="33.9" x2="9.86" y2="38.14" stroke="#FBBF24" strokeWidth="3.2" strokeLinecap="round" />
        </g>
        <circle cx="24" cy="24" r="10.5" fill="url(#sunGrad)" />
        <defs>
          <radialGradient id="sunGrad" cx="35%" cy="35%" r="70%">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="100%" stopColor="#F59E0B" />
          </radialGradient>
        </defs>
      </svg>
    );
  }

  if (key === 'cloudy') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        aria-label="Cloudy"
        role="img"
      >
        <g className={animated ? 'icon-cloud-float' : ''}>
          <path
            d="M35.5 34H15a8.5 8.5 0 0 1-.8-16.96A10.5 10.5 0 0 1 34.4 19a7.5 7.5 0 0 1 1.1 15Z"
            fill="url(#cloudGradBack)"
          />
          <path
            d="M33.5 35H16a7 7 0 0 1-.6-13.97 8.5 8.5 0 0 1 16.3-1.45A6 6 0 0 1 33.5 35Z"
            fill="url(#cloudGradFront)"
            opacity="0.95"
          />
        </g>
        <defs>
          <linearGradient id="cloudGradBack" x1="10" y1="12" x2="36" y2="35" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#CBD5E1" />
            <stop offset="100%" stopColor="#64748B" />
          </linearGradient>
          <linearGradient id="cloudGradFront" x1="12" y1="16" x2="36" y2="35" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="100%" stopColor="#94A3B8" />
          </linearGradient>
        </defs>
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-label="Rainy"
      role="img"
    >
      <g className={animated ? 'icon-cloud-float' : ''}>
        <path
          d="M35.5 29H14.5a7.8 7.8 0 0 1-.7-15.56 9.6 9.6 0 0 1 18.6-1.4A6.9 6.9 0 0 1 35.5 29Z"
          fill="url(#rainCloudGrad)"
        />
      </g>
      <line
        className={animated ? 'icon-rain-1' : ''}
        x1="17"
        y1="32"
        x2="14.5"
        y2="38"
        stroke="#0284C7"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <line
        className={animated ? 'icon-rain-2' : ''}
        x1="25"
        y1="32"
        x2="22.5"
        y2="38"
        stroke="#2563EB"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <line
        className={animated ? 'icon-rain-3' : ''}
        x1="33"
        y1="32"
        x2="30.5"
        y2="38"
        stroke="#0284C7"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <defs>
        <linearGradient id="rainCloudGrad" x1="10" y1="8" x2="36" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#93C5FD" />
          <stop offset="100%" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function WeatherBadge({ condition }) {
  const cls = (condition || 'Sunny').toLowerCase();
  return (
    <span className={`weather-badge ${cls}`}>
      <WeatherIcon condition={condition} size={15} animated={false} />
      {condition}
    </span>
  );
}
