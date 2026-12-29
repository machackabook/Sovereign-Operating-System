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
 * - helix, mobius, sphere, trefoil (extensions)
 *
 * Driven by state.gravityPull, state.toroidalWeave, and targetState from neural/LLM layer.
 * Living optimizations (STAGE-1407/1408): reusable Vector3, angle wrap, radii clamp, finite guards, gravity-scaled lerp, phi weave, energy/freeze, trefoil parametric.
 */

import * as THREE from 'three';

export type GeometryType = 'torus' | 'infinity' | 'hamiltonian' | 'triangular' | 'helix' | 'mobius' | 'sphere' | 'trefoil';

export interface TargetState {
  geometry: GeometryType;
  scale?: number;
  twist?: number;
}

export interface MorphState {
  gravityPull: number;
  toroidalWeave: number;
}

export interface MorphParticle {
  mesh: THREE.Mesh | THREE.Points;
  idx: number;
  theta: number;
  phi: number;
  material?: { uniforms: Record<string, { value: number }> };
  _kernelTarget?: THREE.Vector3;
}

function wrapAngle(angle: number): number {
  const twoPi = Math.PI * 2;
  const a = Number.isFinite(angle) ? angle : 0;
  const wrapped = a % twoPi;
  return wrapped < 0 ? wrapped + twoPi : wrapped;
}

function clampRadii(major: number, minor: number): { major: number; minor: number } {
  const m = Number.isFinite(major) ? major : 10;
  const n = Number.isFinite(minor) ? minor : 3;
  return {
    major: Math.min(96, Math.max(2, m)),
    minor: Math.min(24, Math.max(0.25, n)),
  };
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
   * Enhanced with living optimizations: wraps, clamps, reusable target, energy.
   */
  updateParticle(p: MorphParticle, t: number) {
    const pull = Number.isFinite(this.state.gravityPull) ? this.state.gravityPull : 1;
    const weave = Number.isFinite(this.state.toroidalWeave) ? this.state.toroidalWeave : 1;
    const energy = Math.min(4, Math.max(0.05, pull * (0.5 + weave * 0.5)));
    if (energy < 0.12) return;

    if (p.material?.uniforms) {
      if (p.material.uniforms.uTime) p.material.uniforms.uTime.value = t;
      if (p.material.uniforms.uGravity) p.material.uniforms.uGravity.value = pull;
      if (p.material.uniforms.uWeave) p.material.uniforms.uWeave.value = weave;
      if (p.material.uniforms.uPhi) p.material.uniforms.uPhi.value = p.phi;
      if (p.material.uniforms.uEnergy) p.material.uniforms.uEnergy.value = energy;
    }

    p.theta += (0.01 + p.idx * 0.002) * pull;
    p.phi += 0.007 * weave;
    p.theta = wrapAngle(p.theta);
    p.phi = wrapAngle(p.phi);

    let x = 0, y = 0, z = 0;
    const radii = clampRadii(10 + (p.idx * 2), 3 + (weave * 2));
    const major = radii.major;
    const minor = radii.minor;

    switch (this.targetState.geometry) {
      case 'infinity': {
        const scale = major * 1.5;
        const denom = 1 + Math.pow(Math.sin(p.theta), 2);
        x = (scale * Math.cos(p.theta)) / denom;
        z = (scale * Math.sin(p.theta) * Math.cos(p.theta)) / denom;
        y = minor * Math.sin(p.phi) * Math.sin(t * 0.5 + p.idx);
        break;
      }

      case 'hamiltonian': {
        const hScale = major;
        x = hScale * Math.cos(p.theta * 3) * Math.cos(p.theta);
        z = hScale * Math.cos(p.theta * 3) * Math.sin(p.theta);
        y = hScale * Math.sin(p.theta * 3) + (Math.sin(t) * 2);
        break;
      }

      case 'triangular': {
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

      case 'trefoil': {
        const s = major * 0.5;
        const u = p.theta;
        x = s * (Math.sin(u) + 2 * Math.sin(2 * u));
        y = s * (Math.cos(u) - 2 * Math.cos(2 * u));
        z = s * (-Math.sin(3 * u)) + minor * Math.sin(p.phi);
        break;
      }

      case 'torus':
      default: {
        x = (major + minor * Math.cos(p.phi)) * Math.cos(p.theta);
        z = (major + minor * Math.cos(p.phi)) * Math.sin(p.theta);
        y = minor * Math.sin(p.phi) * Math.sin(t * 0.5 + p.idx);
        break;
      }
    }

    if (!Number.isFinite(x)) x = 0;
    if (!Number.isFinite(y)) y = 0;
    if (!Number.isFinite(z)) z = 0;

    if (!p._kernelTarget) p._kernelTarget = new THREE.Vector3();
    p._kernelTarget.set(x, y, z);
    const lerpAlpha = Math.min(0.15, Math.max(0.02, 0.05 * Math.max(0.4, pull)));
    if (p.mesh instanceof THREE.Mesh || p.mesh instanceof THREE.Points) {
      p.mesh.position.lerp(p._kernelTarget, lerpAlpha);
    }
  }

  updateAll(t: number) {
    for (const p of this.particles) {
      this.updateParticle(p, t);
    }
  }
}

export const geometricMorphEngine = new GeometricMorphEngine();
