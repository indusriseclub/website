let heroScrollBeatProgress = 0;
const threeLoopControllers = [];
const sceneCleanupCallbacks = [];

export function setHeroScrollBeatProgress(progress) {
  heroScrollBeatProgress = progress;
}

export function getThreeLoopControllers() {
  return threeLoopControllers;
}

export function updateHeroBeatUI(progress) {
  const captions = [
    document.getElementById("hero-caption-0"),
    document.getElementById("hero-caption-1"),
    document.getElementById("hero-caption-2")
  ];
  if (!captions[0]) return;

  if (window.innerWidth < 1024) {
    captions[0].style.opacity = "1";
    return;
  }

  let activeIdx = 0;
  if (progress >= 0.66) activeIdx = 2;
  else if (progress >= 0.33) activeIdx = 1;

  captions.forEach((cap, idx) => {
    if (!cap) return;
    if (idx === activeIdx) {
      cap.style.opacity = "1";
      cap.style.pointerEvents = "auto";
      cap.style.transform = "translateY(0px)";
    } else {
      cap.style.opacity = "0";
      cap.style.pointerEvents = "none";
      cap.style.transform = "translateY(14px)";
    }
  });
}

export function createMedallionTexture(symbolType) {
  const THREE = window.THREE;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
  grad.addColorStop(0, "rgba(42, 31, 24, 0.92)");
  grad.addColorStop(0.75, "rgba(22, 17, 14, 0.95)");
  grad.addColorStop(1, "rgba(217, 84, 30, 0.45)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#E88B5A";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 128, 116, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "#F4E4D4";
  ctx.fillStyle = "#F4E4D4";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (symbolType === "community") {
    ctx.beginPath();
    ctx.arc(128, 102, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(128, 162, 34, Math.PI, 0);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(84, 114, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(84, 160, 23, Math.PI, 0);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(172, 114, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(172, 160, 23, Math.PI, 0);
    ctx.fill();
  } else if (symbolType === "growth") {
    ctx.fillRect(76, 144, 18, 32);
    ctx.fillRect(106, 128, 18, 48);
    ctx.fillRect(136, 112, 18, 64);
    ctx.fillRect(166, 94, 18, 82);
    ctx.beginPath();
    ctx.moveTo(74, 126);
    ctx.lineTo(122, 96);
    ctx.lineTo(146, 104);
    ctx.lineTo(182, 72);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(164, 72);
    ctx.lineTo(182, 72);
    ctx.lineTo(182, 90);
    ctx.stroke();
  } else if (symbolType === "idea") {
    ctx.beginPath();
    ctx.arc(128, 116, 30, Math.PI * 0.78, Math.PI * 2.22);
    ctx.lineTo(142, 156);
    ctx.lineTo(114, 156);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(116, 170);
    ctx.lineTo(140, 170);
    ctx.moveTo(120, 182);
    ctx.lineTo(136, 182);
    ctx.stroke();
    for (let a = 0; a < 8; a++) {
      const ang = (a * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(ang) * 44, 116 + Math.sin(ang) * 44);
      ctx.lineTo(128 + Math.cos(ang) * 56, 116 + Math.sin(ang) * 56);
      ctx.stroke();
    }
  } else {
    const strokeRoundedRect = (x, y, w, h, r) => {
      if (typeof ctx.roundRect === "function") {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.stroke();
      } else {
        ctx.strokeRect(x, y, w, h);
      }
    };
    strokeRoundedRect(84, 108, 54, 34, 12);
    strokeRoundedRect(118, 116, 54, 34, 12);
    ctx.beginPath();
    ctx.moveTo(96, 148);
    ctx.lineTo(128, 166);
    ctx.lineTo(160, 148);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createVisibilityGatedLoop(container, renderFrame) {
  let rafId = null;
  let inView = true;
  let disposed = false;
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const isVisible = () => !disposed && inView && !document.hidden && container.offsetParent !== null;

  const tick = () => {
    rafId = null;
    if (!isVisible()) return;
    renderFrame();
    if (!reducedMotionQuery.matches) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const start = () => {
    if (rafId === null && isVisible()) {
      if (reducedMotionQuery.matches) {
        renderFrame();
      } else {
        rafId = requestAnimationFrame(tick);
      }
    }
  };

  const stop = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  let io = null;
  if (typeof IntersectionObserver !== "undefined") {
    io = new IntersectionObserver(
      (entries) => {
        inView = entries[0] ? entries[0].isIntersecting : true;
        if (inView) start();
        else stop();
      },
      { threshold: 0.05 }
    );
    io.observe(container);
  }

  const onVisibilityChange = () => {
    if (document.hidden) stop();
    else start();
  };
  document.addEventListener("visibilitychange", onVisibilityChange);

  const onMotionChange = () => {
    stop();
    start();
  };
  if (typeof reducedMotionQuery.addEventListener === "function") {
    reducedMotionQuery.addEventListener("change", onMotionChange);
  }

  const destroy = () => {
    disposed = true;
    stop();
    if (io) io.disconnect();
    document.removeEventListener("visibilitychange", onVisibilityChange);
    if (typeof reducedMotionQuery.removeEventListener === "function") {
      reducedMotionQuery.removeEventListener("change", onMotionChange);
    }
  };

  threeLoopControllers.push({ start, stop, destroy });

  renderFrame();
  if (!reducedMotionQuery.matches) start();

  return { start, stop, destroy };
}

function disposeSceneResources(scene, renderer) {
  scene.traverse((obj) => {
    if (obj.geometry && typeof obj.geometry.dispose === "function") {
      obj.geometry.dispose();
    }
    if (obj.material) {
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      materials.forEach((mat) => {
        if (mat.map && typeof mat.map.dispose === "function") {
          mat.map.dispose();
        }
        if (typeof mat.dispose === "function") {
          mat.dispose();
        }
      });
    }
  });
  if (renderer && typeof renderer.dispose === "function") {
    renderer.dispose();
  }
}

export function initHeroConstellation3D() {
  const THREE = window.THREE;
  const container = document.getElementById("hero-3d-container");
  if (!container || typeof THREE === "undefined") return;

  const scene = new THREE.Scene();
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
  camera.position.set(0, 0, 8.2);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return;
  }
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  container.replaceChildren(renderer.domElement);

  const group = new THREE.Group();
  group.position.set(window.innerWidth >= 1024 ? 1.85 : 0, -0.1, 0);
  scene.add(group);

  const ambient = new THREE.AmbientLight(0xfff2e6, 0.9);
  scene.add(ambient);
  const warmKey = new THREE.PointLight(0xd9541e, 3.8, 22);
  warmKey.position.set(3, 2.5, 5);
  scene.add(warmKey);

  const nodeCoords = [
    [-1.1, 1.0, 0.3], [1.0, 1.1, -0.2], [-0.4, 0.3, 0.7], [0.6, 0.2, 0.6],
    [-1.3, -0.4, -0.3], [1.2, -0.5, 0.2], [-0.3, -0.9, 0.5], [0.5, -1.1, -0.4],
    [0.0, 1.6, 0.1], [-1.7, 0.2, 0.1], [1.7, 0.1, -0.1], [0.0, -1.6, 0.2]
  ];

  const nodeGeo = new THREE.SphereGeometry(0.085, 16, 16);
  const nodeMat = new THREE.MeshBasicMaterial({ color: 0xf48c42 });
  const nodeMeshes = nodeCoords.map((pos) => {
    const m = new THREE.Mesh(nodeGeo, nodeMat);
    m.position.set(pos[0], pos[1], pos[2]);
    group.add(m);
    return m;
  });

  const linePoints = [];
  for (let i = 0; i < nodeCoords.length; i++) {
    for (let j = i + 1; j < nodeCoords.length; j++) {
      const dx = nodeCoords[i][0] - nodeCoords[j][0];
      const dy = nodeCoords[i][1] - nodeCoords[j][1];
      const dz = nodeCoords[i][2] - nodeCoords[j][2];
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) < 1.95) {
        linePoints.push(new THREE.Vector3(...nodeCoords[i]), new THREE.Vector3(...nodeCoords[j]));
      }
    }
  }
  const latticeGeo = new THREE.BufferGeometry().setFromPoints(linePoints);
  const latticeMat = new THREE.LineBasicMaterial({ color: 0xd9541e, transparent: true, opacity: 0.42 });
  group.add(new THREE.LineSegments(latticeGeo, latticeMat));

  const medallionSpecs = [
    { type: "community", pos: [0, 1.85, 0.45] },
    { type: "growth", pos: [-2.05, 0.05, 0.35] },
    { type: "idea", pos: [2.05, 0.05, 0.35] },
    { type: "handshake", pos: [0, -1.85, 0.45] }
  ];

  const medallions = medallionSpecs.map((spec) => {
    const tex = createMedallionTexture(spec.type);
    const geo = new THREE.CircleGeometry(0.66, 48);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    mesh.userData.basePos = new THREE.Vector3(...spec.pos);
    group.add(mesh);
    return mesh;
  });

  let targetRotX = 0;
  let targetRotY = 0;
  const onMouseMove = (e) => {
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = (e.clientY / window.innerHeight) * 2 - 1;
    targetRotY = nx * 0.28;
    targetRotX = -ny * 0.2;
  };
  window.addEventListener("mousemove", onMouseMove, { passive: true });

  const onResize = () => {
    if (!container) return;
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    group.position.x = window.innerWidth >= 1024 ? 1.85 : 0;
  };
  window.addEventListener("resize", onResize, { passive: true });

  const clock = new THREE.Clock();
  const renderHeroFrame = () => {
    const t = clock.getElapsedTime();
    const zoomTarget = 8.2 - heroScrollBeatProgress * 1.65;
    camera.position.z += (zoomTarget - camera.position.z) * 0.08;
    warmKey.intensity = 3.6 + heroScrollBeatProgress * 2.0;

    group.rotation.y += (targetRotY + heroScrollBeatProgress * 0.45 - group.rotation.y) * 0.05;
    group.rotation.x += (targetRotX - group.rotation.x) * 0.05;

    const expand = 1 + heroScrollBeatProgress * 0.14;
    medallions.forEach((m, idx) => {
      const bp = m.userData.basePos;
      m.position.x = bp.x * expand;
      m.position.y = bp.y * expand + Math.sin(t * 1.5 + idx) * 0.06;
      m.lookAt(camera.position);
    });

    nodeMeshes.forEach((n, idx) => {
      const s = 0.88 + Math.sin(t * 2.4 + idx) * 0.22;
      n.scale.set(s, s, s);
    });

    renderer.render(scene, camera);
  };

  const loop = createVisibilityGatedLoop(container, renderHeroFrame);

  const cleanup = () => {
    loop.destroy();
    window.removeEventListener("mousemove", onMouseMove);
    window.removeEventListener("resize", onResize);
    disposeSceneResources(scene, renderer);
  };
  const onContextLost = (e) => {
    e.preventDefault();
    cleanup();
  };
  renderer.domElement.addEventListener("webglcontextlost", onContextLost);
  sceneCleanupCallbacks.push(() => {
    renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
    cleanup();
  });
}

export function initVisionTopology3D() {
  const THREE = window.THREE;
  const container = document.getElementById("vision-3d-container");
  if (!container || typeof THREE === "undefined") return;

  const scene = new THREE.Scene();
  const w = container.clientWidth || 380;
  const h = container.clientHeight || 380;
  const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
  camera.position.set(0, 0, 5.2);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return;
  }
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  container.replaceChildren(renderer.domElement);

  const coreGeo = new THREE.IcosahedronGeometry(1.45, 1);
  const wireGeo = new THREE.WireframeGeometry(coreGeo);
  coreGeo.dispose();
  const wireMat = new THREE.LineBasicMaterial({ color: 0xd9541e, transparent: true, opacity: 0.65 });
  const wireMesh = new THREE.LineSegments(wireGeo, wireMat);
  scene.add(wireMesh);

  const innerGeo = new THREE.OctahedronGeometry(0.75, 0);
  const innerMat = new THREE.MeshBasicMaterial({ color: 0xf4f0e8, wireframe: true, transparent: true, opacity: 0.45 });
  const innerMesh = new THREE.Mesh(innerGeo, innerMat);
  scene.add(innerMesh);

  const pulseGeo = new THREE.SphereGeometry(0.09, 16, 16);
  const pulseMat = new THREE.MeshBasicMaterial({ color: 0xff9e66 });
  const pulseMesh = new THREE.Mesh(pulseGeo, pulseMat);
  scene.add(pulseMesh);

  const onResize = () => {
    if (!container) return;
    const nw = container.clientWidth || 380;
    const nh = container.clientHeight || 380;
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh);
  };
  window.addEventListener("resize", onResize, { passive: true });

  const clock = new THREE.Clock();
  const renderVisionFrame = () => {
    const t = clock.getElapsedTime();
    wireMesh.rotation.y = t * 0.28;
    wireMesh.rotation.x = Math.sin(t * 0.2) * 0.25;
    innerMesh.rotation.y = -t * 0.45;
    innerMesh.rotation.z = t * 0.3;

    pulseMesh.position.set(Math.cos(t * 1.4) * 1.85, Math.sin(t * 1.4) * 0.95, Math.sin(t * 1.4) * 1.4);
    renderer.render(scene, camera);
  };

  const loop = createVisibilityGatedLoop(container, renderVisionFrame);

  const cleanup = () => {
    loop.destroy();
    window.removeEventListener("resize", onResize);
    disposeSceneResources(scene, renderer);
  };
  const onContextLost = (e) => {
    e.preventDefault();
    cleanup();
  };
  renderer.domElement.addEventListener("webglcontextlost", onContextLost);
  sceneCleanupCallbacks.push(() => {
    renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
    cleanup();
  });
}

export function disposeThreeScenes() {
  while (sceneCleanupCallbacks.length) {
    const fn = sceneCleanupCallbacks.pop();
    fn();
  }
  threeLoopControllers.length = 0;
}

export function initThreeScenes() {
  initHeroConstellation3D();
  initVisionTopology3D();
  window.addEventListener("pagehide", disposeThreeScenes, { once: true });
}
