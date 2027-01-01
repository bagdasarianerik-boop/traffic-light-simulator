import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

document.getElementById('status').textContent = 'Script started…';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 100, 400);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 2000);
camera.position.set(0, 30, 60);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 0.6));
const sun = new THREE.DirectionalLight(0xffffff, 0.9);
sun.position.set(80, 120, 50);
sun.castShadow = true;
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(600, 600),
  new THREE.MeshStandardMaterial({ color: 0x3a5f0b })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(300, 60, 0x888888, 0x444444);
grid.position.y = 0.05;
scene.add(grid);

const statusEl = document.getElementById('status');

const controls = new PointerLockControls(camera, document.body);
scene.add(controls.getObject());

const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
const moveSpeed = 40;

document.addEventListener('click', () => { if (!controls.isLocked) controls.lock(); });
controls.addEventListener('lock', () => { statusEl.textContent = 'Mouse locked — WASD to fly'; });
controls.addEventListener('unlock', () => { statusEl.textContent = 'Click the page to fly'; });

const keys = { w: false, a: false, s: false, d: false, space: false, shift: false };
document.addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (k in keys) keys[k] = true; if (e.code === 'Space') keys.space = true; });
document.addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (k in keys) keys[k] = false; if (e.code === 'Space') keys.space = false; });

const loader = new GLTFLoader();
statusEl.textContent = 'Starting load…';

loader.load('TRAFFIC LIGHT SIMULATOR .glb', (gltf) => {
  statusEl.textContent = 'Parsing…';
  const root = gltf.scene;
  root.scale.setScalar(1);
  root.traverse(child => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  scene.add(root);

  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  root.position.sub(center);
  root.position.y = 0.1;

  const signals = { N: [], S: [], E: [], W: [] };

  root.traverse(child => {
    if (!child.isMesh) return;
    const name = child.name || '';
    if (!/glass|lights/i.test(name)) return;

    if (name.includes('.001')) signals.S.push(child);
    else if (name.includes('.002')) signals.W.push(child);
    else if (name.includes('.003')) signals.E.push(child);
    else signals.N.push(child);
  });

  console.log('Signals:', {
    N: signals.N.map(m => m.name),
    S: signals.S.map(m => m.name),
    E: signals.E.map(m => m.name),
    W: signals.W.map(m => m.name)
  });

  window.signals = signals;

  statusEl.innerHTML = `Loaded<br>N:${signals.N.length} S:${signals.S.length} E:${signals.E.length} W:${signals.W.length}<br>Click to fly`;
}, (xhr) => {
  if (xhr.lengthComputable && xhr.total) {
    statusEl.textContent = `Loading… ${Math.round(xhr.loaded / xhr.total * 100)}%`;
  } else {
    statusEl.textContent = `Loading… ${(xhr.loaded / 1024 / 1024).toFixed(1)} MB`;
  }
}, (err) => {
  console.error(err);
  statusEl.textContent = 'Failed to load TRAFFIC LIGHT SIMULATOR .glb';
});

function setSignals(list, state) {
  const colorMap = { red: 0xff0000, yellow: 0xffff00, green: 0x00ff00, off: 0x111111 };
  (list || []).forEach(mesh => {
    if (!mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach(m => {
      m.emissive = m.emissive || new THREE.Color();
      m.emissive.setHex(colorMap[state] || colorMap.off);
      m.emissiveIntensity = state === 'off' ? 0 : 4;
      m.needsUpdate = true;
    });
  });
}

function setAll(state) {
  const s = window.signals || { N: [], S: [], E: [], W: [] };
  setSignals(s.N, state);
  setSignals(s.S, state);
  setSignals(s.E, state);
  setSignals(s.W, state);
}

function clearButtons() {
  document.querySelectorAll('#controls button').forEach(b => b.classList.remove('active'));
}

function activatePhase(pair) {
  clearButtons();
  setAll('red');
  if (!window.signals) return;
  if (pair === 'ns') {
    setSignals(window.signals.N, 'green');
    setSignals(window.signals.S, 'green');
    document.getElementById('ns-through')?.classList.add('active');
    statusEl.textContent = 'N/S green';
  } else if (pair === 'ew') {
    setSignals(window.signals.E, 'green');
    setSignals(window.signals.W, 'green');
    document.getElementById('ew-through')?.classList.add('active');
    statusEl.textContent = 'E/W green';
  } else {
    statusEl.textContent = 'All red';
  }
}

document.getElementById('ns-through').onclick = () => activatePhase('ns');
document.getElementById('ns-left').onclick = () => activatePhase('ns');
document.getElementById('ew-through').onclick = () => activatePhase('ew');
document.getElementById('ew-left').onclick = () => activatePhase('ew');
document.getElementById('all-red').onclick = () => activatePhase(null);
activatePhase(null);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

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
