'use client';

import dynamic from 'next/dynamic';

const World = dynamic(() => import('./Globe').then(module => module.World), {
  ssr: false,
  loading: () => null,
});

const colors = ['#6890D8', '#8EADDf', '#547CC7'];
const cities = [
  [-19.8856, -43.9512, -22.9068, -43.1729, 0.1],
  [28.6139, 77.209, 3.139, 101.6869, 0.2],
  [-19.8856, -43.9512, -1.3034, 36.8524, 0.5],
  [1.3521, 103.8198, 35.6762, 139.6503, 0.2],
  [51.5072, -0.1276, 3.139, 101.6869, 0.3],
  [-15.7855, -47.909, 36.1628, -115.1194, 0.3],
  [-33.8688, 151.2093, 22.3193, 114.1694, 0.3],
  [21.3099, -157.8581, 40.7128, -74.006, 0.3],
  [-6.2088, 106.8456, 51.5072, -0.1276, 0.3],
  [11.9866, 8.5718, -15.5954, 39.8838, 0.3],
  [34.0522, -118.2437, 48.8566, 2.3522, 0.2],
  [37.5665, 126.978, 35.6762, 139.6503, 0.1],
  [52.52, 13.405, 22.3193, 114.1694, 0.3],
  [-22.9068, -43.1729, -34.6037, -58.3816, 0.1],
].map(([startLat, startLng, endLat, endLng, arcAlt], index) => ({
  order: index + 1,
  startLat, startLng, endLat, endLng, arcAlt,
  color: colors[index % colors.length],
}));

export default function ReferenceGlobe() {
  return (
    <div className="reference-globe" aria-label="Rotating globe connecting people around the world" role="img">
      <World
        data={cities}
        globeConfig={{
          pointSize: 2,
          globeColor: '#080a0f',
          showAtmosphere: true,
          atmosphereColor: '#7186ad',
          atmosphereAltitude: 0.1,
          emissive: '#05070b',
          emissiveIntensity: 0.16,
          shininess: 0.75,
          polygonColor: 'rgba(154, 164, 181, 0.72)',
          ambientLight: '#7894cb',
          directionalLeftLight: '#e7efff',
          directionalTopLight: '#ffffff',
          pointLight: '#8EADDF',
          arcTime: 2400,
          arcLength: 0.72,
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
