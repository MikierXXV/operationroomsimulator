import * as THREE from 'three';

export function steel(color: THREE.Color, rough = 0.28): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: 1.0,
    roughness: rough,
    envMapIntensity: 1.4, // refleja con fuerza el environment map (acero pulido)
  });
}

export function matte(hex: string, rough = 0.85): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex),
    metalness: 0.05,
    roughness: rough,
    envMapIntensity: 0.6,
  });
}
