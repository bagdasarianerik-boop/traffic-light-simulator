import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

document.getElementById('status').textContent = 'Script started…';

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 80, 300);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 25, 50);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// Lights
scene.add(new THREE.AmbientLight(0xffffff, 0.7));
const sun = new THREE.DirectionalLight(0xffffff, 0.9);
sun.position.set(60, 100, 40);
sun.castShadow = true;
scene.add(sun);

// Ground
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(400, 400),
  new THREE.MeshStandardMaterial({ color: 0x3a5f0b })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Grid
const grid = new THREE.GridHelper(200, 40, 0x888888, 0x444444);
grid.position.y = 0.05;
scene.add(grid);

// Status
const statusEl = document.getElementById('status');

// Free-fly camera
const controls = new PointerLockControls(camera, document.body);
scene.add(controls.getObject());

const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
const moveSpeed = 30;

document.addEventListener('click', () => {
  if (!controls.isLocked) controls.lock();
});

controls.addEventListener('lock', () => {
  statusEl.textContent = 'Mouse locked — WASD to fly, Space/Shift up/down';
});
controls.addEventListener('unlock', () => {
  statusEl.textContent = 'Click the page to fly';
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

// Load the intersection
const loader = new GLTFLoader();
const roadUrl = 'Intersection.glb.glb';

statusEl.textContent = 'Starting load…';

loader.load(
  roadUrl,
  (gltf) => {
    statusEl.textContent = 'Parsing…';
    const root = gltf.scene;

    root.scale.setScalar(1);

    root.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });

    scene.add(root);

    // Center it
    const box = new THREE.Box3().setFromObject(root);
    const center = box.getCenter(new THREE.Vector3());
    root.position.sub(center);
    root.position.y = 0.1;

    const size = box.getSize(new THREE.Vector3());
    statusEl.innerHTML = `Intersection loaded<br>Size: ${size.x.toFixed(0)} × ${size.z.toFixed(0)}<br>Click to fly`;

    console.log('Intersection loaded. Size:', size);
  },
  (xhr) => {
    if (xhr.lengthComputable && xhr.total) {
      const pct = Math.round((xhr.loaded / xhr.total) * 100);
      statusEl.textContent = `Loading intersection… ${pct}%`;
    } else {
      statusEl.textContent = `Loading intersection… ${(xhr.loaded / 1024 / 1024).toFixed(1)} MB`;
    }
  },
  (err) => {
    console.error('GLB load failed:', err);
    statusEl.textContent = 'Failed to load Intersection.glb.glb — hard-refresh and check console.';
  }
);

// --- Signal system (placeholders for testing) ---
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

function createSignalHead(x, y, z) {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x555555 })
  );
  pole.position.y = 0;
  pole.castShadow = true;
  group.add(pole);

  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 2.2, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x222222 })
  );
  housing.position.y = 4.5;
  housing.castShadow = true;
  group.add(housing);

  const lightGeo = new THREE.SphereGeometry(0.28, 16, 16);
  const lights = [];
  [0.6, 0, -0.6].forEach((py) => {
    const mat = new THREE.MeshStandardMaterial({ color: lightColors.off, emissive: lightColors.off, emissiveIntensity: 0.2 });
    const light = new THREE.Mesh(lightGeo, mat);
    light.position.set(0, 4.5 + py, 0.3);
    group.add(light);
    lights.push(light);
  });

  group.userData.lights = lights;
  return group;
}

// Place placeholder poles around a typical intersection (adjust offsets if needed)
const offset = 12;
signals.N.through = createSignalHead(offset, 0, -offset);
signals.N.left = createSignalHead(offset - 3, 0, -offset);
signals.S.through = createSignalHead(-offset, 0, offset);
signals.S.left = createSignalHead(-offset + 3, 0, offset);
signals.E.through = createSignalHead(-offset, 0, -offset);
signals.E.left = createSignalHead(-offset, 0, -offset + 3);
signals.W.through = createSignalHead(offset, 0, offset);
signals.W.left = createSignalHead(offset, 0, offset - 3);

['N', 'S', 'E', 'W'].forEach(dir => {
  scene.add(signals[dir].through);
  scene.add(signals[dir].left);
});

function setLight(group, state) {
  if (!group || !group.userData.lights) return;
  const lights = group.userData.lights;
  const map = { red: [1,0,0], yellow: [0,1,0], green: [0,0,1], off: [0,0,0] };
  const active = map[state] || map.off;
  lights.forEach((light, i) => {
    const on = active[i];
    const col = on ? [lightColors.red, lightColors.yellow, lightColors.green][i] : lightColors.off;
    light.material.color.setHex(col);
    light.material.emissive.setHex(col);
    light.material.emissiveIntensity = on ? 2 : 0.1;
  });
}

function setAll(state) {
  Object.values(signals).forEach(dir => {
    setLight(dir.through, state);
    setLight(dir.left, state);
  });
}

function clearButtons() {
  document.querySelectorAll('#controls button').forEach(b => b.classList.remove('active'));
}

function activatePhase(pair, type) {
  clearButtons();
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
    statusEl.textContent = `${pair.toUpperCase()} ${type} green`;
  } else {
    statusEl.textContent = 'All red';
  }
}

document.getElementById('ns-through').onclick = () => activatePhase('ns', 'through');
document.getElementById('ns-left').onclick = () => activatePhase('ns', 'left');
document.getElementById('ew-through').onclick = () => activatePhase('ew', 'through');
document.getElementById('ew-left').onclick = () => activatePhase('ew', 'left');
document.getElementById('all-red').onclick = () => activatePhase(null, null);

activatePhase(null, null);
// --- end signals ---

// Resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Loop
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
