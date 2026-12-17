export interface CollidableCar {
  id: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  mass?: number; // Higher mass (e.g. tractor = 4.5, immovable = 999) pushes lighter vehicles cleanly
}

export interface CollisionEvent {
  aId: string;
  bId: string;
  impactSpeed: number;
}

/**
 * Resolves soft elastic vehicle-to-vehicle collisions so cars bounce cleanly
 * without interpenetrating or locking together.
 */
export function resolveCarCollisions(cars: CollidableCar[]): CollisionEvent[] {
  const events: CollisionEvent[] = [];

  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];

      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const minDist = a.radius + b.radius;
      const distSq = dx * dx + dz * dz;

      if (distSq > 0.0001 && distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = minDist - dist;

        const invMassA = 1 / Math.max(0.2, a.mass ?? 1);
        const invMassB = 1 / Math.max(0.2, b.mass ?? 1);
        const invSum = invMassA + invMassB;
        const shareA = invMassA / invSum;
        const shareB = invMassB / invSum;

        // Separate positions proportionally to inverse mass
        a.x -= nx * overlap * 1.04 * shareA;
        a.z -= nz * overlap * 1.04 * shareA;
        b.x += nx * overlap * 1.04 * shareB;
        b.z += nz * overlap * 1.04 * shareB;

        // Relative velocity along normal
        const rvx = b.vx - a.vx;
        const rvz = b.vz - a.vz;
        const velAlongNormal = rvx * nx + rvz * nz;

        if (velAlongNormal < 0) {
          const restitution = 0.45;
          const jImpulse = (-(1 + restitution) * velAlongNormal) / invSum;
          a.vx -= jImpulse * invMassA * nx;
          a.vz -= jImpulse * invMassA * nz;
          b.vx += jImpulse * invMassB * nx;
          b.vz += jImpulse * invMassB * nz;

          events.push({
            aId: a.id,
            bId: b.id,
            impactSpeed: Math.abs(velAlongNormal),
          });
        }
      }
    }
  }

  return events;
}
