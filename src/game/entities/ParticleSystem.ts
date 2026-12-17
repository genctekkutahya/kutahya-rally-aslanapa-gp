import * as THREE from 'three';

export type ParticleKind = 'smoke' | 'dust' | 'nitro' | 'diesel' | 'rain_spray' | 'snow_spray';

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
  spinOffset: number;
  spinSpeed: number;
  baseColor: THREE.Color;
  workColor: THREE.Color;
}

const MAX_PARTICLES = 220;
const MAX_SKID_MARKS = 240;

/**
 * Generates an organic multi-lobe radial Gaussian cloud puff texture so smoke,
 * Anatolian road dust, wet rain spray, and snow powder render as soft billowy clouds
 * with zero faceted polygon edges.
 */
function createSoftCloudPuffTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const lobes = [
    { x: 64, y: 64, r: 54, a: 0.42 },
    { x: 48, y: 58, r: 36, a: 0.28 },
    { x: 80, y: 60, r: 35, a: 0.26 },
    { x: 62, y: 46, r: 34, a: 0.25 },
    { x: 66, y: 78, r: 33, a: 0.24 },
  ];

  for (const l of lobes) {
    const g = ctx.createRadialGradient(l.x, l.y, 2, l.x, l.y, l.r);
    g.addColorStop(0.0, `rgba(255, 255, 255, ${l.a})`);
    g.addColorStop(0.45, `rgba(255, 255, 255, ${l.a * 0.58})`);
    g.addColorStop(0.78, `rgba(255, 255, 255, ${l.a * 0.18})`);
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Zero-GC pooled camera-billboarded InstancedMesh particle ring buffer for soft tire drift smoke,
 * Anatolian highland dust plumes, rain water spray, winter snow powder, diesel exhaust, and skid marks.
 */
export class ParticleSystem {
  public readonly group = new THREE.Group();
  private readonly particleMesh: THREE.InstancedMesh;
  private readonly skidMesh: THREE.InstancedMesh;
  private readonly pool: ParticleSlot[] = [];
  private cursor = 0;
  private skidCursor = 0;

  private readonly dummy = new THREE.Object3D();
  private readonly rollQuat = new THREE.Quaternion();
  private readonly zAxis = new THREE.Vector3(0, 0, 1);

  private readonly smokeColor = new THREE.Color(0xeef2f7);
  private readonly dustColor = new THREE.Color(0xc9ab76);
  private readonly nitroColor = new THREE.Color(0x38bdf8);
  private readonly dieselColor = new THREE.Color(0x282c34);
  private readonly rainSprayColor = new THREE.Color(0xcfe4f7);
  private readonly snowSprayColor = new THREE.Color(0xf8fbff);

  private readonly puffTex: THREE.CanvasTexture;
  private readonly pGeo: THREE.BufferGeometry;
  private readonly pMat: THREE.MeshBasicMaterial;
  private readonly skidGeo: THREE.BufferGeometry;
  private readonly skidMat: THREE.MeshBasicMaterial;

  constructor() {
    this.group.name = 'RacingParticleSystem';

    this.puffTex = createSoftCloudPuffTexture();
    this.pGeo = new THREE.PlaneGeometry(1.25, 1.25);
    this.pMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.puffTex,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.particleMesh = new THREE.InstancedMesh(this.pGeo, this.pMat, MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.pool.push({
        active: false,
        x: 0,
        y: -500,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 0.6,
        startScale: 0.5,
        endScale: 2.0,
        spinOffset: 0,
        spinSpeed: 0,
        baseColor: this.smokeColor.clone(),
        workColor: this.smokeColor.clone(),
      });
      this.dummy.position.set(0, -500, 0);
      this.dummy.scale.set(0.001, 0.001, 0.001);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      this.particleMesh.setColorAt(i, this.smokeColor);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;

    // Pooled asphalt drift skid marks
    this.skidGeo = new THREE.PlaneGeometry(0.34, 1.35);
    this.skidGeo.rotateX(-Math.PI / 2);
    this.skidMat = new THREE.MeshBasicMaterial({
      color: 0x0f1115,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    this.skidMesh = new THREE.InstancedMesh(this.skidGeo, this.skidMat, MAX_SKID_MARKS);
    this.skidMesh.frustumCulled = false;

    for (let i = 0; i < MAX_SKID_MARKS; i++) {
      this.dummy.position.set(0, -500, 0);
      this.dummy.scale.set(0.001, 0.001, 0.001);
      this.dummy.updateMatrix();
      this.skidMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;

    this.group.add(this.particleMesh, this.skidMesh);
  }

  public emit(
    kind: ParticleKind,
    x: number,
    y: number,
    z: number,
    vx = 0,
    vy = 1.2,
    vz = 0
  ): void {
    const idx = this.cursor;
    const slot = this.pool[idx];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;

    slot.active = true;
    slot.x = x + (Math.random() - 0.5) * (kind === 'diesel' ? 0.14 : 0.34);
    slot.y = y + (kind === 'diesel' ? 0.06 : 0.24);
    slot.z = z + (Math.random() - 0.5) * (kind === 'diesel' ? 0.14 : 0.34);
    slot.vx = vx + (Math.random() - 0.5) * (kind === 'diesel' ? 0.7 : 1.5);
    slot.vy = vy + Math.random() * (kind === 'diesel' ? 1.4 : 1.0);
    slot.vz = vz + (Math.random() - 0.5) * (kind === 'diesel' ? 0.7 : 1.5);
    slot.age = 0;
    slot.spinOffset = Math.random() * Math.PI * 2;
    slot.spinSpeed = (Math.random() - 0.5) * 2.2;

    if (kind === 'smoke') {
      slot.life = 0.72;
      slot.startScale = 0.55;
      slot.endScale = 2.45;
      slot.baseColor.copy(this.smokeColor);
    } else if (kind === 'dust') {
      slot.life = 0.88;
      slot.startScale = 0.7;
      slot.endScale = 2.95;
      slot.baseColor.copy(this.dustColor);
    } else if (kind === 'rain_spray') {
      slot.life = 0.55;
      slot.startScale = 0.5;
      slot.endScale = 2.25;
      slot.baseColor.copy(this.rainSprayColor);
    } else if (kind === 'snow_spray') {
      slot.life = 0.75;
      slot.startScale = 0.6;
      slot.endScale = 2.55;
      slot.baseColor.copy(this.snowSprayColor);
    } else if (kind === 'diesel') {
      slot.life = 0.95;
      slot.startScale = 0.32;
      slot.endScale = 1.75;
      slot.baseColor.copy(this.dieselColor);
    } else {
      slot.life = 0.26;
      slot.startScale = 0.38;
      slot.endScale = 0.95;
      slot.baseColor.copy(this.nitroColor);
    }

    this.particleMesh.setColorAt(idx, slot.baseColor);
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  public addSkidMark(x: number, y: number, z: number, heading: number): void {
    const idx = this.skidCursor;
    this.skidCursor = (this.skidCursor + 1) % MAX_SKID_MARKS;

    this.dummy.position.set(x, y + 0.06, z);
    this.dummy.rotation.set(0, heading, 0);
    this.dummy.scale.set(1, 1, 1);
    this.dummy.updateMatrix();
    this.skidMesh.setMatrixAt(idx, this.dummy.matrix);
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  public update(dt: number, cameraQuaternion?: THREE.Quaternion): void {
    let anyDirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.pool[i];
      if (!p.active) continue;

      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.dummy.position.set(0, -500, 0);
        this.dummy.scale.set(0.001, 0.001, 0.001);
        this.dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this.dummy.matrix);
        anyDirty = true;
        continue;
      }

      const u = p.age / p.life;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vx *= 0.93;
      p.vy *= 0.96;
      p.vz *= 0.93;

      // Smooth bell-tapered expansion & gentle dissipation at end of life
      const fadeEnvelope = Math.sin(Math.min(1, u * 3.5) * (Math.PI * 0.5)) * (1 - u * u * 0.88);
      const scale = (p.startScale + (p.endScale - p.startScale) * Math.sqrt(u)) * Math.max(0.05, fadeEnvelope);

      this.dummy.position.set(p.x, p.y, p.z);
      if (cameraQuaternion) {
        this.rollQuat.setFromAxisAngle(this.zAxis, p.spinOffset + p.age * p.spinSpeed);
        this.dummy.quaternion.copy(cameraQuaternion).multiply(this.rollQuat);
      } else {
        this.dummy.rotation.set(0, 0, p.spinOffset + p.age * p.spinSpeed);
      }
      this.dummy.scale.set(scale, scale, scale);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);

      // Softly dim color intensity near dissipation
      p.workColor.copy(p.baseColor).multiplyScalar(0.75 + 0.25 * (1 - u));
      this.particleMesh.setColorAt(i, p.workColor);
      anyDirty = true;
    }

    if (anyDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  public clear(): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.pool[i].active = false;
      this.dummy.position.set(0, -500, 0);
      this.dummy.scale.set(0.001, 0.001, 0.001);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < MAX_SKID_MARKS; i++) {
      this.dummy.position.set(0, -500, 0);
      this.dummy.scale.set(0.001, 0.001, 0.001);
      this.dummy.updateMatrix();
      this.skidMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.puffTex.dispose();
    this.pGeo.dispose();
    this.pMat.dispose();
    this.skidGeo.dispose();
    this.skidMat.dispose();
  }
}
