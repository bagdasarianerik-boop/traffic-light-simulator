import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 50, 200);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 20, 40);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// Lights
const ambient = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambient);
const sun = new THREE.DirectionalLight(0xffffff, 0.8);
sun.position.set(50, 80, 30);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
scene.add(sun);

// Ground
const groundGeo = new THREE.PlaneGeometry(200, 200);
const groundMat = new THREE.MeshStandardMaterial({ color: 0x3a5f0b });
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Temporary grid to help locate the intersection
const grid = new THREE.GridHelper(100, 20, 0x888888, 0x444444);
grid.position.y = 0.05;
scene.add(grid);

// Debug marker at origin
const marker = new THREE.Mesh(
  new THREE.BoxGeometry(4, 4, 4),
  new THREE.MeshBasicMaterial({ color: 0xff00ff })
);
marker.position.set(0, 2, 0);
scene.add(marker);

// Roads (4-lane: 2 each direction)
const roadMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
const laneWidth = 3.5;
const roadWidth = laneWidth * 4;

function createRoad(width, length, x, z, rotY = 0) {
  const geo = new THREE.BoxGeometry(width, 0.1, length);
  const mesh = new THREE.Mesh(geo, roadMat);
  mesh.position.set(x, 0.05, z);
  mesh.rotation.y = rotY;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// Placeholder roads removed - using GLB
// createRoad(roadWidth, 120, 0, 0);
// createRoad(roadWidth, 120, 0, 0, Math.PI / 2);

// Intersection markings (simple white lines)
const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
function addLine(x, z, w, l, rot = 0) {
  const g = new THREE.BoxGeometry(w, 0.02, l);
  const m = new THREE.Mesh(g, lineMat);
  m.position.set(x, 0.11, z);
  m.rotation.y = rot;
  scene.add(m);
}
// Stop bars and lane lines can be added later with assets

// Signal system
const signals = {
  N: { through: null, left: null },
  S: { through: null, left: null },
  E: { through: null, left: null },
  W: { through: null, left: null }
};

const lightColors = {
  red: 0xff0000,
  yellow: 0xffff00,
  green: 0x00ff00,
  off: 0x222222
};

function createSignalHead(x, y, z, facing) {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  // Pole
  const poleGeo = new THREE.CylinderGeometry(0.15, 0.15, 6);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x555555 });
  const pole = new THREE.Mesh(poleGeo, poleMat);
  pole.position.y = -1;
  pole.castShadow = true;
  group.add(pole);

  // Signal housing
  const housingGeo = new THREE.BoxGeometry(0.6, 1.8, 0.4);
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x222222 });
  const housing = new THREE.Mesh(housingGeo, housingMat);
  housing.position.y = 2.5;
  housing.castShadow = true;
  group.add(housing);

  // Lights: red, yellow, green (stacked)
  const lightGeo = new THREE.SphereGeometry(0.22, 16, 16);
  const lights = [];
  const positions = [0.5, 0, -0.5];
  positions.forEach((py, i) => {
    const mat = new THREE.MeshStandardMaterial({ color: lightColors.off, emissive: lightColors.off, emissiveIntensity: 0.2 });
    const light = new THREE.Mesh(lightGeo, mat);
    light.position.set(0, 2.5 + py, 0.25);
    group.add(light);
    lights.push(light);
  });

  group.userData.lights = lights; // [red, yellow, green]
  group.userData.facing = facing;
  return group;
}

// Place poles at corners of intersection
const poleOffset = roadWidth / 2 + 1.5;
const leftOffset = 2.5; // offset for left-turn heads

signals.N.through = createSignalHead(poleOffset, 0, -poleOffset, 'south');
signals.N.left = createSignalHead(poleOffset - leftOffset, 0, -poleOffset, 'south');

signals.S.through = createSignalHead(-poleOffset, 0, poleOffset, 'north');
signals.S.left = createSignalHead(-poleOffset + leftOffset, 0, poleOffset, 'north');

signals.E.through = createSignalHead(-poleOffset, 0, -poleOffset, 'west');
signals.E.left = createSignalHead(-poleOffset, 0, -poleOffset + leftOffset, 'west');

signals.W.through = createSignalHead(poleOffset, 0, poleOffset, 'east');
signals.W.left = createSignalHead(poleOffset, 0, poleOffset - leftOffset, 'east');

// Add all signal groups to the scene
['N', 'S', 'E', 'W'].forEach(dir => {
  scene.add(signals[dir].through);
  scene.add(signals[dir].left);
});

function setLight(signalGroup, state) {
  if (!signalGroup || !signalGroup.userData.lights) return;
  const lights = signalGroup.userData.lights;
  const states = { red: [1, 0, 0], yellow: [0, 1, 0], green: [0, 0, 1], off: [0, 0, 0] };
  const active = states[state] || states.off;
  lights.forEach((light, i) => {
    const on = active[i];
    light.material.color.setHex(on ? [lightColors.red, lightColors.yellow, lightColors.green][i] : lightColors.off);
    light.material.emissive.setHex(on ? [lightColors.red, lightColors.yellow, lightColors.green][i] : lightColors.off);
    light.material.emissiveIntensity = on ? 1.5 : 0.1;
  });
}

function setAll(state) {
  Object.values(signals).forEach(dir => {
    setLight(dir.through, state);
    setLight(dir.left, state);
  });
}

function clearActiveButtons() {
  document.querySelectorAll('#controls button').forEach(b => b.classList.remove('active'));
}

function activatePhase(pair, type) {
  clearActiveButtons();
  setAll('red');
  if (pair && type) {
    if (pair === 'ns') {
      setLight(signals.N[type], 'green');
      setLight(signals.S[type], 'green');
    } else if (pair === 'ew') {
      setLight(signals.E[type], 'green');
      setLight(signals.W[type], 'green');
    }
    const btn = document.getElementById(`${pair}-${type}`);
    if (btn) btn.classList.add('active');
    document.getElementById('status').textContent = `${pair.toUpperCase()} ${type} green`;
  } else {
    document.getElementById('status').textContent = 'All red';
  }
}

// Button handlers
document.getElementById('ns-through').onclick = () => activatePhase('ns', 'through');
document.getElementById('ns-left').onclick = () => activatePhase('ns', 'left');
document.getElementById('ew-through').onclick = () => activatePhase('ew', 'through');
document.getElementById('ew-left').onclick = () => activatePhase('ew', 'left');
document.getElementById('all-red').onclick = () => activatePhase(null, null);

// Start with all red
activatePhase(null, null);

// Camera controls - free fly with PointerLock
const controls = new PointerLockControls(camera, document.body);
scene.add(controls.getObject());

const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
const moveSpeed = 20;

document.addEventListener('click', () => {
  if (!controls.isLocked) controls.lock();
});

controls.addEventListener('lock', () => {
  document.getElementById('status').textContent = 'Mouse locked - WASD to fly';
});
controls.addEventListener('unlock', () => {
  document.getElementById('status').textContent = 'Click to capture mouse';
});

const keys = { w: false, a: false, s: false, d: false, space: false, shift: false };
document.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k in keys) keys[k] = true;
  if (e.code === 'Space') keys.space = true;
});
document.addEventListener('keyup', e => {
  const k = e.key.toLowerCase();
  if (k in keys) keys[k] = false;
  if (e.code === 'Space') keys.space = false;
});

// GLB loader
const loader = new GLTFLoader();

// Load road pack and filter to 4-lane
loader.load('road_pack.glb', (gltf) => {
  const root = gltf.scene;
  root.scale.set(100, 100, 100);
  scene.add(root);

  const roads = [];
  root.traverse((child) => {
    if (child.isMesh) {
      child.geometry.computeBoundingBox();
      const bb = child.geometry.boundingBox;
      const size = new THREE.Vector3();
      bb.getSize(size);
      // Approximate world size
      const worldSize = size.clone().multiply(root.scale);
      roads.push({
        name: child.name || child.parent?.name || 'unnamed',
        mesh: child,
        maxDim: Math.max(worldSize.x, worldSize.z)
      });
    }
  });

  // Sort by largest dimension
  roads.sort((a, b) => b.maxDim - a.maxDim);
  const info = roads.map((r, i) => `${i < 2 ? '✓ ' : ''}${r.name}: ${r.maxDim.toFixed(1)}`).join('<br>');
  document.getElementById('status').innerHTML = 'Roads (top 2 used):<br>' + info;

  // Hide all except the two largest
  roads.forEach((r, i) => {
    r.mesh.visible = i < 2;
  });

  // Center the whole pack
  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  root.position.sub(center);
  root.position.y = 0.2;

  console.log('Road pack loaded and centered. Top 2 roads visible.');
}, undefined, (err) => {
  console.error('Road load error:', err);
  document.getElementById('status').textContent = 'Load error: ' + (err.message || err);
});

// Resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Animation loop
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();

  if (controls.isLocked) {
    direction.z = Number(keys.w) - Number(keys.s);
    direction.x = Number(keys.d) - Number(keys.a);
    direction.normalize();

    velocity.x = direction.x * moveSpeed * delta;
    velocity.z = direction.z * moveSpeed * delta;
    velocity.y = (Number(keys.space) - Number(keys.shift)) * moveSpeed * delta;

    controls.moveRight(velocity.x);
    controls.moveForward(velocity.z);
    controls.getObject().position.y += velocity.y;
  }

  renderer.render(scene, camera);
}
animate();

console.log('Traffic light simulator ready. Use buttons to control signals. WASD + mouse for free fly.');
