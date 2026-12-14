import React, { useEffect, useState } from 'react';
import { Html } from '@react-three/drei';

interface Label3DProps {
  position: [number, number, number];
  distanceFactor?: number;
  children: React.ReactNode;
}

/**
 * Reliable 3D spatial label wrapper for React 19 + R3F v9 + Drei v10.
 * Defers portal attachment by one animation frame so the WebGL viewport & camera
 * matrix are initialized first (prevents the first <Html> mount from being dropped)
 * and clamps zIndexRange so labels stay underneath sticky UI navigation.
 */
export const Label3D: React.FC<Label3DProps> = ({
  position,
  distanceFactor = 13,
  children,
}) => {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setReady(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  if (!ready) return null;

  return (
    <Html
      position={position}
      center
      distanceFactor={distanceFactor}
      zIndexRange={[10, 0]}
      style={{ pointerEvents: 'none' }}
    >
      {children}
    </Html>
  );
};
