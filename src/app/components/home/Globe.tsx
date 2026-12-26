"use client";
import { useEffect, useMemo, useRef } from "react";
import { Color, Scene, Fog, PerspectiveCamera, Vector3 } from "three";
import ThreeGlobe from "three-globe";
import { useThree, Canvas, extend, type ThreeElement } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import countries from "./globe.json";
declare module "@react-three/fiber" {
  interface ThreeElements {
    threeGlobe: ThreeElement<typeof ThreeGlobe>;
  }
}

extend({ ThreeGlobe });

const RING_PROPAGATION_SPEED = 3;
const aspect = 1.2;
const cameraZ = 268;

type Position = {
  order: number;
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  arcAlt: number;
  color: string;
};

type GlobePoint = {
  size: number;
  order: number;
  color: (t: number) => string;
  lat: number;
  lng: number;
};

export type GlobeConfig = {
  pointSize?: number;
  globeColor?: string;
  showAtmosphere?: boolean;
  atmosphereColor?: string;
  atmosphereAltitude?: number;
  emissive?: string;
  emissiveIntensity?: number;
  shininess?: number;
  polygonColor?: string;
  ambientLight?: string;
  directionalLeftLight?: string;
  directionalTopLight?: string;
  pointLight?: string;
  arcTime?: number;
  arcLength?: number;
  rings?: number;
  maxRings?: number;
  initialPosition?: {
    lat: number;
    lng: number;
  };
  autoRotate?: boolean;
  autoRotateSpeed?: number;
};

interface WorldProps {
  globeConfig: GlobeConfig;
  data: Position[];
}

export function Globe({ globeConfig, data }: WorldProps) {
  const globeData = useMemo<GlobePoint[]>(() => {
    const arcs = data.filter(arc => [arc.startLat, arc.startLng, arc.endLat, arc.endLng, arc.arcAlt].every(Number.isFinite));
    const points = arcs.flatMap(arc => {
      const rgb = hexToRgb(arc.color);
      if (!rgb) return [];
      const color = (t: number) => `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${1 - t})`;
      return [
        { size: globeConfig.pointSize ?? 1, order: arc.order, color, lat: arc.startLat, lng: arc.startLng },
        { size: globeConfig.pointSize ?? 1, order: arc.order, color, lat: arc.endLat, lng: arc.endLng },
      ];
    });
    return points.filter((point, index, all) =>
      all.findIndex(candidate => candidate.lat === point.lat && candidate.lng === point.lng) === index
    );
  }, [data, globeConfig.pointSize]);

  const globeRef = useRef<ThreeGlobe | null>(null);

  useEffect(() => {
    if (!globeRef.current) return;
    const globeMaterial = globeRef.current.globeMaterial() as unknown as {
      color: Color;
      emissive: Color;
      emissiveIntensity: number;
      shininess: number;
      needsUpdate: boolean;
    };
    globeMaterial.color.set(globeConfig.globeColor ?? "#1d072e");
    globeMaterial.emissive.set(globeConfig.emissive ?? "#000000");
    globeMaterial.emissiveIntensity = globeConfig.emissiveIntensity ?? 0.1;
    globeMaterial.shininess = globeConfig.shininess ?? 0.9;
    globeMaterial.needsUpdate = true;
  }, [globeConfig.emissive, globeConfig.emissiveIntensity, globeConfig.globeColor, globeConfig.shininess]);

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe || !globeData) return;

    globe
      .hexPolygonsData(countries.features)
      .hexPolygonResolution(3)
      .hexPolygonMargin(0.7)
      .showAtmosphere(globeConfig.showAtmosphere ?? true)
      .atmosphereColor(globeConfig.atmosphereColor ?? "#ffffff")
      .atmosphereAltitude(globeConfig.atmosphereAltitude ?? 0.1)
      .hexPolygonColor(() => globeConfig.polygonColor ?? "rgba(255,255,255,0.7)");

    globe
      .arcsData(data.slice(0, 2))
      .arcStartLat((d) => (d as { startLat: number }).startLat * 1)
      .arcStartLng((d) => (d as { startLng: number }).startLng * 1)
      .arcEndLat((d) => (d as { endLat: number }).endLat * 1)
      .arcEndLng((d) => (d as { endLng: number }).endLng * 1)
      .arcColor((entry: object) => (entry as Position).color)
      .arcAltitude((e) => {
        return (e as { arcAlt: number }).arcAlt * 1;
      })
      .arcStroke(() => 0.45)
      .arcDashLength(globeConfig.arcLength ?? 0.92)
      .arcDashInitialGap((e) => ((e as { order: number }).order % 2) * 0.45)
      .arcDashGap(10)
      .arcDashAnimateTime(() => globeConfig.arcTime ?? 900);

    globe
      .pointsData([])
      .pointsMerge(true)
      .pointAltitude(0.0)
      .pointRadius(2);

    globe
      .ringsData([])
      .ringColor((entry: object) => (progress: number) => (entry as GlobePoint).color(progress))
      .ringMaxRadius(globeConfig.maxRings ?? 3)
      .ringPropagationSpeed(RING_PROPAGATION_SPEED)
      .ringRepeatPeriod(
        ((globeConfig.arcTime ?? 2000) * (globeConfig.arcLength ?? 0.9)) / (globeConfig.rings ?? 1)
      );
  }, [data, globeConfig.arcLength, globeConfig.arcTime, globeConfig.atmosphereAltitude, globeConfig.atmosphereColor, globeConfig.maxRings, globeConfig.polygonColor, globeConfig.rings, globeConfig.showAtmosphere, globeData]);

  useEffect(() => {
    if (!globeRef.current || !globeData || data.length === 0) return;

    let cursor = 0;
    const stepMs = Math.max(850, globeConfig.arcTime ?? 900);
    const interval = setInterval(() => {
      if (!globeRef.current || !globeData) return;
      const activeArcs =
        data.length <= 2
          ? data
          : [data[cursor % data.length], data[(cursor + 1) % data.length]];
      cursor = (cursor + 2) % data.length;

      globeRef.current.arcsData(activeArcs);

      const ringIndexes = genRandomNumbers(
        0,
        globeData.length,
        Math.min(4, globeData.length)
      );
      globeRef.current.ringsData(
        globeData.filter((_, index) => ringIndexes.includes(index))
      );
    }, stepMs);

    return () => {
      clearInterval(interval);
    };
  }, [data, globeConfig.arcTime, globeData]);

  return (
    <>
      <threeGlobe ref={globeRef} />
    </>
  );
}

export function WebGLRendererConfig() {
  const { gl } = useThree();

  useEffect(() => {
    gl.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    gl.setClearColor(0xffaaff, 0);
  }, [gl]);

  return null;
}

export function World(props: WorldProps) {
  const { globeConfig } = props;
  const scene = useMemo(() => {
    const nextScene = new Scene();
    nextScene.fog = new Fog(0xffffff, 400, 2000);
    return nextScene;
  }, []);
  const camera = useMemo(() => new PerspectiveCamera(50, aspect, 120, 1800), []);
  return (
    <Canvas dpr={[1, 1.5]} scene={scene} camera={camera}>
      <WebGLRendererConfig />
      <ambientLight color={globeConfig.ambientLight} intensity={0.6} />
      <directionalLight
        color={globeConfig.directionalLeftLight}
        position={new Vector3(-400, 100, 400)}
      />
      <directionalLight
        color={globeConfig.directionalTopLight}
        position={new Vector3(-200, 500, 200)}
      />
      <pointLight
        color={globeConfig.pointLight}
        position={new Vector3(-200, 500, 200)}
        intensity={0.8}
      />
      <Globe {...props} />
      <OrbitControls
        enablePan={false}
        enableZoom={false}
        minDistance={cameraZ}
        maxDistance={cameraZ}
        autoRotateSpeed={1}
        autoRotate={true}
        minPolarAngle={Math.PI / 3.5}
        maxPolarAngle={Math.PI - Math.PI / 3}
      />
    </Canvas>
  );
}

export function hexToRgb(hex: string) {
  const shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
  hex = hex.replace(shorthandRegex, function (m, r, g, b) {
    return r + r + g + g + b + b;
  });

  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : null;
}

export function genRandomNumbers(min: number, max: number, count: number) {
  const arr = [];
  while (arr.length < count) {
    const r = Math.floor(Math.random() * (max - min)) + min;
    if (arr.indexOf(r) === -1) arr.push(r);
  }

  return arr;
}
