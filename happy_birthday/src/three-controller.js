import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

// Custom Cinematic Lens Shader (Chromatic Aberration + Film Grain + Vignette)
const CinematicLensShader = {
  uniforms: {
    'tDiffuse': { value: null },
    'uTime': { value: 0 },
    'uNoiseIntensity': { value: 0.08 },
    'uChromaticIntensity': { value: 0.003 },
    'uVignetteDarkness': { value: 1.5 },
    'uVignetteOffset': { value: 0.8 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uNoiseIntensity;
    uniform float uChromaticIntensity;
    uniform float uVignetteDarkness;
    uniform float uVignetteOffset;
    varying vec2 vUv;

    // Pseudo-random generator for noise
    float random(vec2 coords) {
      return fract(sin(dot(coords.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 uv = vUv;
      
      // Chromatic Aberration (RGB shift at edges)
      vec2 dist = uv - 0.5;
      float d = dot(dist, dist);
      vec2 offset = dist * uChromaticIntensity * d;
      
      vec4 rCol = texture2D(tDiffuse, uv - offset);
      vec4 gCol = texture2D(tDiffuse, uv);
      vec4 bCol = texture2D(tDiffuse, uv + offset);
      vec4 tex = vec4(rCol.r, gCol.g, bCol.b, 1.0);

      // Film Grain
      float noise = (random(uv + sin(uTime)) - 0.5) * uNoiseIntensity;
      tex.rgb += vec3(noise);

      // Vignette
      float vignette = 1.0 - d * uVignetteDarkness;
      vignette = clamp(vignette, 0.0, 1.0);
      tex.rgb *= pow(vignette, uVignetteOffset);

      gl_FragColor = tex;
    }
  `
};

export class ThreeController {
  constructor() {
    this.container = null;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.composer = null;
    this.clock = new THREE.Clock();
    
    // Light rigs
    this.mouseLight = null;
    this.ambientLight = null;
    
    // Objects
    this.particles = null;
    this.sculptureGroup = null;
    this.sculptures = [];
    this.starPoints = 365;
    this.pointLights365 = [];
    this.pointLightGroup = null;
    this.oracleMesh = null;
    this.doorsGroup = null;
    this.fireworks = [];
    
    // Scroll and Mouse tracking
    this.scrollProgress = 0;
    this.currentSection = 0;
    this.mouse = new THREE.Vector2(0, 0);
    this.targetMouse = new THREE.Vector2(0, 0);
    this.raycaster = new THREE.Raycaster();
    
    // Animation targets
    this.cameraTargetPos = new THREE.Vector3(0, 0, 15);
    this.cameraTargetLook = new THREE.Vector3(0, 0, 0);
    this.sculptureRotateSpeed = 0.15;
    this.fogColor = 0x050505;
    this.glowColor = new THREE.Color("#529b8c");
  }

  init(container) {
    this.container = container;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050505);
    this.scene.fog = new THREE.FogExp2(0x050505, 0.035);

    // Camera
    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 100);
    this.camera.position.copy(this.cameraTargetPos);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    container.appendChild(this.renderer.domElement);

    // Lighting
    this.ambientLight = new THREE.AmbientLight(0xfaf6ee, 0.15); // Warm Ivory ambient
    this.scene.add(this.ambientLight);

    const keyLight = new THREE.DirectionalLight(0xfaf6ee, 1.2);
    keyLight.position.set(5, 10, 7);
    this.scene.add(keyLight);

    // Volumetric Mouse Spotlight
    this.mouseLight = new THREE.PointLight(0xc87a66, 0, 15, 2); // Muted coral light
    this.scene.add(this.mouseLight);

    // Setup elements
    this.createSpaceDust();
    this.createCentralSculptures();
    this.create365LightsField();
    this.createFutureDoors();
    this.createOracleOrbit();
    
    // Post Processing Composer
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    // Selective Bloom (cinematic bleed)
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      1.5,  // strength
      0.8,  // radius
      0.15  // threshold
    );
    this.composer.addPass(bloomPass);

    // Cinematic Film Lens (grain, CA, vignette)
    this.lensPass = new ShaderPass(CinematicLensShader);
    this.composer.addPass(this.lensPass);

    // Listeners
    window.addEventListener('resize', this.resize.bind(this));
    window.addEventListener('mousemove', this.onMouseMove.bind(this));

    // Start loop
    this.animate();
  }

  createSpaceDust() {
    const particleCount = window.innerWidth < 768 ? 1000 : 3500;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    
    const palette = [
      new THREE.Color("#529b8c"), // Copper
      new THREE.Color("#c87a66"), // Coral
      new THREE.Color("#7793a8"), // Blue
      new THREE.Color("#faf6ee")  // Ivory
    ];

    for (let i = 0; i < particleCount * 3; i += 3) {
      // Wide volume distribution
      positions[i] = (Math.random() - 0.5) * 60;
      positions[i + 1] = (Math.random() - 0.5) * 40;
      positions[i + 2] = (Math.random() - 0.5) * 60;

      const col = palette[Math.floor(Math.random() * palette.length)];
      colors[i] = col.r;
      colors[i + 1] = col.g;
      colors[i + 2] = col.b;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    // Particle Shader material enabling Simplex noise drift
    const material = new THREE.PointsMaterial({
      size: 0.08,
      vertexColors: true,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.particles = new THREE.Points(geometry, material);
    this.scene.add(this.particles);
  }

  createCentralSculptures() {
    this.sculptureGroup = new THREE.Group();
    this.scene.add(this.sculptureGroup);

    // Goated glassmorphism physical material shader settings
    const glassMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xfaf6ee,
      metalness: 0.05,
      roughness: 0.15,
      transmission: 0.95,
      thickness: 2.0,
      ior: 1.5,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide
    });

    const wireframeMaterial = new THREE.MeshBasicMaterial({
      color: 0x529b8c,
      wireframe: true,
      transparent: true,
      opacity: 0.35
    });

    // 1. Primary Central Octahedron Sculpture
    const geom1 = new THREE.OctahedronGeometry(2, 0);
    const mesh1 = new THREE.Mesh(geom1, glassMaterial);
    const wire1 = new THREE.Mesh(geom1, wireframeMaterial);
    mesh1.add(wire1);
    this.sculptureGroup.add(mesh1);
    this.sculptures.push(mesh1);

    // 2. Nested Internal Icosahedron Core
    const geom2 = new THREE.IcosahedronGeometry(0.9, 0);
    const coreMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xc87a66,
      emissive: 0xc87a66,
      emissiveIntensity: 0.3,
      metalness: 0.8,
      roughness: 0.2,
      transmission: 0.3,
      thickness: 1.0
    });
    const mesh2 = new THREE.Mesh(geom2, coreMaterial);
    this.sculptureGroup.add(mesh2);
    this.sculptures.push(mesh2);

    // 3. Orbiting Metal Ring Sculptures
    const ringGeom = new THREE.TorusGeometry(3.5, 0.03, 8, 100);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x8e8980,
      metalness: 0.9,
      roughness: 0.1
    });
    const ring1 = new THREE.Mesh(ringGeom, ringMat);
    ring1.rotation.x = Math.PI / 4;
    this.sculptureGroup.add(ring1);
    this.sculptures.push(ring1);

    const ring2 = new THREE.Mesh(ringGeom, ringMat);
    ring2.rotation.y = Math.PI / 3;
    this.sculptureGroup.add(ring2);
    this.sculptures.push(ring2);
  }

  create365LightsField() {
    this.pointLightGroup = new THREE.Group();
    this.pointLightGroup.position.set(0, 0, -30); // Hidden initially deep in the canvas
    this.scene.add(this.pointLightGroup);

    const nodeGeom = new THREE.SphereGeometry(0.06, 12, 12);
    const activeMat = new THREE.MeshBasicMaterial({
      color: 0xbbf23e, // Chartreuse
      transparent: true,
      opacity: 0.8
    });

    const numPoints = this.starPoints;
    
    // Spread 365 points along a beautiful 3D Fibonacci spiral shape
    for (let i = 0; i < numPoints; i++) {
      const theta = i * 0.15;
      const radius = Math.sqrt(i) * 0.55;
      const x = radius * Math.cos(theta);
      const y = radius * Math.sin(theta);
      const z = (i - numPoints / 2) * 0.08;

      const nodeMat = new THREE.MeshBasicMaterial({
        color: 0x7793a8, // Slate blue inactive
        transparent: true,
        opacity: 0.3
      });

      const mesh = new THREE.Mesh(nodeGeom, nodeMat);
      mesh.position.set(x, y, z);
      mesh.userData = {
        index: i,
        isActive: false,
        activeMaterial: activeMat,
        inactiveMaterial: nodeMat,
        hoveredMaterial: new THREE.MeshBasicMaterial({ color: 0xfaf6ee })
      };

      this.pointLightGroup.add(mesh);
      this.pointLights365.push(mesh);
    }
  }

  createFutureDoors() {
    this.doorsGroup = new THREE.Group();
    this.doorsGroup.position.set(0, -5, -60);
    this.scene.add(this.doorsGroup);

    const doorGeo = new THREE.BoxGeometry(1.5, 3.2, 0.1);
    
    // Material settings for translucent obsidian doors
    const doorMat = new THREE.MeshPhysicalMaterial({
      color: 0x110c0a,
      roughness: 0.1,
      metalness: 0.8,
      transmission: 0.7,
      thickness: 0.5,
      transparent: true,
      opacity: 0.4
    });

    // Create 4 physical doors representing paths
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(doorGeo, doorMat);
      mesh.position.set((i - 1.5) * 4.5, 1.6, 0);
      
      // Wireframe border for edge glow mapping
      const edges = new THREE.EdgesGeometry(doorGeo);
      const glowLine = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x7793a8 }));
      mesh.add(glowLine);
      
      this.doorsGroup.add(mesh);
    }
  }

  createOracleOrbit() {
    // Elegant circular sculpture for the Oracle
    const torusGeom = new THREE.TorusGeometry(1.6, 0.04, 16, 100);
    const torusMat = new THREE.MeshPhysicalMaterial({
      color: 0x529b8c,
      emissive: 0x529b8c,
      emissiveIntensity: 0.4,
      metalness: 0.7,
      roughness: 0.2
    });
    
    this.oracleMesh = new THREE.Mesh(torusGeom, torusMat);
    this.oracleMesh.position.set(0, 0, -90); // Positioned far away
    this.scene.add(this.oracleMesh);
  }

  triggerCelebration() {
    // Spawns cosmic fireworks particles
    const particleCount = 120;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const velocities = [];

    const origin = new THREE.Vector3(
      (Math.random() - 0.5) * 10,
      Math.random() * 5 + 2,
      this.camera.position.z - 12
    );

    for (let i = 0; i < particleCount * 3; i += 3) {
      positions[i] = origin.x;
      positions[i + 1] = origin.y;
      positions[i + 2] = origin.z;

      // Spherical random velocity spread
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos((Math.random() * 2) - 1);
      const speed = Math.random() * 5 + 3;

      velocities.push(
        new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.sin(phi) * Math.sin(theta) * speed,
          Math.cos(phi) * speed
        )
      );
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const colorVal = [0x529b8c, 0xc87a66, 0xbbf23e, 0x7793a8][Math.floor(Math.random() * 4)];
    const mat = new THREE.PointsMaterial({
      color: colorVal,
      size: 0.15,
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const firework = new THREE.Points(geometry, mat);
    this.scene.add(firework);
    this.fireworks.push({ mesh: firework, velocities, timer: 1.5 });
  }

  resize() {
    if (!this.container) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
  }

  onMouseMove(event) {
    // Normalise mouse coords between -1 and 1
    this.targetMouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    this.targetMouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
  }

  setScrollProgress(progress, sectionIndex) {
    this.scrollProgress = progress;
    this.currentSection = sectionIndex;
  }

  raycast(clientX, clientY) {
    this.raycaster.setFromCamera(
      new THREE.Vector2(
        (clientX / window.innerWidth) * 2 - 1,
        -(clientY / window.innerHeight) * 2 + 1
      ),
      this.camera
    );

    // Raycast against the 365 lights field
    if (this.currentSection === 6 || this.currentSection === 7) {
      const intersects = this.raycaster.intersectObjects(this.pointLights365);
      if (intersects.length > 0) {
        return { type: 'star', mesh: intersects[0].object };
      }
    }
    
    // Raycast against Oracle ring
    if (this.currentSection === 11 || this.currentSection === 12) {
      const intersects = this.raycaster.intersectObject(this.oracleMesh);
      if (intersects.length > 0) {
        return { type: 'oracle', mesh: intersects[0].object };
      }
    }

    return null;
  }

  updateCameraRig(delta, elapsed) {
    // Set targets based on narrative chapters
    switch (this.currentSection) {
      case 0: // Preloader
      case 1: // Today is...
      case 2: // Different...
      case 3: // Because...
      case 4: // Hero Main
        // Slow cinematic orbit around central sculpture
        this.cameraTargetPos.set(
          Math.sin(elapsed * 0.15) * 7.5,
          2 + Math.cos(elapsed * 0.08) * 1.5,
          10 + Math.cos(elapsed * 0.15) * 2.5
        );
        this.cameraTargetLook.set(0, 0.5, 0);
        this.mouseLight.intensity = THREE.MathUtils.lerp(this.mouseLight.intensity, 2.5, 0.1);
        this.sculptureRotateSpeed = 0.12;
        break;

      case 5: // Reveal Scroll transition
        // Camera shifts closer to see the sculpture open
        this.cameraTargetPos.set(0, 0, 5.5);
        this.cameraTargetLook.set(0, 0, 0);
        break;

      case 6: // Entering 365
      case 7: // 365 point field active
        // Move camera inside the point field
        this.cameraTargetPos.set(
          Math.sin(elapsed * 0.08) * 3,
          Math.cos(elapsed * 0.05) * 2,
          -25 + (this.scrollProgress * -8)
        );
        this.cameraTargetLook.set(0, 0, -30);
        this.sculptureRotateSpeed = 0.03;
        break;

      case 8: // Quote Gallery panels
        // Position camera drifting sideways through suspended cards
        this.cameraTargetPos.set(
          -4 + Math.sin(elapsed * 0.05) * 2,
          1,
          -45 + (this.scrollProgress * -10)
        );
        this.cameraTargetLook.set(4, 0, -50);
        break;

      case 9: // NEET Chapter
        // Quiet, warm, focused coordinates
        this.cameraTargetPos.set(0, 0, -52);
        this.cameraTargetLook.set(0, 0, -58);
        this.ambientLight.color.setHex(0x1a1210); // Warm reddish fill
        break;

      case 10: // Future Doors
        // Align camera facing the horizon of doors
        this.cameraTargetPos.set(
          (this.mouse.x * 2), 
          -3 + (this.mouse.y * 1), 
          -52
        );
        this.cameraTargetLook.set(0, -3.2, -60);
        break;

      case 11: // Serious Machine console area
        this.cameraTargetPos.set(2, 0.5, -60);
        this.cameraTargetLook.set(-1, -0.5, -65);
        break;

      case 12: // Oracle Ring
        // View orbiting torus directly
        this.cameraTargetPos.set(
          Math.sin(elapsed * 0.25) * 1.5,
          Math.cos(elapsed * 0.15) * 1,
          -86
        );
        this.cameraTargetLook.set(0, 0, -90);
        break;

      case 13: // Friendship archive cards
        this.cameraTargetPos.set(-3, 1, -95);
        this.cameraTargetLook.set(1, 0, -100);
        break;

      case 14: // Quiet Section - Fade out 3D elements
        this.cameraTargetPos.set(0, 0, -110);
        this.cameraTargetLook.set(0, 0, -120);
        break;

      case 15: // Star field clicks
        this.cameraTargetPos.set(0, 0, -125);
        this.cameraTargetLook.set(0, 0, -135);
        break;

      case 16: // Interlude Pause
      case 17: // Final Message
        // Align camera facing deep space void
        this.cameraTargetPos.set(0, 0, -145);
        this.cameraTargetLook.set(0, 0, -155);
        break;

      case 18: // Cosmic Celebration
        // Fast camera spins and close fly-bys
        this.cameraTargetPos.set(
          Math.sin(elapsed * 0.8) * 8.5,
          Math.cos(elapsed * 0.4) * 4,
          -165 + Math.sin(elapsed * 0.3) * 5
        );
        this.cameraTargetLook.set(0, 0, -170);
        break;

      case 19: // Secret Ending
        this.cameraTargetPos.set(0, 0, -190);
        this.cameraTargetLook.set(0, 0, -200);
        break;
        
      default:
        break;
    }

    // Apply Lerped Camera Parallax using mouse coordinates
    const lerpedPos = new THREE.Vector3().copy(this.cameraTargetPos);
    lerpedPos.x += this.mouse.x * 2.2;
    lerpedPos.y += this.mouse.y * 1.6;

    this.camera.position.lerp(lerpedPos, 0.045);

    // Look at target lerping
    const lookTarget = new THREE.Vector3().copy(this.cameraTargetLook);
    // Slight mouse looking influence
    lookTarget.x += this.mouse.x * 0.8;
    lookTarget.y += this.mouse.y * 0.5;
    
    // Custom lerped lookAt
    const currentLook = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).add(this.camera.position);
    currentLook.lerp(lookTarget, 0.05);
    this.camera.lookAt(currentLook);
  }

  animate() {
    requestAnimationFrame(this.animate.bind(this));

    const delta = this.clock.getDelta();
    const elapsed = this.clock.getElapsedTime();

    // Lerp mouse coordinates for heavy fluid inertia
    this.mouse.x = THREE.MathUtils.lerp(this.mouse.x, this.targetMouse.x, 0.06);
    this.mouse.y = THREE.MathUtils.lerp(this.mouse.y, this.targetMouse.y, 0.06);

    // Link mouse spotlight position to cursor coordinates
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -this.camera.position.z + 5);
    const targetPoint = new THREE.Vector3();
    this.raycaster.ray.intersectPlane(plane, targetPoint);
    this.mouseLight.position.lerp(targetPoint, 0.1);

    // Update Camera position and focal targets
    this.updateCameraRig(delta, elapsed);

    // Animate central glass sculptures
    if (this.sculptureGroup) {
      this.sculptureGroup.position.y = Math.sin(elapsed * 0.5) * 0.25;
      
      // Sculpture 1 (Outer octahedron)
      this.sculptures[0].rotation.y = elapsed * this.sculptureRotateSpeed;
      this.sculptures[0].rotation.x = elapsed * (this.sculptureRotateSpeed * 0.5);

      // Sculpture 2 (Inner Core)
      this.sculptures[1].rotation.y = -elapsed * (this.sculptureRotateSpeed * 1.5);
      this.sculptures[1].rotation.z = elapsed * (this.sculptureRotateSpeed * 0.8);
      
      // If we scroll into reveal section, open outer sculpture scale
      if (this.currentSection >= 5) {
        const scaleFactor = 1.0 + (this.scrollProgress * 0.4);
        this.sculptures[0].scale.set(scaleFactor, scaleFactor, scaleFactor);
      }
    }

    // Space Dust Drift (Simplex noise simulation via sine waves)
    if (this.particles) {
      this.particles.rotation.y = elapsed * 0.015;
      this.particles.rotation.z = elapsed * 0.008;
      
      // Make particles rush past if we are in transition triggers
      if (this.currentSection === 4 && this.scrollProgress > 0.8) {
        this.particles.position.z += 0.8;
      } else {
        this.particles.position.z = THREE.MathUtils.lerp(this.particles.position.z, 0, 0.05);
      }
    }

    // Oracle mesh animation
    if (this.oracleMesh && (this.currentSection === 11 || this.currentSection === 12)) {
      this.oracleMesh.rotation.x = elapsed * 0.4;
      this.oracleMesh.rotation.y = elapsed * 0.2;
      this.oracleMesh.rotation.z = elapsed * 0.1;
    }

    // Animate point lights field (365 lights)
    if (this.pointLightGroup) {
      // Gentle wavy motion of the point field
      this.pointLightGroup.rotation.z = Math.sin(elapsed * 0.1) * 0.08;
      
      // Make individual points fluctuate glow
      this.pointLights365.forEach((p, idx) => {
        if (!p.userData.isActive) {
          const wave = Math.sin(elapsed * 2 + idx * 0.1);
          p.scale.setScalar(1.0 + wave * 0.15);
          p.material.opacity = 0.2 + (wave + 1.0) * 0.1;
        }
      });
    }

    // Manage expanding celebration fireworks
    for (let i = this.fireworks.length - 1; i >= 0; i--) {
      const f = this.fireworks[i];
      f.timer -= delta;
      
      const posAttr = f.mesh.geometry.attributes.position;
      const count = posAttr.count;

      for (let j = 0; j < count; j++) {
        const vx = f.velocities[j].x;
        const vy = f.velocities[j].y;
        const vz = f.velocities[j].z;

        posAttr.setX(j, posAttr.getX(j) + vx * delta);
        posAttr.setY(j, posAttr.getY(j) + vy * delta - 0.25 * delta); // Gravitational pull downward
        posAttr.setZ(j, posAttr.getZ(j) + vz * delta);
        
        // Slow down velocities
        f.velocities[j].multiplyScalar(0.98);
      }
      
      posAttr.needsUpdate = true;
      f.mesh.material.opacity = Math.max(0, f.timer / 1.5);

      if (f.timer <= 0) {
        this.scene.remove(f.mesh);
        f.mesh.geometry.dispose();
        f.mesh.material.dispose();
        this.fireworks.splice(i, 1);
      }
    }

    // Update uniform time for film grain lens shaders
    if (this.lensPass) {
      this.lensPass.uniforms['uTime'].value = elapsed;
      
      // Update values dynamically to match quiet moments
      if (this.currentSection === 14) { // Quiet Section
        this.lensPass.uniforms['uNoiseIntensity'].value = THREE.MathUtils.lerp(this.lensPass.uniforms['uNoiseIntensity'].value, 0.03, 0.02);
      } else {
        this.lensPass.uniforms['uNoiseIntensity'].value = THREE.MathUtils.lerp(this.lensPass.uniforms['uNoiseIntensity'].value, 0.08, 0.02);
      }
    }

    // Render pass chain composer
    if (this.composer) {
      this.composer.render();
    }
  }
}
