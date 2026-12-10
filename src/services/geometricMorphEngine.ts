/**
 * Geometric Morph Engine
 * Parametric topological morphing for S.O.S. Visual Spectrum Renderer.
 * Supports LLM-assigned target geometries with smooth interpolation.
 *
 * Geometries:
 * - torus (default)
 * - infinity (Lemniscate of Bernoulli)
 * - hamiltonian (spherical grid vertex traversal)
 * - triangular (tetrahedral lattice snapping)
 * - helix, mobius, sphere (extensions)
 *
 * Driven by state.gravityPull, state.toroidalWeave, and targetState from neural/LLM layer.
 */

import * as THREE from 'three';

export type GeometryType = 'torus' | 'infinity' | 'hamiltonian' | 'triangular' | 'helix' | 'mobius' | 'sphere';

export interface TargetState {
  geometry: GeometryType;
  // extensible for future LLM parameters
  scale?: number;
  twist?: number;
}

export interface MorphState {
  gravityPull: number;
  toroidalWeave: number;
  // other modulators from envState / sentiment
}

export interface MorphParticle {
  mesh: THREE.Mesh | THREE.Points; // or InstancedMesh in full integration
  idx: number;
  theta: number;
  phi: number;
  material?: { uniforms: { uTime: { value: number }; uGravity: { value: number } } };
}

export class GeometricMorphEngine {
  private particles: MorphParticle[] = [];
  public targetState: TargetState = { geometry: 'torus' };
  public state: MorphState = { gravityPull: 1, toroidalWeave: 1 };

  constructor() {}

  addParticle(p: MorphParticle) {
    this.particles.push(p);
  }

  setTarget(geometry: GeometryType, extras?: Partial<TargetState>) {
    this.targetState = { geometry, ...extras };
  }

  setModulators(gravityPull: number, toroidalWeave: number) {
    this.state.gravityPull = gravityPull;
    this.state.toroidalWeave = toroidalWeave;
  }

  /**
   * Per-particle update. Call from animation loop.
   * Enhanced with additional geometries and safer math.
   */
  updateParticle(p: MorphParticle, t: number) {
    if (p.material?.uniforms) {
      p.material.uniforms.uTime.value = t;
      p.material.uniforms.uGravity.value = this.state.gravityPull;
    }

    p.theta += (0.01 + p.idx * 0.002) * this.state.gravityPull;
    // phi oscillation for weave
    p.phi += 0.005 * this.state.toroidalWeave;

    let x = 0, y = 0, z = 0;
    const major = 10 + (p.idx * 2);
    const minor = 3 + (this.state.toroidalWeave * 2);

    switch (this.targetState.geometry) {
      case 'infinity': {
        // Lemniscate of Bernoulli
        const scale = major * 1.5;
        const denom = 1 + Math.pow(Math.sin(p.theta), 2);
        x = (scale * Math.cos(p.theta)) / denom;
        z = (scale * Math.sin(p.theta) * Math.cos(p.theta)) / denom;
        y = minor * Math.sin(p.phi) * Math.sin(t * 0.5 + p.idx);
        break;
      }

      case 'hamiltonian': {
        // Parametric vertex traversal on spherical grid
        const hScale = major;
        x = hScale * Math.cos(p.theta * 3) * Math.cos(p.theta);
        z = hScale * Math.cos(p.theta * 3) * Math.sin(p.theta);
        y = hScale * Math.sin(p.theta * 3) + (Math.sin(t) * 2);
        break;
      }

      case 'triangular': {
        // Modulo snapping toward tetrahedral / triangular lattice
        const tAngle = Math.floor(p.theta / (Math.PI * 2 / 3)) * (Math.PI * 2 / 3);
        x = major * Math.cos(tAngle) + minor * Math.cos(p.theta * 5);
        z = major * Math.sin(tAngle) + minor * Math.sin(p.theta * 5);
        y = ((p.idx % 3) - 1) * major * 0.5 + Math.sin(t) * minor;
        break;
      }

      case 'helix': {
        const radius = major * 0.6;
        x = radius * Math.cos(p.theta);
        z = radius * Math.sin(p.theta);
        y = (p.theta * 2) % (major * 2) - major + minor * Math.sin(p.phi);
        break;
      }

      case 'mobius': {
        // Simplified Möbius strip parametric
        const u = p.theta;
        const v = p.phi;
        const R = major;
        x = (R + (minor / 2) * Math.cos(u / 2)) * Math.cos(u);
        z = (R + (minor / 2) * Math.cos(u / 2)) * Math.sin(u);
        y = (minor / 2) * Math.sin(u / 2) * Math.sin(v);
        break;
      }

      case 'sphere': {
        const r = major * 0.8;
        x = r * Math.sin(p.phi) * Math.cos(p.theta);
        y = r * Math.sin(p.phi) * Math.sin(p.theta);
        z = r * Math.cos(p.phi);
        break;
      }

      case 'torus':
      default: {
        // Standard toroidal
        x = (major + minor * Math.cos(p.phi)) * Math.cos(p.theta);
        z = (major + minor * Math.cos(p.phi)) * Math.sin(p.theta);
        y = minor * Math.sin(p.phi) * Math.sin(t * 0.5 + p.idx);
        break;
      }
    }

    // Smooth lerp to target position
    const target = new THREE.Vector3(x, y, z);
    if (p.mesh instanceof THREE.Mesh || p.mesh instanceof THREE.Points) {
      p.mesh.position.lerp(target, 0.05);
    }
  }

  updateAll(t: number) {
    for (const p of this.particles) {
      this.updateParticle(p, t);
    }
  }
}

export const geometricMorphEngine = new GeometricMorphEngine();
