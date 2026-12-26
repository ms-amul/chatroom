'use client';

import dynamic from 'next/dynamic';
import { useThemePreference } from '@/app/components/ThemeProvider';

const World = dynamic(() => import('./Globe').then(module => module.World), {
  ssr: false,
  loading: () => null,
});

const darkColors = ['#60A5FA', '#38BDF8', '#34D399', '#818CF8'];
const lightColors = ['#E87545', '#D95B26', '#2B7A78'];
const routes = [
  [-19.8856, -43.9512, -22.9068, -43.1729, 0.14],
  [28.6139, 77.209, 3.139, 101.6869, 0.24],
  [-19.8856, -43.9512, -1.3034, 36.8524, 0.45],
  [1.3521, 103.8198, 35.6762, 139.6503, 0.25],
  [51.5072, -0.1276, 3.139, 101.6869, 0.34],
  [-15.7855, -47.909, 36.1628, -115.1194, 0.32],
  [-33.8688, 151.2093, 22.3193, 114.1694, 0.32],
  [21.3099, -157.8581, 40.7128, -74.006, 0.35],
  [-6.2088, 106.8456, 51.5072, -0.1276, 0.38],
  [11.9866, 8.5718, -15.5954, 39.8838, 0.28],
  [34.0522, -118.2437, 48.8566, 2.3522, 0.28],
  [37.5665, 126.978, 35.6762, 139.6503, 0.14],
  [52.52, 13.405, 22.3193, 114.1694, 0.34],
  [-22.9068, -43.1729, -34.6037, -58.3816, 0.14],
  [40.7128, -74.006, 51.5072, -0.1276, 0.26],
  [25.2048, 55.2708, 19.076, 72.8777, 0.18],
  [19.076, 72.8777, 1.3521, 103.8198, 0.22],
  [35.6762, 139.6503, 37.7749, -122.4194, 0.36],
  [43.6532, -79.3832, 48.8566, 2.3522, 0.26],
  [30.0444, 31.2357, 25.2048, 55.2708, 0.18],
  [-33.9249, 18.4241, 51.5072, -0.1276, 0.38],
  [13.7563, 100.5018, 37.5665, 126.978, 0.22],
  [-37.8136, 144.9631, -36.8485, 174.7633, 0.16],
  [41.0082, 28.9784, 52.52, 13.405, 0.16],
  [19.4326, -99.1332, 25.7617, -80.1918, 0.16],
  [12.9716, 77.5946, 51.5072, -0.1276, 0.36],
];

export default function ReferenceGlobe() {
  const { resolvedTheme } = useThemePreference();
  const isLight = resolvedTheme === 'light';
  const colors = isLight ? lightColors : darkColors;
  const cities = routes.map(([startLat, startLng, endLat, endLng, arcAlt], index) => ({
    order: index + 1,
    startLat, startLng, endLat, endLng, arcAlt,
    color: colors[index % colors.length],
  }));

  return (
    <div className="reference-globe" aria-label="Rotating globe connecting people around the world" role="img">
      <World
        data={cities}
        globeConfig={{
          pointSize: isLight ? 2.1 : 2.3,
          globeColor: isLight ? '#EAE4DA' : '#0F172A',
          showAtmosphere: true,
          atmosphereColor: isLight ? '#E87545' : '#60A5FA',
          atmosphereAltitude: isLight ? 0.14 : 0.16,
          emissive: isLight ? '#D8CFC2' : '#172554',
          emissiveIntensity: isLight ? 0.16 : 0.34,
          shininess: isLight ? 0.88 : 0.95,
          polygonColor: isLight ? 'rgba(84, 71, 58, 0.62)' : 'rgba(186, 210, 255, 0.88)',
          ambientLight: isLight ? '#FFF8F0' : '#93B4F5',
          directionalLeftLight: isLight ? '#FFFFFF' : '#E0ECFF',
          directionalTopLight: isLight ? '#FFF3E6' : '#F0F6FF',
          pointLight: isLight ? '#E87545' : '#60A5FA',
          arcTime: 900,
          arcLength: 0.92,
          rings: 1,
          maxRings: 2,
          initialPosition: { lat: 20, lng: 20 },
          autoRotate: true,
          autoRotateSpeed: 0.35,
        }}
      />
    </div>
  );
}
