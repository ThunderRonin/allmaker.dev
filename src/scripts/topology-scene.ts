import * as THREE from 'three';

type SceneCallbacks = { onReady: () => void; onUnavailable: () => void };
type SceneHandle = { pause: () => void; resume: () => void; refresh: () => void; dispose: () => void };
type Behavior = 'seeker' | 'orbiter' | 'wanderer' | 'evasive';

type Particle = {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  acc: THREE.Vector3;
  home: THREE.Vector3;
  behavior: Behavior;
  mass: number;
  maxSpeed: number;
  orbitCenter: THREE.Vector3;
  orbitRadius: THREE.Vector3;
  orbitSpeed: number;
  orbitPhase: number;
  harmonicFreqs: THREE.Vector3;
  harmonicPhases: THREE.Vector3;
  drag: number;
  baseColor: THREE.Color;
  currentColor: THREE.Color;
  energy: number;
};

type MicroProbe = {
  mesh: THREE.LineSegments;
  material: THREE.LineBasicMaterial;
  baseColor: THREE.Color;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Vector3;
  rotSpeed: THREE.Vector3;
  orbitCenter: THREE.Vector3;
  orbitRadius: THREE.Vector3;
  orbitSpeed: number;
  orbitPhase: number;
  mass: number;
  energy: number;
};

export function mountTopologyScene(host: HTMLElement, callbacks: SceneCallbacks): SceneHandle {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  let renderer: THREE.WebGLRenderer | undefined;
  let resizeObserver: ResizeObserver | undefined;
  let rafId = 0;
  let timerId = 0;
  let active = false;
  let disposed = false;
  let initialized = false;
  let previousTime = 0;
  let elapsed = 0;
  let width = window.innerWidth;
  let height = window.innerHeight;

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    active = false;
    if (rafId) cancelAnimationFrame(rafId);
    if (timerId) window.clearTimeout(timerId);
    resizeObserver?.disconnect();
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerout', onPointerOut);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onResize);
    renderer?.domElement.removeEventListener('webglcontextlost', onContextLost);
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    renderer?.dispose();
    renderer?.domElement.remove();
    renderer = undefined;
  };

  const addGeometry = <T extends THREE.BufferGeometry>(geometry: T): T => {
    geometries.add(geometry);
    return geometry;
  };
  const addMaterial = <T extends THREE.Material>(material: T): T => {
    materials.add(material);
    return material;
  };
  let onPointerMove = (_event: PointerEvent) => {};
  let onPointerOut = (_event: PointerEvent) => {};
  let onPointerDown = (_event: PointerEvent) => {};
  let onScroll = () => {};
  let onResize = () => {};
  let onContextLost = (event: Event) => { event.preventDefault(); };

  try {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 1000);
    camera.position.set(0, 0, 160);
    renderer = new THREE.WebGLRenderer({ alpha: false, antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(0x000000, 1);
    renderer.domElement.setAttribute('aria-hidden', 'true');
    renderer.domElement.tabIndex = -1;
    host.appendChild(renderer.domElement);

    const root = new THREE.Group();
    scene.add(root);
    const crimson = new THREE.Color(0xe11d48);
    const brightCrimson = new THREE.Color(0xff3366);
    const slateDark = new THREE.Color(0x3f3f46);
    const slateLight = new THREE.Color(0x71717a);
    const platinum = new THREE.Color(0xd4d4d8);

    // Five independently moving wireframe probes anchor the particle swarm.
    const probeGeometrySources = [
      new THREE.OctahedronGeometry(9, 1),
      new THREE.IcosahedronGeometry(7, 0),
      new THREE.TetrahedronGeometry(8, 0),
      new THREE.DodecahedronGeometry(8, 0),
      new THREE.BoxGeometry(10, 10, 10),
    ];
    const probeBaseColors = [0x40404a, 0x4a1220, 0x3a3a44, 0x40404a, 0x4a1220].map((color) => new THREE.Color(color));
    const probeAnchors = [
      new THREE.Vector3(-45, 20, -10), new THREE.Vector3(50, -15, 10),
      new THREE.Vector3(-30, -35, 15), new THREE.Vector3(40, 30, -20), new THREE.Vector3(0, 0, 5),
    ];
    const probes: MicroProbe[] = probeGeometrySources.map((source, index) => {
      addGeometry(source);
      const geometry = addGeometry(new THREE.WireframeGeometry(source));
      const baseColor = probeBaseColors[index].clone();
      const material = addMaterial(new THREE.LineBasicMaterial({ color: baseColor.clone(), transparent: true, opacity: 0.42 }));
      const mesh = new THREE.LineSegments(geometry, material);
      root.add(mesh);
      const anchor = probeAnchors[index];
      return {
        mesh, material, baseColor, pos: anchor.clone(), vel: new THREE.Vector3(),
        rot: new THREE.Vector3(Math.random() * Math.PI, Math.random() * Math.PI, 0),
        rotSpeed: new THREE.Vector3((Math.random() - 0.5) * 0.005, (Math.random() - 0.5) * 0.006, (Math.random() - 0.5) * 0.004),
        orbitCenter: anchor.clone(),
        orbitRadius: new THREE.Vector3(14 + Math.random() * 16, 10 + Math.random() * 12, 12 + Math.random() * 14),
        orbitSpeed: 0.04 + Math.random() * 0.05,
        orbitPhase: Math.random() * Math.PI * 2,
        mass: 3.5 + Math.random() * 1.5,
        energy: 0,
      };
    });

    const particleCount = 160;
    const spreadX = 220;
    const spreadY = 150;
    const spreadZ = 130;
    const behaviors: Behavior[] = ['seeker', 'orbiter', 'wanderer', 'evasive'];
    const particles: Particle[] = [];
    for (let index = 0; index < particleCount; index++) {
      const sample = Math.random();
      const behavior = behaviors[sample < 0.28 ? 0 : sample < 0.55 ? 1 : sample < 0.82 ? 2 : 3];
      const pos = new THREE.Vector3((Math.random() - 0.5) * spreadX, (Math.random() - 0.5) * spreadY, (Math.random() - 0.5) * spreadZ);
      const baseColor = index % 6 === 0 ? crimson.clone() : index % 4 === 0 ? platinum.clone() : index % 2 === 0 ? slateLight.clone() : slateDark.clone();
      const anchor = probes[index % probes.length].pos;
      particles.push({
        pos, vel: new THREE.Vector3((Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.05),
        acc: new THREE.Vector3(), home: pos.clone(), behavior, mass: 0.8 + Math.random() * 1.6,
        maxSpeed: behavior === 'evasive' ? 0.65 : 0.35 + Math.random() * 0.2, drag: 0.965,
        orbitCenter: anchor,
        orbitRadius: new THREE.Vector3(28 + Math.random() * 40, 20 + Math.random() * 32, 24 + Math.random() * 36),
        orbitSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.04 + Math.random() * 0.06),
        orbitPhase: Math.random() * Math.PI * 2,
        harmonicFreqs: new THREE.Vector3(0.04 + Math.random() * 0.08, 0.05 + Math.random() * 0.09, 0.03 + Math.random() * 0.07),
        harmonicPhases: new THREE.Vector3(Math.random() * Math.PI * 2, Math.random() * Math.PI * 2, Math.random() * Math.PI * 2),
        baseColor, currentColor: baseColor.clone(), energy: 0,
      });
    }

    const nodesGeometry = addGeometry(new THREE.BufferGeometry());
    const nodePositions = new Float32Array(particleCount * 3);
    const nodeColors = new Float32Array(particleCount * 3);
    for (let index = 0; index < particleCount; index++) {
      const offset = index * 3;
      const particle = particles[index];
      nodePositions[offset] = particle.pos.x;
      nodePositions[offset + 1] = particle.pos.y;
      nodePositions[offset + 2] = particle.pos.z;
      nodeColors[offset] = particle.baseColor.r;
      nodeColors[offset + 1] = particle.baseColor.g;
      nodeColors[offset + 2] = particle.baseColor.b;
    }
    nodesGeometry.setAttribute('position', new THREE.BufferAttribute(nodePositions, 3).setUsage(THREE.DynamicDrawUsage));
    nodesGeometry.setAttribute('color', new THREE.BufferAttribute(nodeColors, 3).setUsage(THREE.DynamicDrawUsage));
    root.add(new THREE.Points(nodesGeometry, addMaterial(new THREE.PointsMaterial({ size: 2.6, vertexColors: true, transparent: true, opacity: 0.85 }))));

    const maxConnections = 220;
    const linePositions = new Float32Array(maxConnections * 6);
    const lineColors = new Float32Array(maxConnections * 6);
    const linesGeometry = addGeometry(new THREE.BufferGeometry());
    linesGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3).setUsage(THREE.DynamicDrawUsage));
    linesGeometry.setAttribute('color', new THREE.BufferAttribute(lineColors, 3).setUsage(THREE.DynamicDrawUsage));
    linesGeometry.setDrawRange(0, 0);
    root.add(new THREE.LineSegments(linesGeometry, addMaterial(new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.35 }))));

    const raycaster = new THREE.Raycaster();
    const mouseNorm = new THREE.Vector2();
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const cursorWorld = new THREE.Vector3();
    const clickPoint = new THREE.Vector3();
    const scratch = new THREE.Vector3();
    let hasCursorWorld = false;
    let mouseX = 0;
    let mouseY = 0;
    let targetMouseX = 0;
    let targetMouseY = 0;
    let scrollRatio = 0;
    let targetScrollRatio = 0;

    const updatePointer = (clientX: number, clientY: number) => {
      const bounds = host.getBoundingClientRect();
      const x = clientX - bounds.left;
      const y = clientY - bounds.top;
      targetMouseX = (x / width - 0.5) * 2;
      targetMouseY = -(y / height - 0.5) * 2;
      mouseNorm.x = (x / width) * 2 - 1;
      mouseNorm.y = -(y / height) * 2 + 1;
      raycaster.setFromCamera(mouseNorm, camera);
      hasCursorWorld = raycaster.ray.intersectPlane(plane, cursorWorld) !== null;
    };

    onPointerMove = (event) => updatePointer(event.clientX, event.clientY);
    onPointerOut = (event) => {
      if (!event.relatedTarget) {
        targetMouseX = 0;
        targetMouseY = 0;
        hasCursorWorld = false;
      }
    };
    onScroll = () => {
      const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
      const documentHeight = document.documentElement.scrollHeight - window.innerHeight || 1;
      targetScrollRatio = Math.min(Math.max(scrollY / documentHeight, 0), 1);
    };
    onPointerDown = (event) => {
      updatePointer(event.clientX, event.clientY);
      raycaster.ray.intersectPlane(plane, clickPoint);
      for (const particle of particles) {
        scratch.subVectors(particle.pos, clickPoint);
        const distance = scratch.length();
        const shockRadius = 120;
        if (distance >= shockRadius) continue;
        const force = (1 - distance / shockRadius) * (2.8 / particle.mass);
        scratch.normalize().multiplyScalar(force);
        if (particle.behavior === 'evasive') {
          particle.vel.addScaledVector(scratch, 1.6).add(new THREE.Vector3((Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5));
          particle.energy = 1;
        } else {
          particle.vel.addScaledVector(scratch, particle.behavior === 'seeker' ? 0.7 : particle.behavior === 'orbiter' ? 0.5 : 0.6);
          particle.energy = particle.behavior === 'seeker' ? 0.9 : particle.behavior === 'orbiter' ? 0.8 : 0.7;
        }
      }
      for (const probe of probes) {
        scratch.subVectors(probe.pos, clickPoint);
        const distance = scratch.length();
        const radius = 130;
        if (distance >= radius) continue;
        scratch.normalize().multiplyScalar((1 - distance / radius) * (1.2 / probe.mass));
        probe.vel.add(scratch);
        probe.rotSpeed.x += (Math.random() - 0.5) * 0.03;
        probe.rotSpeed.y += (Math.random() - 0.5) * 0.04;
        probe.rotSpeed.z += (Math.random() - 0.5) * 0.03;
        probe.energy = 1;
      }
    };

    const resize = () => {
      if (!renderer || disposed) return;
      const bounds = host.getBoundingClientRect();
      width = bounds.width || window.innerWidth || 1440;
      height = bounds.height || window.innerHeight || 900;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      if (!document.hidden) renderer.render(scene, camera);
    };
    onResize = resize;
    onContextLost = (event) => {
      event.preventDefault();
      dispose();
      callbacks.onUnavailable();
    };
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, { once: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerout', onPointerOut, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    onScroll();
    resize();

    const updateConnections = () => {
      let lineIndex = 0;
      const connectDistance = 34;
      const addConnection = (from: THREE.Vector3, to: THREE.Vector3, alpha: number, excitement = 0) => {
        if (lineIndex >= maxConnections) return;
        const offset = lineIndex * 6;
        linePositions[offset] = from.x; linePositions[offset + 1] = from.y; linePositions[offset + 2] = from.z;
        linePositions[offset + 3] = to.x; linePositions[offset + 4] = to.y; linePositions[offset + 5] = to.z;
        const intensity = alpha * (0.14 + excitement * 0.4);
        const red = intensity * (1 + excitement * 2.2);
        const green = intensity * (1 - excitement * 0.4);
        const blue = intensity * (1.1 - excitement * 0.2);
        lineColors[offset] = red; lineColors[offset + 1] = green; lineColors[offset + 2] = blue;
        lineColors[offset + 3] = red; lineColors[offset + 4] = green; lineColors[offset + 5] = blue;
        lineIndex++;
      };
      for (let i = 0; i < particles.length && lineIndex < maxConnections - 20; i++) {
        for (let j = i + 1; j < particles.length && lineIndex < maxConnections - 20; j++) {
          const a = particles[i];
          const b = particles[j];
          const distance = a.pos.distanceTo(b.pos);
          if (distance < connectDistance) addConnection(a.pos, b.pos, 1 - distance / connectDistance, Math.max(a.energy, b.energy));
        }
      }
      for (const probe of probes) {
        for (const particle of particles) {
          if (lineIndex >= maxConnections) break;
          const distance = probe.pos.distanceTo(particle.pos);
          if (distance < 38) addConnection(probe.pos, particle.pos, (1 - distance / 38) * 1.55);
        }
        if (lineIndex >= maxConnections) break;
      }
      linesGeometry.setDrawRange(0, lineIndex * 2);
      (linesGeometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (linesGeometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    };

    const animate = (time: number) => {
      rafId = 0;
      if (!active || disposed || !renderer || document.hidden) return;
      const delta = previousTime ? Math.min((time - previousTime) / 1000, 0.05) : 1 / 30;
      previousTime = time;
      elapsed += delta;
      mouseX += (targetMouseX - mouseX) * 0.04;
      mouseY += (targetMouseY - mouseY) * 0.04;
      scrollRatio += (targetScrollRatio - scrollRatio) * 0.05;

      for (const probe of probes) {
        const angle = elapsed * probe.orbitSpeed + probe.orbitPhase;
        const target = scratch.set(
          probe.orbitCenter.x + Math.cos(angle) * probe.orbitRadius.x,
          probe.orbitCenter.y + Math.sin(angle * 1.2) * probe.orbitRadius.y,
          probe.orbitCenter.z + Math.sin(angle) * probe.orbitRadius.z,
        );
        probe.vel.addScaledVector(scratch.sub(probe.pos), 0.02);
        if (hasCursorWorld) {
          scratch.subVectors(probe.pos, cursorWorld);
          const distance = scratch.length();
          if (distance < 45) probe.vel.add(scratch.normalize().multiplyScalar((1 - distance / 45) * 0.18));
        }
        probe.pos.add(probe.vel);
        probe.vel.multiplyScalar(0.95);
        probe.rot.add(probe.rotSpeed);
        probe.rotSpeed.multiplyScalar(0.98);
        probe.mesh.position.copy(probe.pos);
        probe.mesh.rotation.set(probe.rot.x, probe.rot.y, probe.rot.z);
        probe.energy *= 0.94;
        probe.material.color.copy(probe.baseColor).lerp(brightCrimson, probe.energy);
        probe.material.opacity = 0.38 + probe.energy * 0.45;
      }

      const positions = nodesGeometry.attributes.position.array as Float32Array;
      const colors = nodesGeometry.attributes.color.array as Float32Array;
      for (let index = 0; index < particles.length; index++) {
        const particle = particles[index];
        particle.acc.set(0, 0, 0);
        if (particle.behavior === 'seeker') {
          if (hasCursorWorld) {
            scratch.subVectors(cursorWorld, particle.pos);
            const distance = scratch.length();
            if (distance < 90) {
              const tangent = new THREE.Vector3(-scratch.y, scratch.x, scratch.z * 0.1).normalize().multiplyScalar(0.005);
              particle.acc.add(scratch.normalize().multiplyScalar(0.012)).add(tangent);
            } else particle.acc.add(scratch.subVectors(particle.home, particle.pos).multiplyScalar(0.0015));
          }
        } else if (particle.behavior === 'orbiter') {
          particle.orbitPhase += particle.orbitSpeed * delta * 0.45;
          scratch.set(
            particle.orbitCenter.x + Math.cos(particle.orbitPhase) * particle.orbitRadius.x,
            particle.orbitCenter.y + Math.sin(particle.orbitPhase * 1.1) * particle.orbitRadius.y,
            particle.orbitCenter.z + Math.sin(particle.orbitPhase) * particle.orbitRadius.z,
          ).sub(particle.pos);
          particle.acc.add(scratch.multiplyScalar(0.008));
        } else if (particle.behavior === 'wanderer') {
          particle.acc.set(
            Math.sin(elapsed * particle.harmonicFreqs.x + particle.harmonicPhases.x) * 0.012,
            Math.cos(elapsed * particle.harmonicFreqs.y + particle.harmonicPhases.y) * 0.012,
            Math.sin(elapsed * particle.harmonicFreqs.z + particle.harmonicPhases.z) * 0.012,
          );
          particle.acc.add(scratch.subVectors(particle.home, particle.pos).multiplyScalar(0.0015));
        } else {
          if (hasCursorWorld) {
            scratch.subVectors(particle.pos, cursorWorld);
            const distance = scratch.length();
            if (distance < 45) particle.acc.add(scratch.normalize().multiplyScalar((1 - distance / 45) * 0.035));
          }
          particle.acc.x += Math.sin(elapsed * 0.4 + particle.harmonicPhases.x) * 0.006;
          particle.acc.y += Math.cos(elapsed * 0.4 + particle.harmonicPhases.y) * 0.006;
          particle.acc.add(scratch.subVectors(particle.home, particle.pos).multiplyScalar(0.0015));
        }
        particle.vel.add(particle.acc).clampLength(0, particle.maxSpeed).multiplyScalar(particle.drag);
        particle.pos.add(particle.vel);
        const halfX = spreadX / 2 + 15;
        const halfY = spreadY / 2 + 15;
        const halfZ = spreadZ / 2 + 15;
        if (Math.abs(particle.pos.x) > halfX) { particle.pos.x = Math.sign(particle.pos.x) * halfX; particle.vel.x *= -0.8; }
        if (Math.abs(particle.pos.y) > halfY) { particle.pos.y = Math.sign(particle.pos.y) * halfY; particle.vel.y *= -0.8; }
        if (Math.abs(particle.pos.z) > halfZ) { particle.pos.z = Math.sign(particle.pos.z) * halfZ; particle.vel.z *= -0.8; }
        particle.energy *= 0.95;
        particle.currentColor.copy(particle.baseColor).lerp(brightCrimson, particle.energy);
        const offset = index * 3;
        positions[offset] = particle.pos.x; positions[offset + 1] = particle.pos.y; positions[offset + 2] = particle.pos.z;
        colors[offset] = particle.currentColor.r; colors[offset + 1] = particle.currentColor.g; colors[offset + 2] = particle.currentColor.b;
      }
      (nodesGeometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (nodesGeometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
      updateConnections();
      root.rotation.y = mouseX * 0.22 + (scrollRatio - 0.5) * 0.6;
      root.rotation.x = -mouseY * 0.18 + Math.sin(scrollRatio * Math.PI) * 0.2;
      root.position.y = (scrollRatio - 0.5) * -90;
      root.position.z = Math.sin(scrollRatio * Math.PI) * 35;
      renderer.render(scene, camera);
      if (!initialized) { initialized = true; callbacks.onReady(); }
      schedule();
    };

    const schedule = () => {
      if (!active || disposed || document.hidden || rafId || timerId) return;
      timerId = window.setTimeout(() => {
        timerId = 0;
        rafId = requestAnimationFrame(animate);
      }, 1000 / 30);
    };

    return {
      refresh: () => { if (!disposed && !document.hidden) renderer?.render(scene, camera); },
      pause: () => {
        active = false;
        previousTime = 0;
        if (rafId) cancelAnimationFrame(rafId);
        if (timerId) window.clearTimeout(timerId);
        rafId = 0;
        timerId = 0;
      },
      resume: () => {
        if (disposed || active || document.hidden) return;
        active = true;
        renderer?.render(scene, camera);
        if (!initialized) { initialized = true; callbacks.onReady(); }
        schedule();
      },
      dispose,
    };
  } catch (error) {
    dispose();
    callbacks.onUnavailable();
    throw error;
  }
}
