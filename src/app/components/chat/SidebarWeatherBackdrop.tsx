'use client';

import type { SidebarWeatherPreset } from '@/lib/siteTheme';

export default function SidebarWeatherBackdrop({
  preset,
}: {
  preset: SidebarWeatherPreset;
}) {
  if (!preset || preset === 'none') {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className={`sidebar-weather-backdrop sidebar-weather-${preset} pointer-events-none absolute inset-0 overflow-hidden`}
    >
      {preset === 'sunshine' && (
        <>
          <span className="sidebar-sun-layer" />
          <span className="sidebar-sun-pulse" />
        </>
      )}

      {preset === 'snowfall' && (
        <>
          <span className="sidebar-snow-layer sidebar-snow-far" />
          <span className="sidebar-snow-layer sidebar-snow-near" />
        </>
      )}

      {preset === 'rainfall' && (
        <>
          <span className="sidebar-rain-mist" />
          <span className="sidebar-rain-layer sidebar-rain-far" />
          <span className="sidebar-rain-layer sidebar-rain-near" />
        </>
      )}

      {preset === 'thunderstorm' && (
        <>
          <span className="sidebar-storm-canopy" />
          <span className="sidebar-storm-layer sidebar-storm-far" />
          <span className="sidebar-storm-layer sidebar-storm-near" />
          <span className="sidebar-thunder-flash" />
          <svg className="sidebar-thunder-bolt" viewBox="0 0 64 76" fill="none">
            <path d="M38 2L22 31h12L21 58l23-32H31L38 2z" fill="url(#boltGrad)" />
            <defs>
              <linearGradient id="boltGrad" x1="28" y1="2" x2="28" y2="58" gradientUnits="userSpaceOnUse">
                <stop stopColor="#F8FAFC" stopOpacity="0.98" />
                <stop offset="1" stopColor="#93C5FD" stopOpacity="0.45" />
              </linearGradient>
            </defs>
          </svg>
        </>
      )}

      {preset === 'cloudy' && (
        <>
          <span className="sidebar-cloud-band sidebar-cloud-band-a" />
          <span className="sidebar-cloud-band sidebar-cloud-band-b" />
        </>
      )}
    </div>
  );
}
