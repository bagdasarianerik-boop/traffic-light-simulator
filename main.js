import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

document.getElementById('status').textContent = 'Script started…';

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

scene.add(new THREE.AmbientLight(0xffffff, 0.7));
const sun = new THREE.DirectionalLight(0xffffff, 0.9);
sun.position.set(60, 100, 40);
sun.castShadow = true;
scene.add(sun);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x3a5f0b }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(200, 40, 0x888888, 0x444444);
grid.position.y = 0.05;
scene.add(grid);

const statusEl = document.getElementById('status');

const controls = new PointerLockControls(camera, document.body);
scene.add(controls.getObject());

const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
const moveSpeed = 30;

document.addEventListener('click', () => { if (!controls.isLocked) controls.lock(); });
controls.addEventListener('lock', () => { statusEl.textContent = 'Mouse locked — WASD to fly'; });
controls.addEventListener('unlock', () => { statusEl.textContent = 'Click the page to fly'; });

const keys = { w: false, a: false, s: false, d: false, space: false, shift: false };
document.addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (k in keys) keys[k] = true; if (e.code === 'Space') keys.space = true; });
document.addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (k in keys) keys[k] = false; if (e.code === 'Space') keys.space = false; });

const loader = new GLTFLoader();
statusEl.textContent = 'Starting load…';

loader.load('Intersection.glb.glb', (gltf) => {
  statusEl.textContent = 'Parsing…';
  const root = gltf.scene;
  root.scale.setScalar(1);
  root.traverse(child => { if (child.isMesh) { child.castShadow = true; child.receiveShadow = true; } });
  scene.add(root);

  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  root.position.sub(center);
  root.position.y = 0.1;

  const allMeshes = [];
  root.traverse(child => { if (child.isMesh) allMeshes.push(child.name || '(unnamed)'); });
  console.log('ALL MESH NAMES:', allMeshes);

  window.allMeshes = [];
  root.traverse(child => { if (child.isMesh) window.allMeshes.push(child); });

  statusEl.innerHTML = `Loaded<br>Meshes: ${allMeshes.length}<br>Click a signal light (unlocked mouse) to identify`;

  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  renderer.domElement.addEventListener('pointerdown', (event) => {
    if (controls.isLocked) return;
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(window.allMeshes, false);
    if (hits.length) {
      const hit = hits[0].object;
      console.log('Clicked mesh:', hit.name);
      statusEl.textContent = `Clicked: ${hit.name}`;
      if (hit.material && hit.material.emissive) {
        const orig = hit.material.emissive.getHex();
        hit.material.emissive.setHex(0x00ff00);
        setTimeout(() => hit.material.emissive.setHex(orig), 600);
      }
    }
  });
}, (xhr) => {
  if (xhr.lengthComputable && xhr.total) statusEl.textContent = `Loading… ${Math.round(xhr.loaded / xhr.total * 100)}%`;
  else statusEl.textContent = `Loading… ${(xhr.loaded / 1024 / 1024).toFixed(1)} MB`;
}, (err) => {
  console.error(err);
  statusEl.textContent = 'Failed to load Intersection.glb.glb';
});

function setAllSignals(state) {
  const meshes = window.signalMeshes || [];
  const colorMap = { red: 0xff0000, yellow: 0xffff00, green: 0x00ff00, off: 0x222222 };
  meshes.forEach(mesh => {
    if (!mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach(m => {
      m.emissive = m.emissive || new THREE.Color();
      m.emissive.setHex(colorMap[state] || colorMap.off);
      m.emissiveIntensity = state === 'off' ? 0.1 : 2;
    });
  });
}

function clearButtons() { document.querySelectorAll('#controls button').forEach(b => b.classList.remove('active')); }

function activatePhase(pair, type) {
  clearButtons();
  setAllSignals('red');
  if (pair && type) {
    const btn = document.getElementById(`${pair}-${type}`);
    if (btn) btn.classList.add('active');
    statusEl.textContent = `${pair.toUpperCase()} ${type}`;
    setAllSignals('green');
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
