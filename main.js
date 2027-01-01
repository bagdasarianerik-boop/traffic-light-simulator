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

// Load road pack
const loader = new GLTFLoader();
const roadUrl = 'road_pack.glb';

statusEl.textContent = 'Starting load…';

loader.load(
  roadUrl,
  (gltf) => {
    statusEl.textContent = 'Parsing…';
    const root = gltf.scene;

    // Sketchfab models are usually tiny — scale up hard
    root.scale.setScalar(80);

    // Make sure everything is visible initially
    root.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.visible = true;
      }
    });

    scene.add(root);

    // Center the whole pack first so positions are meaningful
    const box = new THREE.Box3().setFromObject(root);
    const center = box.getCenter(new THREE.Vector3());
    root.position.sub(center);
    root.position.y += 0.5;

    // Find the leftmost mesh (far left)
    let leftmost = null;
    let minX = Infinity;
    const meshes = [];
    root.traverse((child) => {
      if (child.isMesh) {
        meshes.push(child);
        const worldPos = new THREE.Vector3();
        child.getWorldPosition(worldPos);
        if (worldPos.x < minX) {
          minX = worldPos.x;
          leftmost = child;
        }
      }
    });

    if (!leftmost) {
      statusEl.textContent = 'No meshes found';
      return;
    }

    // Hide everything except the leftmost
    meshes.forEach((m) => {
      m.visible = (m === leftmost);
    });

    // Clone the leftmost road and rotate it 90° to form the crossing
    const clone = leftmost.clone();
    clone.rotation.y += Math.PI / 2;
    clone.position.set(0, 0, 0);
    root.add(clone);

    // Re-center the pair
    const finalBox = new THREE.Box3().setFromObject(root);
    const finalCenter = finalBox.getCenter(new THREE.Vector3());
    root.position.sub(finalCenter);
    root.position.y = 0.5;

    const size = finalBox.getSize(new THREE.Vector3());
    statusEl.innerHTML = `Intersection ready<br>Using far-left road × 2<br>Size: ${size.x.toFixed(0)} × ${size.z.toFixed(0)}<br>Click to fly`;

    console.log('Intersection created from leftmost road. Size:', size);
  },
  (xhr) => {
    if (xhr.lengthComputable && xhr.total) {
      const pct = Math.round((xhr.loaded / xhr.total) * 100);
      statusEl.textContent = `Loading road… ${pct}%`;
    } else {
      statusEl.textContent = `Loading road… ${(xhr.loaded / 1024).toFixed(0)} KB`;
    }
  },
  (err) => {
    console.error('GLB load failed:', err);
    statusEl.textContent = 'Failed to load road_pack.glb. Hard-refresh (Ctrl+Shift+R) and check console (F12).';
  }
);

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
