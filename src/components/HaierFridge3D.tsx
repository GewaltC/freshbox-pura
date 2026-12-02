import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DoorClosed, DoorOpen, RotateCcw } from 'lucide-react';
import type { FoodItem, StorageZone } from '../types';
import {
  buildFridge3DPlacements,
  FRESHNESS_RING_COLORS,
  HAIER_165L_DIMS,
  type Food3DPlacement,
} from '../utils/fridge3dLayout';
import { hapticTap } from '../utils/haptics';

interface HaierFridge3DProps {
  items: FoodItem[];
  alertDays: number;
  selectedZone: StorageZone | 'all';
  zoneCounts: Record<string, number>;
  onSelectZone: (zone: StorageZone | 'all') => void;
}

type HitPart = 'upperDoor' | 'lowerDoor' | 'fridge' | 'chiller' | 'door' | 'freezer';

interface SceneController {
  targetUpperDoor: number;
  targetLowerDoor: number;
  targetChillerSlide: number;
  targetFreezerSlide: number;
  targetYaw: number;
  targetPitch: number;
  targetCamY: number;
  targetCamZ: number;
  rebuildFoods: (placements: Food3DPlacement[]) => void;
}

function createLogoTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#6f6559';
    ctx.font = '700 72px "HarmonyOS Sans SC", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Haier', 256, 72);
    ctx.fillStyle = '#92877a';
    ctx.font = '600 22px "HarmonyOS Sans SC", system-ui, sans-serif';
    ctx.fillText('小 奶 芙 · 1 6 5 L', 256, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPurifierTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#242321';
    ctx.beginPath();
    ctx.roundRect(12, 12, 232, 104, 24);
    ctx.fill();
    ctx.strokeStyle = '#c8a96e';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#e6cf9e';
    ctx.font = '700 30px "HarmonyOS Sans SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('黑金净化', 128, 54);
    ctx.fillStyle = '#b9a888';
    ctx.font = '500 18px system-ui, sans-serif';
    ctx.fillText('99.99% 除菌净味', 128, 88);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 120);
    grad.addColorStop(0, 'rgba(55, 42, 28, 0.28)');
    grad.addColorStop(0.55, 'rgba(55, 42, 28, 0.12)');
    grad.addColorStop(1, 'rgba(55, 42, 28, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  return new THREE.CanvasTexture(canvas);
}

function createFoodMesh(p: Food3DPlacement): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: p.bodyColor,
    roughness: 0.35,
    metalness: 0.04,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: p.accentColor,
    roughness: 0.3,
    metalness: 0.08,
  });

  if (p.shape === 'carton') {
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.17, 0.11, 3, 0.015), bodyMat);
    body.position.y = 0.085;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.048, 0.114), accentMat);
    stripe.position.y = 0.095;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.022, 14), accentMat);
    cap.position.set(0.02, 0.18, 0.01);
    group.add(body, stripe, cap);
  } else if (p.shape === 'bottle') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.05, 0.15, 18), bodyMat);
    body.position.y = 0.075;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.044, 0.055, 16), bodyMat);
    neck.position.y = 0.175;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.022, 16), accentMat);
    cap.position.y = 0.21;
    group.add(body, neck, cap);
  } else if (p.shape === 'fruit') {
    const coords: [number, number, number][] = [
      [-0.036, 0.048, 0.02],
      [0.036, 0.048, 0.018],
      [0, 0.055, -0.03],
      [0, 0.098, 0.005],
    ];
    for (const [x, y, z] of coords) {
      const berry = new THREE.Mesh(new THREE.SphereGeometry(0.046, 16, 14), bodyMat);
      berry.position.set(x, y, z);
      group.add(berry);
    }
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), accentMat);
    leaf.scale.set(1.5, 0.45, 0.9);
    leaf.position.set(0.02, 0.14, 0);
    group.add(leaf);
  } else if (p.shape === 'bowl') {
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.058, 0.068, 20),
      new THREE.MeshStandardMaterial({ color: '#f5efe6', roughness: 0.28 }),
    );
    bowl.position.y = 0.034;
    const greens = new THREE.Mesh(new THREE.SphereGeometry(0.074, 16, 12), bodyMat);
    greens.scale.set(1.05, 0.65, 1.05);
    greens.position.y = 0.078;
    group.add(bowl, greens);
  } else if (p.shape === 'pouch') {
    const pack = new THREE.Mesh(new RoundedBoxGeometry(0.18, 0.085, 0.15, 4, 0.032), bodyMat);
    pack.position.y = 0.044;
    const label = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.088, 0.07), accentMat);
    label.position.y = 0.044;
    group.add(pack, label);
  } else {
    const box = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.095, 0.13, 3, 0.02), bodyMat);
    box.position.y = 0.048;
    const lid = new THREE.Mesh(new RoundedBoxGeometry(0.156, 0.022, 0.136, 2, 0.008), accentMat);
    lid.position.y = 0.096;
    group.add(box, lid);
  }

  // Freshness halo glow ring under expiring/expired items
  if (p.freshness !== 'fresh') {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.072, 0.098, 24),
      new THREE.MeshBasicMaterial({
        color: FRESHNESS_RING_COLORS[p.freshness],
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.004;
    group.add(ring);
  }

  group.position.set(...p.position);
  group.scale.setScalar(p.scale);
  return group;
}

function disposeGroupContents(group: THREE.Group): void {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    child.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  }
}

export function HaierFridge3D({
  items,
  alertDays,
  selectedZone,
  zoneCounts,
  onSelectZone,
}: HaierFridge3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const ctrlRef = useRef<SceneController | null>(null);
  const onSelectZoneRef = useRef(onSelectZone);
  onSelectZoneRef.current = onSelectZone;

  const [upperOpen, setUpperOpen] = useState(false);
  const [lowerOpen, setLowerOpen] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [hintText, setHintText] = useState('拖动 360° 旋转 · 点击冰箱门开关');

  const upperOpenRef = useRef(upperOpen);
  const lowerOpenRef = useRef(lowerOpen);
  upperOpenRef.current = upperOpen;
  lowerOpenRef.current = lowerOpen;

  const placements = useMemo(
    () => buildFridge3DPlacements(items, alertDays),
    [items, alertDays],
  );

  // Build Three.js scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Soft studio HDR reflections for smooth cream PCM sheen
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.72;

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    camera.position.set(0, 0.08, 5.45);

    // Warm studio 3-point lighting
    const hemiLight = new THREE.HemisphereLight(0xfffaf2, 0xd1c5b4, 0.68);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.45);
    keyLight.position.set(3.4, 4.4, 4.6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdff2ff, 0.72);
    rimLight.position.set(-3.6, 2.2, -2.5);
    scene.add(rimLight);

    // Master fridge rig (rotates on drag)
    const rig = new THREE.Group();
    scene.add(rig);

    const { width: W, depth: D, height: H, wall, doorThickness: DT, gap } = HAIER_165L_DIMS;
    const bodyDepth = D - DT;
    const upperH = H * HAIER_165L_DIMS.upperDoorRatio;
    const lowerH = H * HAIER_165L_DIMS.lowerDoorRatio;
    const bodyCenterZ = -DT / 2;

    // Materials — smooth glossy Haier Cream PCM ("小奶芙 冰雪白/奶油白")
    const creamPCM = new THREE.MeshPhysicalMaterial({
      color: 0xf7f1e7,
      roughness: 0.21,
      metalness: 0.02,
      clearcoat: 0.68,
      clearcoatRoughness: 0.15,
      reflectivity: 0.92,
    });

    const creamSideMat = new THREE.MeshPhysicalMaterial({
      color: 0xf0e9dc,
      roughness: 0.28,
      metalness: 0.02,
      clearcoat: 0.45,
      clearcoatRoughness: 0.22,
    });

    const interiorLinerMat = new THREE.MeshStandardMaterial({
      color: 0xfafaf9,
      roughness: 0.42,
      metalness: 0.02,
    });

    const freezerLinerMat = new THREE.MeshStandardMaterial({
      color: 0xf0f7fc,
      roughness: 0.45,
      metalness: 0.02,
    });

    const recessedHandleMat = new THREE.MeshStandardMaterial({
      color: 0xd5cabe,
      roughness: 0.35,
      metalness: 0.35,
    });

    const gasketMat = new THREE.MeshStandardMaterial({
      color: 0xe6e1d8,
      roughness: 0.8,
    });

    const glassShelfMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2f5f2,
      transparent: true,
      opacity: 0.42,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 0.9,
    });

    const aluminumTrimMat = new THREE.MeshStandardMaterial({
      color: 0xd8dee4,
      roughness: 0.28,
      metalness: 0.72,
    });

    const frostedBoxMat = new THREE.MeshPhysicalMaterial({
      color: 0xeaf6f4,
      transparent: true,
      opacity: 0.56,
      roughness: 0.28,
      clearcoat: 0.5,
    });

    const frostedFreezerMat = new THREE.MeshPhysicalMaterial({
      color: 0xdfeefb,
      transparent: true,
      opacity: 0.62,
      roughness: 0.32,
      clearcoat: 0.45,
    });

    const footMat = new THREE.MeshStandardMaterial({
      color: 0x4b433b,
      roughness: 0.65,
    });

    const interactiveMeshes: THREE.Object3D[] = [];
    const registerHit = (mesh: THREE.Object3D, part: HitPart) => {
      mesh.userData.hitPart = part;
      interactiveMeshes.push(mesh);
    };

    // ---- 1. HOLLOW INSULATED CABINET BODY ----
    const cabinetGroup = new THREE.Group();
    cabinetGroup.position.set(0, 0, bodyCenterZ);
    rig.add(cabinetGroup);

    const innerW = W - wall * 2;
    const innerD = bodyDepth - wall;
    const dividerY = -H / 2 + lowerH + gap * 0.4;

    // Back panel
    const backWall = new THREE.Mesh(
      new RoundedBoxGeometry(W, H, wall, 5, 0.032),
      creamSideMat,
    );
    backWall.position.set(0, 0, -bodyDepth / 2 + wall / 2);
    cabinetGroup.add(backWall);

    // Left & Right smooth rounded side panels
    const sideGeo = new RoundedBoxGeometry(wall, H, bodyDepth, 5, 0.032);
    const leftWall = new THREE.Mesh(sideGeo, creamSideMat);
    leftWall.position.set(-W / 2 + wall / 2, 0, 0);
    const rightWall = new THREE.Mesh(sideGeo, creamSideMat);
    rightWall.position.set(W / 2 - wall / 2, 0, 0);
    cabinetGroup.add(leftWall, rightWall);

    // Top & Bottom rounded caps
    const capGeo = new RoundedBoxGeometry(W, wall, bodyDepth, 5, 0.032);
    const topCap = new THREE.Mesh(capGeo, creamPCM);
    topCap.position.set(0, H / 2 - wall / 2, 0);
    const bottomCap = new THREE.Mesh(capGeo, creamSideMat);
    bottomCap.position.set(0, -H / 2 + wall / 2, 0);
    cabinetGroup.add(topCap, bottomCap);

    // Middle horizontal thermal divider
    const midDivider = new THREE.Mesh(
      new RoundedBoxGeometry(W - 0.01, wall * 1.15, bodyDepth - 0.01, 4, 0.02),
      creamSideMat,
    );
    midDivider.position.set(0, dividerY, 0);
    cabinetGroup.add(midDivider);

    // Upper interior back liner
    const upperCavityH = H / 2 - wall - (dividerY + wall * 0.55);
    const upperCavityMidY = dividerY + wall * 0.55 + upperCavityH / 2;
    const upperBackLiner = new THREE.Mesh(
      new THREE.PlaneGeometry(innerW, upperCavityH),
      interiorLinerMat,
    );
    upperBackLiner.position.set(0, upperCavityMidY, -bodyDepth / 2 + wall + 0.004);
    registerHit(upperBackLiner, 'fridge');
    cabinetGroup.add(upperBackLiner);

    // Haier 黑金净化 air-duct module on upper back wall
    const purifierTex = createPurifierTexture();
    const purifierMesh = new THREE.Mesh(
      new RoundedBoxGeometry(0.32, 0.16, 0.025, 3, 0.01),
      new THREE.MeshStandardMaterial({ map: purifierTex, roughness: 0.35 }),
    );
    purifierMesh.position.set(0, H / 2 - 0.25, -bodyDepth / 2 + wall + 0.016);
    cabinetGroup.add(purifierMesh);

    // Interior warm LED dome bar + real PointLight
    const ledBarMat = new THREE.MeshBasicMaterial({ color: 0xfff8e7 });
    const ledBar = new THREE.Mesh(
      new RoundedBoxGeometry(0.42, 0.024, 0.055, 2, 0.008),
      ledBarMat,
    );
    ledBar.position.set(0, H / 2 - wall - 0.014, 0.1);
    cabinetGroup.add(ledBar);

    const upperInteriorLight = new THREE.PointLight(0xfff3d6, 0, 2.2, 1.5);
    upperInteriorLight.position.set(0, H / 2 - 0.22, 0.18);
    cabinetGroup.add(upperInteriorLight);

    // Lower interior back liner & cool light
    const lowerCavityH = dividerY - wall * 0.55 - (-H / 2 + wall);
    const lowerCavityMidY = -H / 2 + wall + lowerCavityH / 2;
    const lowerBackLiner = new THREE.Mesh(
      new THREE.PlaneGeometry(innerW, lowerCavityH),
      freezerLinerMat,
    );
    lowerBackLiner.position.set(0, lowerCavityMidY, -bodyDepth / 2 + wall + 0.004);
    registerHit(lowerBackLiner, 'freezer');
    cabinetGroup.add(lowerBackLiner);

    const lowerInteriorLight = new THREE.PointLight(0xdbf2ff, 0, 1.8, 1.6);
    lowerInteriorLight.position.set(0, lowerCavityMidY + 0.28, 0.16);
    cabinetGroup.add(lowerInteriorLight);

    // 3 Tempered Glass Shelves inside upper cavity
    const shelfYs = [0.86, 0.52, 0.19];
    for (const sy of shelfYs) {
      const shelf = new THREE.Mesh(
        new THREE.BoxGeometry(innerW - 0.02, 0.018, innerD - 0.08),
        glassShelfMat,
      );
      shelf.position.set(0, sy, -0.02);
      registerHit(shelf, 'fridge');
      cabinetGroup.add(shelf);

      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(innerW - 0.02, 0.022, 0.018),
        aluminumTrimMat,
      );
      trim.position.set(0, sy, (innerD - 0.08) / 2 - 0.02);
      cabinetGroup.add(trim);
    }

    // ---- 2. SLIDING 0°C CHILLER / CRISPER DRAWER (Upper Cavity Bottom) ----
    const chillerDrawerGroup = new THREE.Group();
    const chillerBaseZ = 0.02;
    chillerDrawerGroup.position.set(0, dividerY + wall * 0.55 + 0.175, chillerBaseZ);
    cabinetGroup.add(chillerDrawerGroup);

    const crisperW = innerW - 0.04;
    const crisperH = 0.31;
    const crisperD = innerD - 0.12;
    const crisperBox = new THREE.Mesh(
      new RoundedBoxGeometry(crisperW, crisperH, crisperD, 4, 0.025),
      frostedBoxMat,
    );
    registerHit(crisperBox, 'chiller');
    chillerDrawerGroup.add(crisperBox);

    const crisperLip = new THREE.Mesh(
      new RoundedBoxGeometry(0.32, 0.034, 0.026, 3, 0.01),
      aluminumTrimMat,
    );
    crisperLip.position.set(0, crisperH / 2 - 0.045, crisperD / 2 + 0.01);
    registerHit(crisperLip, 'chiller');
    chillerDrawerGroup.add(crisperLip);

    const chillerFoodsGroup = new THREE.Group();
    chillerFoodsGroup.position.set(0, -crisperH / 2 + 0.03, 0);
    chillerDrawerGroup.add(chillerFoodsGroup);

    // Upper shelf foods container
    const fridgeFoodsGroup = new THREE.Group();
    cabinetGroup.add(fridgeFoodsGroup);

    // ---- 3. SLIDING LOWER FREEZER DRAWERS (3 Stacked Drawers) ----
    const freezerDrawersGroup = new THREE.Group();
    const freezerBaseZ = 0.02;
    freezerDrawersGroup.position.set(0, lowerCavityMidY, freezerBaseZ);
    cabinetGroup.add(freezerDrawersGroup);

    const drawerYs = [0.27, -0.04, -0.35];
    for (const dy of drawerYs) {
      const fDrawer = new THREE.Mesh(
        new RoundedBoxGeometry(innerW - 0.04, 0.25, innerD - 0.11, 4, 0.024),
        frostedFreezerMat,
      );
      fDrawer.position.set(0, dy, 0);
      registerHit(fDrawer, 'freezer');
      freezerDrawersGroup.add(fDrawer);

      const fLip = new THREE.Mesh(
        new RoundedBoxGeometry(0.34, 0.032, 0.024, 3, 0.01),
        aluminumTrimMat,
      );
      fLip.position.set(0, dy + 0.085, (innerD - 0.11) / 2 + 0.01);
      registerHit(fLip, 'freezer');
      freezerDrawersGroup.add(fLip);
    }

    const freezerFoodsGroup = new THREE.Group();
    freezerFoodsGroup.position.set(0, -0.08, 0);
    freezerDrawersGroup.add(freezerFoodsGroup);

    // ---- 4. UPPER DOOR (Hinged on Left, Smooth Cream Rounded Panel + Door Racks) ----
    const upperDoorCenterY = H / 2 - upperH / 2;
    const upperDoorPivot = new THREE.Group();
    upperDoorPivot.position.set(-W / 2, upperDoorCenterY, bodyDepth / 2 + bodyCenterZ);
    rig.add(upperDoorPivot);

    const upperDoorPanel = new THREE.Mesh(
      new RoundedBoxGeometry(W, upperH - gap / 2, DT, 6, 0.042),
      creamPCM,
    );
    upperDoorPanel.position.set(W / 2, 0, DT / 2);
    registerHit(upperDoorPanel, 'upperDoor');
    upperDoorPivot.add(upperDoorPanel);

    // Subtle hidden recessed pocket handle at bottom edge of upper door
    const upperPocket = new THREE.Mesh(
      new RoundedBoxGeometry(W * 0.56, 0.026, 0.024, 3, 0.008),
      recessedHandleMat,
    );
    upperPocket.position.set(W / 2, -(upperH - gap / 2) / 2 + 0.014, DT - 0.01);
    registerHit(upperPocket, 'upperDoor');
    upperDoorPivot.add(upperPocket);

    // Haier 小奶芙 emblem decal on upper door
    const logoTex = createLogoTexture();
    const logoPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.145),
      new THREE.MeshBasicMaterial({ map: logoTex, transparent: true }),
    );
    logoPlane.position.set(W / 2, upperH * 0.22, DT + 0.004);
    registerHit(logoPlane, 'upperDoor');
    upperDoorPivot.add(logoPlane);

    // Magnetic seal gasket behind upper door
    const upperGasket = new THREE.Mesh(
      new RoundedBoxGeometry(W - 0.07, upperH - 0.09, 0.018, 2, 0.008),
      gasketMat,
    );
    upperGasket.position.set(W / 2, 0, 0.004);
    upperDoorPivot.add(upperGasket);

    // 3 Translucent Door Racks inside the swinging upper door
    const rackYs = [-0.46, -0.08, 0.32];
    for (const ry of rackYs) {
      const rack = new THREE.Mesh(
        new RoundedBoxGeometry(W - 0.2, 0.11, 0.15, 3, 0.02),
        frostedBoxMat,
      );
      rack.position.set(W / 2, ry, -0.08);
      registerHit(rack, 'door');
      upperDoorPivot.add(rack);
    }

    const doorFoodsGroup = new THREE.Group();
    upperDoorPivot.add(doorFoodsGroup);

    // ---- 5. LOWER FREEZER DOOR (Hinged on Left, Smooth Cream Rounded Panel) ----
    const lowerDoorCenterY = -H / 2 + lowerH / 2;
    const lowerDoorPivot = new THREE.Group();
    lowerDoorPivot.position.set(-W / 2, lowerDoorCenterY, bodyDepth / 2 + bodyCenterZ);
    rig.add(lowerDoorPivot);

    const lowerDoorPanel = new THREE.Mesh(
      new RoundedBoxGeometry(W, lowerH - gap / 2, DT, 6, 0.042),
      creamPCM,
    );
    lowerDoorPanel.position.set(W / 2, 0, DT / 2);
    registerHit(lowerDoorPanel, 'lowerDoor');
    lowerDoorPivot.add(lowerDoorPanel);

    // Top recessed hidden pocket handle on lower door
    const lowerPocket = new THREE.Mesh(
      new RoundedBoxGeometry(W * 0.56, 0.026, 0.024, 3, 0.008),
      recessedHandleMat,
    );
    lowerPocket.position.set(W / 2, (lowerH - gap / 2) / 2 - 0.014, DT - 0.01);
    registerHit(lowerPocket, 'lowerDoor');
    lowerDoorPivot.add(lowerPocket);

    const lowerGasket = new THREE.Mesh(
      new RoundedBoxGeometry(W - 0.07, lowerH - 0.09, 0.018, 2, 0.008),
      gasketMat,
    );
    lowerGasket.position.set(W / 2, 0, 0.004);
    lowerDoorPivot.add(lowerGasket);

    // ---- 6. 4 CUTE ROUNDED FEET & CONTACT SHADOW ----
    const footGeo = new THREE.CylinderGeometry(0.052, 0.044, 0.052, 16);
    const footOffsets: [number, number][] = [
      [-W / 2 + 0.13, -D / 2 + 0.14],
      [W / 2 - 0.13, -D / 2 + 0.14],
      [-W / 2 + 0.13, D / 2 - 0.16],
      [W / 2 - 0.13, D / 2 - 0.16],
    ];
    for (const [fx, fz] of footOffsets) {
      const foot = new THREE.Mesh(footGeo, footMat);
      foot.position.set(fx, -H / 2 - 0.024, fz);
      rig.add(foot);
    }

    const shadowTex = createContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 2.2),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, -H / 2 - 0.052, 0);
    scene.add(shadowPlane);

    // ---- 7. CONTROLLER & ANIMATION STATE ----
    const ctrl: SceneController = {
      targetUpperDoor: 0,
      targetLowerDoor: 0,
      targetChillerSlide: 0,
      targetFreezerSlide: 0,
      targetYaw: -0.32,
      targetPitch: 0.05,
      targetCamY: 0.06,
      targetCamZ: 5.45,
      rebuildFoods(nextPlacements: Food3DPlacement[]) {
        disposeGroupContents(fridgeFoodsGroup);
        disposeGroupContents(chillerFoodsGroup);
        disposeGroupContents(doorFoodsGroup);
        disposeGroupContents(freezerFoodsGroup);

        for (const p of nextPlacements) {
          const mesh = createFoodMesh(p);
          if (p.bucket === 'fridge') fridgeFoodsGroup.add(mesh);
          else if (p.bucket === 'chiller') chillerFoodsGroup.add(mesh);
          else if (p.bucket === 'door') doorFoodsGroup.add(mesh);
          else freezerFoodsGroup.add(mesh);
        }
      },
    };
    ctrlRef.current = ctrl;

    let currentUpper = 0;
    let currentLower = 0;
    let currentChillerSlide = 0;
    let currentFreezerSlide = 0;
    let currentYaw = -0.32;
    let currentPitch = 0.05;
    let currentCamY = 0.06;
    let currentCamZ = 5.45;

    // ---- 8. POINTER DRAG ORBIT + RAYCAST TAP ----
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let pointerDown = false;
    let downX = 0;
    let downY = 0;
    let lastX = 0;
    let lastY = 0;
    let movedDist = 0;

    const handlePointerDown = (e: PointerEvent) => {
      pointerDown = true;
      downX = e.clientX;
      downY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
      movedDist = 0;
      renderer.domElement.setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!pointerDown) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      movedDist += Math.hypot(dx, dy);

      ctrl.targetYaw += dx * 0.011;
      ctrl.targetPitch = Math.max(-0.28, Math.min(0.4, ctrl.targetPitch + dy * 0.006));
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!pointerDown) return;
      pointerDown = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }

      // Tap detection (< 9px drag)
      if (movedDist < 9 && Math.hypot(e.clientX - downX, e.clientY - downY) < 9) {
        const rect = renderer.domElement.getBoundingClientRect();
        ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(interactiveMeshes, false);

        if (hits.length > 0) {
          const part = hits[0].object.userData.hitPart as HitPart | undefined;
          hapticTap();
          if (part === 'upperDoor') {
            const nextOpen = !upperOpenRef.current;
            setUpperOpen(nextOpen);
            setHintText(nextOpen ? '已打开冷藏门 · 点击隔层筛选食材' : '已关闭冷藏门');
            if (nextOpen) onSelectZoneRef.current('fridge');
          } else if (part === 'lowerDoor') {
            const nextOpen = !lowerOpenRef.current;
            setLowerOpen(nextOpen);
            setHintText(nextOpen ? '已打开冷冻门 · 查看冷冻室食材' : '已关闭冷冻门');
            if (nextOpen) onSelectZoneRef.current('freezer');
          } else if (part === 'chiller') {
            setUpperOpen(true);
            onSelectZoneRef.current('chiller');
            setHintText('已拉出 0℃ 保鲜抽屉');
          } else if (part === 'door') {
            setUpperOpen(true);
            onSelectZoneRef.current('door');
            setHintText('正在查看门架饮品区');
          } else if (part === 'fridge') {
            setUpperOpen(true);
            onSelectZoneRef.current('fridge');
            setHintText('正在查看冷藏室 4℃');
          } else if (part === 'freezer') {
            setLowerOpen(true);
            onSelectZoneRef.current('freezer');
            setHintText('正在查看冷冻室 -18℃');
          }
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointercancel', handlePointerUp);

    // Responsive sizing
    const resize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    // Animation loop (smooth damped springs)
    let rafId = 0;
    const tick = () => {
      rafId = window.requestAnimationFrame(tick);

      const ease = 0.11;
      currentUpper += (ctrl.targetUpperDoor - currentUpper) * ease;
      currentLower += (ctrl.targetLowerDoor - currentLower) * ease;
      currentChillerSlide += (ctrl.targetChillerSlide - currentChillerSlide) * ease;
      currentFreezerSlide += (ctrl.targetFreezerSlide - currentFreezerSlide) * ease;
      currentYaw += (ctrl.targetYaw - currentYaw) * 0.12;
      currentPitch += (ctrl.targetPitch - currentPitch) * 0.12;
      currentCamY += (ctrl.targetCamY - currentCamY) * 0.09;
      currentCamZ += (ctrl.targetCamZ - currentCamZ) * 0.09;

      upperDoorPivot.rotation.y = -currentUpper * 1.82; // swings smoothly open to left (~104 deg)
      lowerDoorPivot.rotation.y = -currentLower * 1.75;
      chillerDrawerGroup.position.z = chillerBaseZ + currentChillerSlide * 0.36;
      freezerDrawersGroup.position.z = freezerBaseZ + currentFreezerSlide * 0.28;

      upperInteriorLight.intensity = currentUpper * 2.1;
      lowerInteriorLight.intensity = currentLower * 1.35;

      rig.rotation.y = currentYaw;
      rig.rotation.x = currentPitch;

      camera.position.set(0, currentCamY, currentCamZ);
      camera.lookAt(0, currentCamY - 0.06, 0);

      renderer.render(scene, camera);
    };
    tick();

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointercancel', handlePointerUp);

      disposeGroupContents(fridgeFoodsGroup);
      disposeGroupContents(chillerFoodsGroup);
      disposeGroupContents(doorFoodsGroup);
      disposeGroupContents(freezerFoodsGroup);
      logoTex.dispose();
      purifierTex.dispose();
      shadowTex.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      ctrlRef.current = null;
    };
  }, []);

  // Sync live 3D food miniatures whenever inventory changes
  useEffect(() => {
    ctrlRef.current?.rebuildFoods(placements);
  }, [placements]);

  // Sync doors, drawers & camera focus with UI state
  useEffect(() => {
    const ctrl = ctrlRef.current;
    if (!ctrl) return;
    ctrl.targetUpperDoor = upperOpen ? 1 : 0;
    ctrl.targetLowerDoor = lowerOpen ? 1 : 0;
    ctrl.targetChillerSlide = upperOpen && selectedZone === 'chiller' ? 1 : 0;
    ctrl.targetFreezerSlide = lowerOpen ? (selectedZone === 'freezer' ? 1 : 0.42) : 0;
  }, [upperOpen, lowerOpen, selectedZone]);

  const handleFocusZone = (zone: StorageZone | 'all') => {
    hapticTap();
    onSelectZone(zone);
    const ctrl = ctrlRef.current;
    if (!ctrl) return;

    if (zone === 'all') {
      ctrl.targetYaw = -0.32;
      ctrl.targetPitch = 0.05;
      ctrl.targetCamY = 0.06;
      ctrl.targetCamZ = 5.45;
      setHintText('全景视角 · 拖动可 360° 查看小奶芙');
      return;
    }

    if (zone === 'fridge') {
      setUpperOpen(true);
      ctrl.targetYaw = 0.2;
      ctrl.targetPitch = 0.04;
      ctrl.targetCamY = 0.42;
      ctrl.targetCamZ = 4.55;
      setHintText('冷藏室 4℃ · 已点亮柔光照明');
    } else if (zone === 'chiller') {
      setUpperOpen(true);
      ctrl.targetYaw = 0.18;
      ctrl.targetPitch = 0.08;
      ctrl.targetCamY = 0.05;
      ctrl.targetCamZ = 4.5;
      setHintText('0℃ 保鲜抽屉 · 已平滑拉出');
    } else if (zone === 'door') {
      setUpperOpen(true);
      ctrl.targetYaw = 0.62;
      ctrl.targetPitch = 0.05;
      ctrl.targetCamY = 0.32;
      ctrl.targetCamZ = 4.75;
      setHintText('门架饮品区 · 门搁架随门联动');
    } else if (zone === 'freezer') {
      setLowerOpen(true);
      ctrl.targetYaw = 0.2;
      ctrl.targetPitch = 0.1;
      ctrl.targetCamY = -0.58;
      ctrl.targetCamZ = 4.5;
      setHintText('冷冻室 -18℃ · 三层独立抽屉');
    }
  };

  const toggleAllDoors = () => {
    hapticTap();
    const anyOpen = upperOpen || lowerOpen;
    setUpperOpen(!anyOpen);
    setLowerOpen(!anyOpen);
    if (ctrlRef.current) {
      ctrlRef.current.targetYaw = !anyOpen ? 0.24 : -0.32;
      ctrlRef.current.targetCamY = 0.06;
      ctrlRef.current.targetCamZ = !anyOpen ? 5.35 : 5.45;
    }
    setHintText(!anyOpen ? '上下双门已开启 · 点击隔层筛选食材' : '已合上双门');
  };

  const handleResetView = () => {
    hapticTap();
    setUpperOpen(false);
    setLowerOpen(false);
    onSelectZone('all');
    if (ctrlRef.current) {
      ctrlRef.current.targetYaw = -0.32;
      ctrlRef.current.targetPitch = 0.05;
      ctrlRef.current.targetCamY = 0.06;
      ctrlRef.current.targetCamZ = 5.45;
    }
    setHintText('拖动 360° 旋转 · 点击冰箱门开关');
  };

  const anyDoorOpen = upperOpen || lowerOpen;

  return (
    <section
      aria-label="海尔小奶芙 165L 3D 交互冰箱"
      className="relative overflow-hidden rounded-[28px] border border-[#e7decf] bg-gradient-to-b from-[#fbf8f2] via-[#f2eadf] to-[#e9dfd0] shadow-[0_14px_36px_-18px_rgba(74,56,36,0.22)] dark:border-white/10 dark:from-[#16191e] dark:via-[#0d1014] dark:to-[#07080a]"
    >
      {/* Subtle studio ambient radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[radial-gradient(circle_at_50%_20%,rgba(255,252,245,0.9),transparent_70%)] dark:bg-[radial-gradient(circle_at_50%_18%,rgba(45,212,191,0.14),transparent_68%)]"
      />

      {/* Top overlay: Compact model pill + Door/Reset controls */}
      <div className="pointer-events-none absolute inset-x-3 top-2.5 z-10 flex items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-white/70 bg-[#fffdf9]/80 px-2.5 py-1 text-[10px] font-bold text-[#362d24] backdrop-blur-md dark:border-white/10 dark:bg-zinc-900/75 dark:text-zinc-100">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#1f8a70]" />
          <span>小奶芙 165L · 4℃/-18℃</span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleAllDoors}
            className="flex items-center gap-1 rounded-full border border-white/70 bg-[#fffdf9]/80 px-3 py-1.5 text-[11px] font-bold text-[#3a3026] shadow-xs backdrop-blur-md transition active:scale-95 dark:border-white/12 dark:bg-zinc-900/80 dark:text-zinc-100"
          >
            {anyDoorOpen ? (
              <>
                <DoorClosed className="h-3.5 w-3.5 text-[#1f8a70] dark:text-teal-400" />
                <span>关门</span>
              </>
            ) : (
              <>
                <DoorOpen className="h-3.5 w-3.5 text-[#1f8a70] dark:text-teal-400" />
                <span>开门</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="复位视角"
            title="复位视角"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-white/70 bg-[#fffdf9]/80 text-[#5e5143] shadow-xs backdrop-blur-md transition active:scale-95 dark:border-white/12 dark:bg-zinc-900/80 dark:text-zinc-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Interactive 3D WebGL Canvas */}
      {webglFailed ? (
        <div className="flex h-[320px] flex-col items-center justify-center gap-2 px-6 text-center">
          <div className="text-4xl">🧊</div>
          <div className="text-sm font-bold text-[#362d24] dark:text-zinc-100">
            海尔小奶芙 165L 交互视图
          </div>
          <div className="text-xs text-[#7e7060] dark:text-zinc-400">
            当前设备暂不支持 WebGL 3D 渲染，您仍可通过下方分区按钮管理冰箱食材
          </div>
        </div>
      ) : (
        <div ref={mountRef} className="h-[328px] w-full cursor-grab active:cursor-grabbing" />
      )}

      {/* Subtle floating interaction hint */}
      <div className="pointer-events-none absolute inset-x-0 bottom-12 z-10 flex justify-center">
        <span className="rounded-full bg-[#3a3026]/65 px-2.5 py-0.5 text-[10px] font-medium text-[#fffdf9] backdrop-blur-sm dark:bg-zinc-900/80 dark:text-zinc-200">
          {hintText}
        </span>
      </div>

      {/* Bottom interactive compartment focus pills */}
      <div className="relative z-10 flex items-center gap-1.5 overflow-x-auto border-t border-[#e5dac9]/80 bg-[#fffdf9]/75 px-3 py-2 backdrop-blur-md no-scrollbar dark:border-white/8 dark:bg-zinc-950/75">
        <FocusPill
          active={selectedZone === 'all'}
          label={`全景 (${items.length})`}
          onClick={() => handleFocusZone('all')}
        />
        <FocusPill
          active={selectedZone === 'fridge'}
          label={`❄️ 冷藏 (${zoneCounts.fridge ?? 0})`}
          onClick={() => handleFocusZone('fridge')}
        />
        <FocusPill
          active={selectedZone === 'chiller'}
          label={`🧊 0℃保鲜 (${zoneCounts.chiller ?? 0})`}
          onClick={() => handleFocusZone('chiller')}
        />
        <FocusPill
          active={selectedZone === 'freezer'}
          label={`🏔️ 冷冻 (${zoneCounts.freezer ?? 0})`}
          onClick={() => handleFocusZone('freezer')}
        />
        <FocusPill
          active={selectedZone === 'door'}
          label={`🚪 门架 (${zoneCounts.door ?? 0})`}
          onClick={() => handleFocusZone('door')}
        />
      </div>
    </section>
  );
}

function FocusPill({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition active:scale-95 ${
        active
          ? 'bg-[#2d251d] text-[#fffdf9] shadow-xs dark:bg-teal-500 dark:text-black'
          : 'bg-[#f1e9dc]/90 text-[#5c4f41] hover:bg-[#e8decb] dark:bg-zinc-900 dark:text-zinc-300'
      }`}
    >
      {label}
    </button>
  );
}
