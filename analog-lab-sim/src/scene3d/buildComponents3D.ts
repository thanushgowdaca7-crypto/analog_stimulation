import * as THREE from 'three';
import type { PlacedComponent } from '../types/lab';
import { BB_TOP_Y, getHoleWorldPos } from './labCoordinates';

function getResistorBandColors(ohms: number): [number, number, number, number] {
  const map = [0x18181b, 0x78350f, 0xdc2626, 0xf97316, 0xeab308, 0x16a34a, 0x2563eb, 0x9333ea, 0x71717a, 0xf8fafc];
  if (ohms < 1) return [0x78350f, 0x18181b, 0xeab308, 0xd4af37];
  const exp = Math.floor(Math.log10(ohms));
  const rounded = Math.round(ohms / Math.pow(10, exp - 1));
  const d1 = Math.min(9, Math.max(0, Math.floor(rounded / 10)));
  const d2 = Math.min(9, Math.max(0, rounded % 10));
  const mult = Math.min(9, Math.max(0, exp - 1));
  return [map[d1], map[d2], map[mult], 0xd4af37];
}

function createBentLeads(p1: THREE.Vector3, p2: THREE.Vector3, liftY: number, mat: THREE.Material): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  const inset = Math.min(0.12, len * 0.2);
  const u = dir.clone().normalize();
  const q1 = p1.clone().addScaledVector(u, inset);
  const q2 = p2.clone().addScaledVector(u, -inset);

  const pts = [
    new THREE.Vector3(p1.x, p1.y - 0.04, p1.z),
    new THREE.Vector3(p1.x, liftY, p1.z),
    new THREE.Vector3(q1.x, liftY, q1.z),
    new THREE.Vector3(q2.x, liftY, q2.z),
    new THREE.Vector3(p2.x, liftY, p2.z),
    new THREE.Vector3(p2.x, p2.y - 0.04, p2.z),
  ];
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.15);
  const geo = new THREE.TubeGeometry(curve, 20, 0.014, 6, false);
  return new THREE.Mesh(geo, mat);
}

export function buildComponentMesh(
  comp: PlacedComponent,
  options?: { isGhost?: boolean; isSelected?: boolean }
): THREE.Group {
  const isGhost = options?.isGhost ?? false;
  const isSelected = options?.isSelected ?? false;
  const group = new THREE.Group();
  group.userData.componentId = comp.id;

  const opacity = isGhost ? 0.52 : 1;
  const transparent = isGhost;

  if (comp.type === 'wire' && comp.pins.length >= 2) {
    const p1 = getHoleWorldPos(comp.pins[0]);
    const p2 = getHoleWorldPos(comp.pins[1]);
    const dist = p1.distanceTo(p2);
    const isLongBenchCable = comp.pins[0].startsWith('inst:') || comp.pins[1].startsWith('inst:');
    const arcHeight = isLongBenchCable
      ? Math.max(1.25, Math.min(2.6, dist * 0.25))
      : Math.max(0.22, Math.min(0.85, dist * 0.28));

    const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
    mid.y = Math.max(p1.y, p2.y) + arcHeight;

    // Slight vertical departure from holes/jacks
    const s1 = p1.clone();
    s1.y += p1.y <= BB_TOP_Y + 0.05 ? 0.12 : 0.05;
    if (comp.pins[0].startsWith('inst:')) {
      // Pull out slightly forward if front-mounted jack
      s1.z += 0.22;
    }
    const s2 = p2.clone();
    s2.y += p2.y <= BB_TOP_Y + 0.05 ? 0.12 : 0.05;
    if (comp.pins[1].startsWith('inst:')) {
      s2.z += 0.22;
    }

    const curve = new THREE.CatmullRomCurve3([p1, s1, mid, s2, p2]);
    const radius = isLongBenchCable ? 0.024 : 0.019;
    const wireMat = new THREE.MeshStandardMaterial({
      color: isSelected ? 0x38bdf8 : new THREE.Color(comp.color || '#eab308'),
      roughness: 0.45,
      emissive: isSelected ? 0x0284c7 : 0x000000,
      emissiveIntensity: isSelected ? 0.45 : 0,
    });
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, isLongBenchCable ? 28 : 16, radius, 8, false), wireMat);
    tube.castShadow = !isLongBenchCable;
    tube.userData.componentId = comp.id;
    group.add(tube);
    return group;
  }

  const leadMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.85,
    roughness: 0.2,
    transparent,
    opacity,
  });

  if (
    (comp.type === 'npn_sl100' || comp.type === 'pnp_sk100' || comp.type === 'npn_tip122') &&
    comp.pins.length >= 3
  ) {
    const pc = getHoleWorldPos(comp.pins[0]);
    const pb = getHoleWorldPos(comp.pins[1]);
    const pe = getHoleWorldPos(comp.pins[2]);
    const center = new THREE.Vector3().add(pc).add(pb).add(pe).divideScalar(3);
    const bodyY = BB_TOP_Y + 0.26;

    // 3 leads
    [pc, pb, pe].forEach((pin) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(pin.x, pin.y - 0.03, pin.z),
        new THREE.Vector3(center.x + (pin.x - center.x) * 0.45, bodyY - 0.05, center.z + (pin.z - center.z) * 0.45),
      ]);
      const leg = new THREE.Mesh(new THREE.TubeGeometry(curve, 6, 0.013, 6, false), leadMat);
      leg.userData.componentId = comp.id;
      group.add(leg);
    });

    if (comp.type === 'npn_tip122') {
      // TO-220 package
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.28, 0.14),
        new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5, transparent, opacity })
      );
      body.position.set(center.x, bodyY + 0.08, center.z);
      const tab = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.14, 0.04),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25, transparent, opacity })
      );
      tab.position.set(center.x, bodyY + 0.27, center.z - 0.05);
      body.userData.componentId = comp.id;
      tab.userData.componentId = comp.id;
      group.add(body, tab);
    } else {
      // TO-39 shiny metal can (SL100 / SK100) with emitter locating tab
      const isPnp = comp.type === 'pnp_sk100';
      const canMat = new THREE.MeshStandardMaterial({
        color: isPnp ? 0xd8b4fe : 0xe2e8f0,
        metalness: 0.88,
        roughness: 0.18,
        transparent,
        opacity,
      });
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 20), canMat);
      can.position.set(center.x, bodyY + 0.08, center.z);
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.03, 20), canMat);
      flange.position.set(center.x, bodyY - 0.02, center.z);

      // Emitter locating tab pointing toward Emitter pin
      const eDir = new THREE.Vector3().subVectors(pe, center).setY(0).normalize();
      const eTab = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.05), canMat);
      eTab.position.set(center.x + eDir.x * 0.17, bodyY - 0.02, center.z + eDir.z * 0.17);
      eTab.rotation.y = Math.atan2(eDir.x, eDir.z);

      can.castShadow = !isGhost;
      [can, flange, eTab].forEach((m) => (m.userData.componentId = comp.id));
      group.add(can, flange, eTab);
    }

    if (isSelected) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.22, 0.26, 24),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(center.x, BB_TOP_Y + 0.015, center.z);
      group.add(ring);
    }
    return group;
  }

  // 2-pin axial/radial components
  if (comp.pins.length < 2) return group;
  const p1 = getHoleWorldPos(comp.pins[0]);
  const p2 = getHoleWorldPos(comp.pins[1]);
  const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
  const diff = new THREE.Vector3().subVectors(p2, p1);
  const yaw = Math.atan2(diff.x, diff.z);
  const liftY = BB_TOP_Y + (comp.type === 'capacitor' ? 0.12 : 0.14);

  const leads = createBentLeads(p1, p2, liftY, leadMat);
  leads.userData.componentId = comp.id;
  group.add(leads);

  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(mid.x, liftY, mid.z);
  bodyGroup.rotation.y = yaw;

  if (comp.type === 'resistor') {
    const [b1, b2, b3, b4] = getResistorBandColors(comp.value);
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.34, 16),
      new THREE.MeshStandardMaterial({ color: 0xe6c493, roughness: 0.55, transparent, opacity })
    );
    body.rotation.x = Math.PI / 2;
    body.castShadow = !isGhost;
    bodyGroup.add(body);
    const offsets = [-0.1, -0.04, 0.02, 0.1];
    [b1, b2, b3, b4].forEach((c, idx) => {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.071, 0.071, 0.032, 16),
        new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, transparent, opacity })
      );
      band.rotation.x = Math.PI / 2;
      band.position.z = offsets[idx];
      bodyGroup.add(band);
    });
  } else if (comp.type === 'diode') {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.32, 16),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45, transparent, opacity })
    );
    body.rotation.x = Math.PI / 2;
    body.castShadow = !isGhost;
    const cathodeBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.077, 0.077, 0.06, 16),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, transparent, opacity })
    );
    cathodeBand.rotation.x = Math.PI / 2;
    cathodeBand.position.z = 0.095; // Toward pin[1] (Cathode)
    bodyGroup.add(body, cathodeBand);
  } else if (comp.type === 'zener') {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.3, 16),
      new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.35, transparent, opacity })
    );
    body.rotation.x = Math.PI / 2;
    body.castShadow = !isGhost;
    const cathodeBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.06, 16),
      new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.4, transparent, opacity })
    );
    cathodeBand.rotation.x = Math.PI / 2;
    cathodeBand.position.z = 0.09;
    bodyGroup.add(body, cathodeBand);
  } else if (comp.type === 'capacitor') {
    if (comp.value < 0.5e-6) {
      // Ceramic disc / film capacitor for nF range
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.055, 18),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.42, transparent, opacity })
      );
      disc.rotation.z = Math.PI / 2;
      disc.position.y = 0.13;
      disc.castShadow = !isGhost;
      bodyGroup.add(disc);
    } else {
      // Electrolytic upright cylindrical cap centered above mid
      const isLarge = comp.value >= 100e-6;
      const r = isLarge ? 0.16 : 0.11;
      const h = isLarge ? 0.42 : 0.28;
      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, h, 20),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.38, transparent, opacity })
      );
      can.position.y = h / 2 + 0.02;
      can.castShadow = !isGhost;
      const topVent = new THREE.Mesh(
        new THREE.CylinderGeometry(r * 0.92, r * 0.92, 0.015, 20),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.25, transparent, opacity })
      );
      topVent.position.y = h + 0.022;
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, h * 0.85, 0.04),
        new THREE.MeshStandardMaterial({ color: 0xbfdbfe, transparent, opacity })
      );
      stripe.position.set(0, h / 2 + 0.02, r - 0.01);
      bodyGroup.add(can, topVent, stripe);
    }
  } else if (comp.type === 'inductor') {
    // Green axial choke body with copper coil windings
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.34, 16),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45, transparent, opacity })
    );
    body.rotation.x = Math.PI / 2;
    body.castShadow = !isGhost;
    bodyGroup.add(body);
    [-0.1, -0.04, 0.02, 0.08].forEach((zOff) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.086, 0.012, 8, 16),
        new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.75, roughness: 0.3, transparent, opacity })
      );
      ring.position.z = zOff;
      bodyGroup.add(ring);
    });
  }

  bodyGroup.traverse((obj) => {
    obj.userData.componentId = comp.id;
  });
  group.add(bodyGroup);

  if (isSelected) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.28, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(mid.x, BB_TOP_Y + 0.015, mid.z);
    group.add(ring);
  }

  return group;
}
