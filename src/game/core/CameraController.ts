import * as THREE from 'three';
import { CameraMode } from '../config/constants';
import { VehiclePhysicsConfig } from '../config/vehicles';
import { VehicleState } from '../physics/VehiclePhysics';

const CAMERA_ORDER: CameraMode[] = ['chase', 'farChase', 'hood', 'bumper'];

/**
 * Spring-damped 4-mode racing camera controller + smooth Title Showcase orbital camera.
 * Uses pre-allocated module-level vectors for zero GC allocation per frame.
 */
export class CameraController {
  public readonly camera: THREE.PerspectiveCamera;
  public mode: CameraMode = 'chase';

  private readonly desiredPos = new THREE.Vector3();
  private readonly desiredLook = new THREE.Vector3();
  private readonly currentLook = new THREE.Vector3();
  private trauma = 0;
  private showcaseAngle = 0.62;
  private garageAngle = 0;
  private hasSnapped = false;
  private hasSnappedGarage = false;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.18, 4200);
  }

  public setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  public cycleMode(): CameraMode {
    const idx = CAMERA_ORDER.indexOf(this.mode);
    this.mode = CAMERA_ORDER[(idx + 1) % CAMERA_ORDER.length];
    return this.mode;
  }

  public addShake(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  public snapToVehicle(car: VehicleState, vehicleCfg?: VehiclePhysicsConfig): void {
    this.hasSnapped = false;
    this.updateDriving(car, 0.016, vehicleCfg);
  }

  public resetGarageTurntable(): void {
    this.garageAngle = 0;
    this.hasSnappedGarage = false;
  }

  /**
   * Title Screen showcase orbit framing the car parked on the Aslanapa starting grid
   * cleanly in the open right-center while keeping calm negative space on the left for the title lockup.
   */
  public updateTitleShowcase(car: VehicleState, dt: number): void {
    this.showcaseAngle += dt * 0.18;
    const swing = Math.sin(this.showcaseAngle) * 0.24 - 0.34;
    const radius = 8.4;

    const fwdX = Math.sin(car.heading);
    const fwdZ = Math.cos(car.heading);
    const rightX = Math.cos(car.heading);
    const rightZ = -Math.sin(car.heading);

    const localBack = -Math.cos(swing) * radius;
    const localSide = Math.sin(swing) * radius;

    this.desiredPos.set(
      car.x + fwdX * localBack + rightX * localSide,
      car.y + 2.3 + Math.sin(this.showcaseAngle * 0.7) * 0.2,
      car.z + fwdZ * localBack + rightZ * localSide
    );

    // Camera forward F = normalize(car - pos). Camera LEFT in XZ plane = (Fz, -Fx).
    // Looking slightly LEFT of the car places the hero car squarely in the open right two-thirds!
    const toCarX = car.x - this.desiredPos.x;
    const toCarZ = car.z - this.desiredPos.z;
    const len = Math.max(0.001, Math.hypot(toCarX, toCarZ));
    const camLeftX = toCarZ / len;
    const camLeftZ = -toCarX / len;

    this.desiredLook.set(
      car.x + fwdX * 3.8 + camLeftX * 2.1,
      car.y + 1.32,
      car.z + fwdZ * 3.8 + camLeftZ * 2.1
    );

    if (!this.hasSnapped) {
      this.camera.position.copy(this.desiredPos);
      this.currentLook.copy(this.desiredLook);
      this.hasSnapped = true;
    } else {
      const alpha = 1 - Math.exp(-4.5 * dt);
      this.camera.position.lerp(this.desiredPos, alpha);
      this.currentLook.lerp(this.desiredLook, alpha);
    }

    const targetFov = 54;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-5 * dt));
      this.camera.updateProjectionMatrix();
    }

    this.camera.lookAt(this.currentLook);
  }

  /**
   * Live 3D Garage turntable camera: performs a smooth full 360° showroom orbit
   * around the selected Turkish vehicle parked in Aslanapa Center, offset cleanly
   * into the right two-thirds of the viewport while the Garage panel docks on the left.
   */
  public updateGarageTurntable(car: VehicleState, dt: number): void {
    this.garageAngle += dt * 0.38;
    const radius = 7.35;

    // Start directly at a heroic front-3/4 automotive showroom angle (showcasing tulip grille, DRLs, hood & wheels)
    const orbitAngle = car.heading + 0.54 + this.garageAngle;
    const orbitX = Math.sin(orbitAngle) * radius;
    const orbitZ = Math.cos(orbitAngle) * radius;

    this.desiredPos.set(
      car.x + orbitX,
      car.y + 1.82 + Math.sin(this.garageAngle * 0.5) * 0.14,
      car.z + orbitZ
    );

    // Camera LEFT vector = (Fz, -Fx); looking slightly LEFT of the car places the full vehicle squarely in the right open area
    const toCarX = car.x - this.desiredPos.x;
    const toCarZ = car.z - this.desiredPos.z;
    const len = Math.max(0.001, Math.hypot(toCarX, toCarZ));
    const camLeftX = toCarZ / len;
    const camLeftZ = -toCarX / len;

    this.desiredLook.set(
      car.x + camLeftX * 1.15,
      car.y + 0.96,
      car.z + camLeftZ * 1.15
    );

    if (!this.hasSnappedGarage) {
      this.camera.position.copy(this.desiredPos);
      this.currentLook.copy(this.desiredLook);
      this.hasSnappedGarage = true;
    } else {
      const alpha = 1 - Math.exp(-6.5 * dt);
      this.camera.position.lerp(this.desiredPos, alpha);
      this.currentLook.lerp(this.desiredLook, alpha);
    }

    const targetFov = 46;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-5.5 * dt));
      this.camera.updateProjectionMatrix();
    }

    this.camera.lookAt(this.currentLook);
  }

  public updateDriving(car: VehicleState, dt: number, vehicleCfg?: VehiclePhysicsConfig): void {
    const fwdX = Math.sin(car.heading);
    const fwdZ = Math.cos(car.heading);
    const isTractor = Boolean(vehicleCfg?.isDieselTractor);
    const isRigidMount = this.mode === 'hood' || this.mode === 'bumper';

    let backDist = 7.4;
    let height = isTractor ? 3.25 : 2.85;
    let lookAhead = 12.0;
    let lookHeight = isTractor ? 1.45 : 1.15;
    let baseFov = 62;
    let posDamp = 9.5;
    let lookDamp = 14.0;

    if (this.mode === 'farChase') {
      backDist = 10.6;
      height = isTractor ? 4.55 : 4.2;
      lookAhead = 15.0;
      lookHeight = isTractor ? 1.55 : 1.3;
      baseFov = 65;
      posDamp = 8.0;
    } else if (this.mode === 'hood') {
      // Mounted rigidly above the forward hood clear of windshield/cabin & tractor exhaust stack
      backDist = isTractor ? -0.78 : -1.22;
      height = isTractor ? 2.12 : 1.3;
      lookAhead = 24.0;
      lookHeight = isTractor ? 1.42 : 1.05;
      baseFov = 68;
      lookDamp = 38.0;
    } else if (this.mode === 'bumper') {
      // Mounted rigidly ahead of front bumper & license plate (z > 2.36m + near plane) so car mesh never clips at high speed
      backDist = -2.56;
      height = isTractor ? 0.92 : 0.68;
      lookAhead = 28.0;
      lookHeight = 0.72;
      baseFov = 74;
      lookDamp = 44.0;
    }

    const speedRatio = Math.min(1, car.speedKmh / 240);
    const nitroExtra = car.isNitroActive ? 8.5 : 0;
    const targetFov = baseFov + speedRatio * 12 + nitroExtra;

    this.desiredPos.set(
      car.x - fwdX * backDist,
      car.y + height,
      car.z - fwdZ * backDist
    );

    this.desiredLook.set(
      car.x + fwdX * lookAhead,
      car.y + lookHeight,
      car.z + fwdZ * lookAhead
    );

    if (!this.hasSnapped || isRigidMount) {
      // Rigidly lock camera position to vehicle chassis in Hood/Bumper modes (zero V/k speed lag into car mesh!)
      this.camera.position.copy(this.desiredPos);
      if (!this.hasSnapped) {
        this.currentLook.copy(this.desiredLook);
        this.hasSnapped = true;
      } else {
        const lAlpha = 1 - Math.exp(-lookDamp * dt);
        this.currentLook.lerp(this.desiredLook, lAlpha);
      }
    } else {
      const pAlpha = 1 - Math.exp(-posDamp * dt);
      const lAlpha = 1 - Math.exp(-lookDamp * dt);
      this.camera.position.lerp(this.desiredPos, pAlpha);
      this.currentLook.lerp(this.desiredLook, lAlpha);
    }

    // Decaying trauma shake on collision or heavy off-road rumble
    if (this.trauma > 0.001) {
      const shake = this.trauma * this.trauma;
      this.camera.position.x += (Math.random() - 0.5) * 0.42 * shake;
      this.camera.position.y += (Math.random() - 0.5) * 0.34 * shake;
      this.trauma = Math.max(0, this.trauma - dt * 2.4);
    } else if (car.isOffRoad && car.speedKmh > 35) {
      this.camera.position.y += (Math.random() - 0.5) * 0.055;
    }

    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-6.5 * dt));
      this.camera.updateProjectionMatrix();
    }

    this.camera.lookAt(this.currentLook);
  }
}
