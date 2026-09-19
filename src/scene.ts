import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { standardCameraPose } from "./camera";
import { partColors } from "./colors";
import type { CratePart, CratePartName, Fastener } from "./crate";

const partMaterials: Record<CratePartName, THREE.MeshStandardMaterial> = {
  floor: new THREE.MeshStandardMaterial({ color: partColors.floor, metalness: 0.05, roughness: 0.7 }),
  lid: new THREE.MeshStandardMaterial({ color: partColors.lid, metalness: 0.05, roughness: 0.7 }),
  left: new THREE.MeshStandardMaterial({ color: partColors.left, metalness: 0.05, roughness: 0.7 }),
  right: new THREE.MeshStandardMaterial({ color: partColors.right, metalness: 0.05, roughness: 0.7 }),
  front: new THREE.MeshStandardMaterial({ color: partColors.front, metalness: 0.05, roughness: 0.7 }),
  back: new THREE.MeshStandardMaterial({ color: partColors.back, metalness: 0.05, roughness: 0.7 }),
};

const screwMaterial = new THREE.MeshStandardMaterial({
  color: 0xc5cdd8,
  metalness: 0.9,
  roughness: 0.18,
});

const edgeMaterial = new THREE.LineBasicMaterial({ color: 0x222222 });

function disposeObject(object: THREE.Object3D) {
  object.traverse((node) => {
    if (node instanceof THREE.Mesh || node instanceof THREE.LineSegments) {
      node.geometry.dispose();
    }
  });
}

function clearGroup(group: THREE.Group) {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    disposeObject(child);
  }
}

export function createScene(container: HTMLElement) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf2f2f2);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 20000);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;

  const crateGroup = new THREE.Group();
  scene.add(crateGroup);

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const directional = new THREE.DirectionalLight(0xffffff, 0.9);
  directional.position.set(180, 320, 140);
  scene.add(directional);

  scene.add(new THREE.GridHelper(400, 20, 0xb0b4bc, 0xd5d8de));

  let fitted = false;

  function fitCamera() {
    if (crateGroup.children.length === 0) {
      return;
    }
    const box = new THREE.Box3().setFromObject(crateGroup);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const pose = standardCameraPose(center, Math.max(size.x, size.y, size.z, 1), camera.fov);
    camera.position.set(pose.position.x, pose.position.y, pose.position.z);
    controls.target.set(pose.target.x, pose.target.y, pose.target.z);
    camera.lookAt(pose.target.x, pose.target.y, pose.target.z);
    controls.update();
    fitted = true;
  }

  function addSolid(part: CratePart) {
    if (part.extrude) {
      const shape = new THREE.Shape();
      const ring = part.extrude.points;
      shape.moveTo(ring[0].x, ring[0].y);
      for (let index = 1; index < ring.length; index += 1) {
        shape.lineTo(ring[index].x, ring[index].y);
      }
      shape.closePath();
      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: part.extrude.depth,
        bevelEnabled: false,
        steps: 1,
      });
      const mesh = new THREE.Mesh(geometry, partMaterials[part.name]);
      mesh.position.set(part.position.x, part.position.y, part.position.z);
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 30), edgeMaterial));
      crateGroup.add(mesh);
      return;
    }
    const geometry = new THREE.BoxGeometry(part.size.x, part.size.y, part.size.z);
    const mesh = new THREE.Mesh(geometry, partMaterials[part.name]);
    mesh.position.set(part.position.x, part.position.y, part.position.z);
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry), edgeMaterial));
    crateGroup.add(mesh);
  }

  function addFastener(fastener: Fastener) {
    const geometry = new THREE.CylinderGeometry(fastener.radius, fastener.radius, fastener.length, 12);
    const mesh = new THREE.Mesh(geometry, screwMaterial);
    mesh.position.set(fastener.position.x, fastener.position.y, fastener.position.z);
    if (fastener.axis === "x") {
      mesh.rotation.z = Math.PI / 2;
    } else if (fastener.axis === "z") {
      mesh.rotation.x = Math.PI / 2;
    }
    crateGroup.add(mesh);
  }

  function setCrate(view: { solids: CratePart[]; fasteners: Fastener[] } | null) {
    clearGroup(crateGroup);
    if (!view) {
      return;
    }

    for (const part of view.solids) {
      addSolid(part);
    }
    for (const fastener of view.fasteners) {
      addFastener(fastener);
    }

    if (!fitted) {
      fitCamera();
    }
  }

  function resize() {
    const width = container.clientWidth;
    const height = Math.max(container.clientHeight, 1);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
  }

  window.addEventListener("resize", resize);
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  function tick() {
    requestAnimationFrame(tick);
    controls.update();
    renderer.render(scene, camera);
  }
  tick();

  return { setCrate, resize, resetView: fitCamera };
}
