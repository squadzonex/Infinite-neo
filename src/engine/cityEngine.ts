import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { AtmosphereController } from './atmosphere';
import { InfiniteCityManager, type RadarBuildingRect } from './cityChunks';
import {
  CombatAndVehicleSystem,
  type CombatSnapshot,
  type DifficultyId,
  type GrenadeType,
  type RadarBlip,
  type SpecialAbilityId,
  type VehicleClassId,
  type WeaponId,
} from './combatAndVehicles';
import {
  detectDeviceProfile,
  QUALITY_PROFILES,
  type QualityTierId,
} from './deviceProfile';
import { HovercarTraffic } from './hovercars';
import { SharpenColorGradeShader } from './postFxShaders';
import { ProceduralAudioEngine, type RadioStationId } from './proceduralAudio';
import { createProceduralMaterials, type ProceduralMaterialLibrary } from './proceduralTextures';

export interface TelemetrySnapshot {
  fps: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  cx: number;
  cz: number;
  activeChunks: number;
  qualityTier: QualityTierId;
  isLocked: boolean;
  isTouchExploring: boolean;
  isPhotoMode: boolean;
  isFreeCam: boolean;
  isMuted: boolean;
  gameStarted: boolean;
  isPaused: boolean;
  spawnProtectionLeft: number;
  timeOfDay: number;
  timeLabel: string;
  timeSpeed: number;
  isNight: boolean;
  fov: number;
  radioStation: RadioStationId;
  combat: CombatSnapshot;
  radarBuildings: RadarBuildingRect[];
  radarBlips: RadarBlip[];
}

export class NeoMetropolisEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private composerRT: THREE.WebGLRenderTarget | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private sharpenPass: ShaderPass | null = null;
  private useComposer = false;
  private isSoftwareGl: boolean;

  private materials: ProceduralMaterialLibrary;
  private atmosphere: AtmosphereController;
  private city: InfiniteCityManager;
  private hovercars: HovercarTraffic;
  private combat: CombatAndVehicleSystem;
  private audio: ProceduralAudioEngine;
  private pointerControls: PointerLockControls;
  private radarBuildingsBuf: RadarBuildingRect[] = [];
  private radarBlipsBuf: RadarBlip[] = [];
  private mouseFiringPrimary = false;
  private touchFiringPrimary = false;

  // Player / Camera State
  private keys: Record<string, boolean> = {};
  private walkPos = new THREE.Vector3(0, 1.7, 16);
  private verticalVel = 0;
  private isGrounded = true;
  private bobTimer = 0;
  private walkDir = new THREE.Vector3();
  private forwardVec = new THREE.Vector3();
  private rightVec = new THREE.Vector3();
  private footPos = new THREE.Vector3();

  // Game State Lock, Photo Mode & Free-Cam State
  private gameStarted = false;
  private isPaused = false;
  private spawnProtectionTimer = 0;
  private isPhotoMode = false;
  private isFreeCam = false;
  private isTouchExploring = false;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchSprint = false;
  private touchVert = 0;
  private touchJumpQueued = false;

  // Pointer / Multi-touch Look & Pinch State
  private mouseDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private activeTouches = new Map<number, { x: number; y: number }>();
  private lookTouchId: number | null = null;
  private lastPinchDist: number | null = null;
  private lookEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private vehicleAimYaw = 0;
  private vehicleAimPitch = 0.08;
  private savedWalkPos = new THREE.Vector3();
  private savedWalkQuat = new THREE.Quaternion();
  private qualityTier: QualityTierId;
  private baseFov = 68;
  private lastShadowSnapX = 99999;
  private lastShadowSnapZ = 99999;
  private lastDaylightFactor = -1;
  private lastActiveChunkCount = -1;

  // Timing & Loop
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private fpsFrames = 0;
  private fpsAccum = 0;
  private currentFps = 60;
  private telemetryAccum = 0;
  private onTelemetry: (snap: TelemetrySnapshot) => void;
  private onPhotoModeShortcut: () => void;
  private onHideHudShortcut: () => void;

  constructor(
    container: HTMLElement,
    callbacks: {
      onTelemetry: (snap: TelemetrySnapshot) => void;
      onPhotoModeShortcut: () => void;
      onHideHudShortcut: () => void;
    }
  ) {
    this.container = container;
    this.onTelemetry = callbacks.onTelemetry;
    this.onPhotoModeShortcut = callbacks.onPhotoModeShortcut;
    this.onHideHudShortcut = callbacks.onHideHudShortcut;

    // 1. Software WebGL detection per Three.js skill standards
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.qualityTier = detectDeviceProfile();
    const profile = QUALITY_PROFILES[this.qualityTier];

    // 2. Renderer (adaptive DPR cap based on 6GB Mobile/Tablet vs 8GB+ Desktop tier)
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.qualityTier === 'desktop',
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, profile.maxPixelRatio)
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && profile.shadowMapSize > 0;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // 3. Scene & Camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(68, width / height, 0.15, 1100);
    this.camera.position.copy(this.walkPos);
    this.camera.lookAt(0, 12, -40);

    // 4. Procedural Audio, Shared PBR Pool, Atmosphere (24h Day/Night), City, Hovercars
    this.audio = new ProceduralAudioEngine();
    this.materials = createProceduralMaterials(
      this.renderer,
      profile.textureSize,
      profile.maxAnisotropy
    );
    this.atmosphere = new AtmosphereController(
      this.scene,
      this.renderer,
      this.isSoftwareGl,
      profile.shadowMapSize,
      profile.fogBoost
    );
    this.city = new InfiniteCityManager(
      this.scene,
      this.materials,
      profile.chunkRadius,
      profile.castBuildingShadow,
      profile.showFullExoskeleton,
      profile.localLightCount
    );
    this.hovercars = new HovercarTraffic(this.scene, profile.hovercarCount);
    this.combat = new CombatAndVehicleSystem(
      this.scene,
      this.camera,
      this.city,
      this.audio,
      profile.droneCount
    );

    const initNight = this.atmosphere.getNightAmount();
    this.materials.setDaylightFactor(initNight);
    this.lastDaylightFactor = initNight;

    // Initial city chunks around spawn matching device tier
    this.city.update(this.walkPos.x, this.walkPos.z);
    this.lastActiveChunkCount = this.city.getActiveChunkCount();

    // 5. Lightweight Post-Processing (bypassed completely on Performa 60 FPS for direct render)
    this.useComposer =
      !this.isSoftwareGl && (profile.enableBloom || profile.enableSharpen);
    if (!this.isSoftwareGl) {
      const dpr = Math.min(window.devicePixelRatio, profile.maxPixelRatio);
      const bufW = Math.max(1, Math.floor(width * dpr));
      const bufH = Math.max(1, Math.floor(height * dpr));

      this.composerRT = new THREE.WebGLRenderTarget(bufW, bufH, {
        type: THREE.HalfFloatType,
      });

      this.composer = new EffectComposer(this.renderer, this.composerRT);
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(width, height);
      this.composer.addPass(new RenderPass(this.scene, this.camera));

      const bloomScale = profile.bloomScale;
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(
          Math.max(1, Math.floor(width * bloomScale)),
          Math.max(1, Math.floor(height * bloomScale))
        ),
        this.atmosphere.getBloomStrength(),
        0.32,
        1.04
      );
      this.bloomPass.enabled = profile.enableBloom;
      this.composer.addPass(this.bloomPass);

      this.sharpenPass = new ShaderPass(SharpenColorGradeShader);
      this.sharpenPass.uniforms.uResolution.value.set(bufW, bufH);
      this.sharpenPass.uniforms.uSharpen.value = profile.sharpenAmount;
      this.sharpenPass.uniforms.uDaylightGrade.value = this.atmosphere.getDaylightGrade();
      this.sharpenPass.enabled = profile.enableSharpen;
      this.composer.addPass(this.sharpenPass);

      this.composer.addPass(new OutputPass());
    }

    // 6. PointerLockControls for First-Person Walking (-85° down to +85° straight up)
    this.pointerControls = new PointerLockControls(this.camera, this.renderer.domElement);
    this.pointerControls.minPolarAngle = THREE.MathUtils.degToRad(5);
    this.pointerControls.maxPolarAngle = THREE.MathUtils.degToRad(175);
    this.pointerControls.addEventListener('lock', () => {
      this.audio.init();
      if (!this.gameStarted) {
        this.gameStarted = true;
        this.spawnProtectionTimer = 3.0;
      }
      this.isPaused = false;
      this.emitTelemetry();
    });
    this.pointerControls.addEventListener('unlock', () => {
      this.mouseFiringPrimary = false;
      this.combat.setAds(false);
      if (this.gameStarted && !this.isTouchExploring) {
        this.isPaused = true;
      }
      this.emitTelemetry();
    });

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mousemove', this.handleVehicleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    canvas.addEventListener('wheel', this.handleWheel, { passive: true });
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleVehicleMouseMove = (e: MouseEvent) => {
    if (this.isPhotoMode || !this.pointerControls.isLocked || !this.combat.isInVehicle()) return;
    this.vehicleAimYaw -= e.movementX * 0.0024;
    this.vehicleAimPitch = THREE.MathUtils.clamp(
      this.vehicleAimPitch - e.movementY * 0.0024,
      THREE.MathUtils.degToRad(-85),
      THREE.MathUtils.degToRad(85)
    );
  };

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handleMouseDown = (e: MouseEvent) => {
    if (this.isPhotoMode || !this.pointerControls.isLocked) return;
    this.audio.init();
    if (e.button === 0) {
      this.mouseFiringPrimary = true;
      this.combat.firePrimary();
    } else if (e.button === 2) {
      if (this.combat.isInVehicle()) {
        this.combat.fireSecondary();
      } else {
        this.combat.setAds(true);
        this.emitTelemetry();
      }
    }
  };

  private handleMouseUp = (e: MouseEvent) => {
    if (e.button === 0) {
      this.mouseFiringPrimary = false;
    } else if (e.button === 2) {
      this.combat.setAds(false);
      this.emitTelemetry();
    }
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private syncComposerSize(width: number, height: number) {
    const profile = QUALITY_PROFILES[this.qualityTier];
    const dpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, profile.maxPixelRatio);
    const bufW = Math.max(1, Math.floor(width * dpr));
    const bufH = Math.max(1, Math.floor(height * dpr));

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height);
    this.useComposer =
      !this.isSoftwareGl && (profile.enableBloom || profile.enableSharpen);
    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(
        Math.max(1, Math.floor(width * profile.bloomScale)),
        Math.max(1, Math.floor(height * profile.bloomScale))
      );
      this.bloomPass.enabled = profile.enableBloom;
    }
    if (this.sharpenPass) {
      this.sharpenPass.uniforms.uResolution.value.set(bufW, bufH);
      this.sharpenPass.uniforms.uSharpen.value = profile.sharpenAmount;
      this.sharpenPass.enabled = profile.enableSharpen;
    }
  }

  private handleResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.syncComposerSize(width, height);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    // Ignore shortcuts if user is typing in an input
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
      return;
    }

    this.keys[e.code] = true;

    if (e.code === 'KeyP' && !e.repeat) {
      this.onPhotoModeShortcut();
    } else if (e.code === 'KeyH' && !e.repeat) {
      this.onHideHudShortcut();
    } else if (e.code === 'KeyN' && !e.repeat) {
      this.toggleMute();
    } else if (e.code === 'KeyF' && !e.repeat && !this.isPhotoMode) {
      this.syncToggleVehicle();
      this.emitTelemetry();
    } else if (e.code === 'Digit1') {
      this.combat.setWeapon(0);
    } else if (e.code === 'Digit2') {
      this.combat.setWeapon(1);
    } else if (e.code === 'Digit3') {
      this.combat.setWeapon(2);
    } else if (e.code === 'Digit4') {
      this.combat.setWeapon(3);
    } else if (e.code === 'KeyQ' && !e.repeat && !this.isPhotoMode) {
      this.toggleSpecial();
    } else if (e.code === 'KeyZ' && !e.repeat && !this.isPhotoMode) {
      this.cycleSpecial();
    } else if (e.code === 'KeyR' && !e.repeat) {
      this.cycleRadioStation();
    } else if (e.code === 'KeyG' && !e.repeat && !this.isPhotoMode) {
      this.cycleMission();
    } else if (e.code === 'KeyB' && !e.repeat && !this.isPhotoMode) {
      this.toggleVehicleFlight();
    } else if (e.code === 'KeyV' && !e.repeat && !this.isPhotoMode) {
      this.toggleCameraPerspective();
    } else if (e.code === 'KeyE' && !e.repeat && !this.isPhotoMode) {
      this.throwGrenade();
    } else if (e.code === 'KeyT' && !e.repeat && !this.isPhotoMode) {
      this.cycleGrenadeType();
    } else if (e.code === 'KeyX' && !e.repeat && !this.isPhotoMode) {
      this.triggerMelee();
    } else if (e.code === 'Tab') {
      e.preventDefault();
      if (!this.isPhotoMode) this.setWeaponWheelSlowMo(true);
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
    if (e.code === 'Tab') {
      this.setWeaponWheelSlowMo(false);
    }
  };

  private getPinchDistance(): number | null {
    if (this.activeTouches.size < 2) return null;
    const pts = Array.from(this.activeTouches.values());
    const dx = pts[0].x - pts[1].x;
    const dy = pts[0].y - pts[1].y;
    return Math.hypot(dx, dy);
  }

  private handlePointerDown = (e: PointerEvent) => {
    this.audio.init();

    // Touch & Pen: multi-touch drag-to-look and pinch-to-zoom (never call PointerLock)
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      this.activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activeTouches.size === 2) {
        this.lastPinchDist = this.getPinchDistance();
        this.lookTouchId = null;
        return;
      }

      if (this.activeTouches.size === 1) {
        this.lookTouchId = e.pointerId;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.lookEuler.setFromQuaternion(this.camera.quaternion, 'YXZ');

        // Enter touch exploration on canvas drag once game has started (or outside Photo Mode)
        if (!this.isPhotoMode && this.gameStarted && !this.isTouchExploring) {
          this.isTouchExploring = true;
          this.isPaused = false;
          this.emitTelemetry();
        }
      }
      return;
    }

    // Desktop Mouse
    if (this.isPhotoMode && this.isFreeCam) {
      this.mouseDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.lookEuler.setFromQuaternion(this.camera.quaternion, 'YXZ');
    } else if (!this.isPhotoMode && !this.pointerControls.isLocked) {
      this.lockPointer();
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      if (!this.activeTouches.has(e.pointerId)) return;
      this.activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });

      // Two-finger pinch to zoom FOV in Photo Mode
      if (this.activeTouches.size >= 2 && this.isPhotoMode) {
        const dist = this.getPinchDistance();
        if (dist !== null && this.lastPinchDist !== null) {
          const deltaDist = dist - this.lastPinchDist;
          this.setFov(this.camera.fov - deltaDist * 0.14);
        }
        this.lastPinchDist = dist;
        return;
      }

      // Single-finger look drag in Touch Exploration or Free-Cam Photo Mode
      const canTouchLook =
        (this.isPhotoMode && this.isFreeCam) || (!this.isPhotoMode && this.isTouchExploring);
      if (!canTouchLook || this.lookTouchId !== e.pointerId) return;

      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;

      const sensMult = this.combat.getLookSensitivityMult();
      if (!this.isPhotoMode && this.combat.isInVehicle()) {
        this.vehicleAimYaw -= dx * 0.0046 * sensMult;
        this.vehicleAimPitch = THREE.MathUtils.clamp(
          this.vehicleAimPitch - dy * 0.0046 * sensMult,
          THREE.MathUtils.degToRad(-85),
          THREE.MathUtils.degToRad(85)
        );
      } else {
        this.lookEuler.y -= dx * 0.0046 * sensMult;
        this.lookEuler.x -= dy * 0.0046 * sensMult;
        this.lookEuler.x = THREE.MathUtils.clamp(
          this.lookEuler.x,
          THREE.MathUtils.degToRad(-85),
          THREE.MathUtils.degToRad(85)
        );
        this.camera.quaternion.setFromEuler(this.lookEuler);
      }
      return;
    }

    // Desktop mouse drag in Free-Cam
    if (!this.isPhotoMode || !this.isFreeCam || !this.mouseDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    this.lookEuler.y -= dx * 0.0032;
    this.lookEuler.x -= dy * 0.0032;
    this.lookEuler.x = THREE.MathUtils.clamp(
      this.lookEuler.x,
      THREE.MathUtils.degToRad(-85),
      THREE.MathUtils.degToRad(85)
    );
    this.camera.quaternion.setFromEuler(this.lookEuler);
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      this.activeTouches.delete(e.pointerId);
      if (this.lookTouchId === e.pointerId) {
        this.lookTouchId = null;
      }
      if (this.activeTouches.size < 2) {
        this.lastPinchDist = null;
      }
      // Hand look control smoothly to remaining finger if lifting one of two
      if (this.activeTouches.size === 1) {
        const [remainingId, remainingPt] = Array.from(this.activeTouches.entries())[0];
        this.lookTouchId = remainingId;
        this.lastPointerX = remainingPt.x;
        this.lastPointerY = remainingPt.y;
        this.lookEuler.setFromQuaternion(this.camera.quaternion, 'YXZ');
      }
      return;
    }
    this.mouseDragging = false;
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.isPhotoMode) {
      const nextFov = THREE.MathUtils.clamp(this.camera.fov + e.deltaY * 0.025, 25, 100);
      this.setFov(nextFov);
      return;
    }
    if (!this.combat.isInVehicle()) {
      this.combat.cycleWeapon(e.deltaY > 0 ? 1 : -1);
      this.emitTelemetry();
    }
  };

  public lockPointer() {
    this.audio.init();
    if (!this.isPhotoMode) {
      try {
        if (typeof this.renderer.domElement.requestPointerLock === 'function') {
          this.pointerControls.lock();
        } else {
          this.startTouchExploration();
        }
      } catch {
        this.startTouchExploration();
      }
    }
  }

  public startTouchExploration() {
    this.audio.init();
    if (!this.isPhotoMode) {
      if (!this.gameStarted) {
        this.gameStarted = true;
        this.spawnProtectionTimer = 3.0;
      }
      this.isPaused = false;
      this.isTouchExploring = true;
      this.emitTelemetry();
    }
  }

  public setTouchMove(x: number, y: number) {
    this.touchMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setTouchSprint(active: boolean) {
    this.touchSprint = active;
  }

  public setTouchVertical(dir: number) {
    this.touchVert = THREE.MathUtils.clamp(dir, -1, 1);
  }

  public triggerJump() {
    this.touchJumpQueued = true;
  }

  public setTouchFire(firing: boolean) {
    this.audio.init();
    this.touchFiringPrimary = firing;
    if (firing) this.combat.firePrimary();
  }

  public triggerSecondary() {
    this.audio.init();
    this.combat.fireSecondary();
  }

  public setWeapon(id: WeaponId) {
    this.combat.setWeapon(id);
    this.emitTelemetry();
  }

  public cycleWeapon() {
    this.combat.cycleWeapon(1);
    this.emitTelemetry();
  }

  private syncToggleVehicle() {
    const wasInVehicle = this.combat.isInVehicle();
    const nowInVehicle = this.combat.toggleVehicle(this.walkPos);
    if (!wasInVehicle && nowInVehicle) {
      this.lookEuler.setFromQuaternion(this.camera.quaternion, 'YXZ');
      this.vehicleAimYaw = this.lookEuler.y;
      this.vehicleAimPitch = 0.08;
      // Auto-tune procedural radio station when entering a vehicle
      if (this.audio.getRadioStation() === 0) {
        this.audio.setRadioStation((1 + Math.floor(Math.random() * 3)) as RadioStationId);
      }
    } else if (wasInVehicle && !nowInVehicle) {
      this.lookEuler.set(
        THREE.MathUtils.clamp(
          this.vehicleAimPitch,
          THREE.MathUtils.degToRad(-85),
          THREE.MathUtils.degToRad(85)
        ),
        this.vehicleAimYaw,
        0,
        'YXZ'
      );
      this.camera.quaternion.setFromEuler(this.lookEuler);
    }
  }

  public toggleVehicle() {
    this.audio.init();
    this.syncToggleVehicle();
    this.emitTelemetry();
  }

  public respawnPlayer() {
    this.combat.respawnPlayer(this.walkPos);
    this.camera.position.copy(this.walkPos);
    this.gameStarted = true;
    this.isPaused = false;
    this.spawnProtectionTimer = 3.0;
    this.emitTelemetry();
  }

  public toggleAds() {
    this.audio.init();
    this.combat.toggleAds();
    this.emitTelemetry();
  }

  public setTouchAds(active: boolean) {
    this.audio.init();
    this.combat.setAds(active);
    this.emitTelemetry();
  }

  public rotateLookBy(dx: number, dy: number, sensitivity = 0.0048) {
    const sens = sensitivity * this.combat.getLookSensitivityMult();
    if (!this.isPhotoMode && this.combat.isInVehicle()) {
      this.vehicleAimYaw -= dx * sens;
      this.vehicleAimPitch = THREE.MathUtils.clamp(
        this.vehicleAimPitch - dy * sens,
        THREE.MathUtils.degToRad(-85),
        THREE.MathUtils.degToRad(85)
      );
      return;
    }
    this.lookEuler.setFromQuaternion(this.camera.quaternion, 'YXZ');
    this.lookEuler.y -= dx * sens;
    this.lookEuler.x -= dy * sens;
    this.lookEuler.x = THREE.MathUtils.clamp(
      this.lookEuler.x,
      THREE.MathUtils.degToRad(-85),
      THREE.MathUtils.degToRad(85)
    );
    this.camera.quaternion.setFromEuler(this.lookEuler);
  }

  public setQualityTier(tierId: QualityTierId) {
    if (this.qualityTier === tierId) return;
    this.qualityTier = tierId;
    const profile = QUALITY_PROFILES[tierId];

    // 1. Update DPR, bloom & sharpen composer config
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.syncComposerSize(width, height);

    // 2. Rebuild shared PBR textures in-place at new tier resolution (strictly disposes old textures)
    this.materials.rebuildTextures(profile.textureSize, profile.maxAnisotropy);

    // 3. Shadow map size & fog boost
    this.atmosphere.setShadowConfig(profile.shadowMapSize);
    this.atmosphere.setTierFogBoost(profile.fogBoost);
    this.renderer.shadowMap.needsUpdate = profile.shadowMapSize > 0;

    // 4. Chunk grid radius, building shadow casting, exoskeleton detail & local lights
    this.city.setConfig(
      profile.chunkRadius,
      profile.castBuildingShadow,
      profile.showFullExoskeleton,
      profile.localLightCount,
      this.camera.position.x,
      this.camera.position.z
    );

    // 5. Hovercar count & pooled AI drone count (zero reallocation)
    this.hovercars.setActiveCount(profile.hovercarCount);
    this.combat.setDroneCap(profile.droneCount, this.camera.position);

    this.emitTelemetry();
  }

  public getQualityTier(): QualityTierId {
    return this.qualityTier;
  }

  public setDifficulty(id: DifficultyId) {
    this.combat.setDifficulty(id);
    this.emitTelemetry();
  }

  public getDifficulty(): DifficultyId {
    return this.combat.getDifficulty();
  }

  public toggleSpecial() {
    this.audio.init();
    this.combat.toggleSpecial();
    this.emitTelemetry();
  }

  public cycleSpecial() {
    this.audio.init();
    this.combat.cycleSpecial();
    this.emitTelemetry();
  }

  public setSpecialId(id: SpecialAbilityId) {
    this.audio.init();
    this.combat.setSpecialId(id);
    this.emitTelemetry();
  }

  public setWeaponWheelSlowMo(active: boolean) {
    this.combat.setWeaponWheelSlowMo(active);
    this.emitTelemetry();
  }

  public cycleRadioStation() {
    this.audio.init();
    const next = ((this.audio.getRadioStation() + 1) % 4) as RadioStationId;
    this.audio.setRadioStation(next);
    this.emitTelemetry();
  }

  public setRadioStation(id: RadioStationId) {
    this.audio.init();
    this.audio.setRadioStation(id);
    this.emitTelemetry();
  }

  public cycleMission() {
    this.combat.cycleMission();
    this.emitTelemetry();
  }

  public buyArmor() {
    this.audio.init();
    this.combat.buyArmor();
    this.emitTelemetry();
  }

  public buyMedkit() {
    this.audio.init();
    this.combat.buyMedkit();
    this.emitTelemetry();
  }

  public bribePolice() {
    this.audio.init();
    this.combat.bribePolice();
    this.emitTelemetry();
  }

  public toggleVehicleFlight() {
    this.audio.init();
    this.combat.toggleVehicleFlight();
    this.emitTelemetry();
  }

  public upgradeWeapon(id: WeaponId) {
    this.audio.init();
    this.combat.upgradeWeapon(id);
    this.emitTelemetry();
  }

  public upgradeArmorTier() {
    this.audio.init();
    this.combat.upgradeArmorTier();
    this.emitTelemetry();
  }

  public buyVehicleColor(hex: number) {
    this.audio.init();
    this.combat.buyVehicleColor(hex);
    this.emitTelemetry();
  }

  public deliverVehicle(classId: VehicleClassId) {
    this.audio.init();
    this.combat.deliverVehicle(classId, this.walkPos);
    this.emitTelemetry();
  }

  public toggleCameraPerspective() {
    this.audio.init();
    this.combat.toggleCameraPerspective();
    this.emitTelemetry();
  }

  public setOutfit(outfitId: string) {
    this.audio.init();
    this.combat.setOutfit(outfitId);
    this.emitTelemetry();
  }

  public toggleHelmet() {
    this.audio.init();
    this.combat.toggleHelmet();
    this.emitTelemetry();
  }

  public setCustomPin(x: number, z: number) {
    this.audio.init();
    this.combat.setCustomPin(x, z);
    this.emitTelemetry();
  }

  public clearCustomPin() {
    this.audio.init();
    this.combat.clearCustomPin();
    this.emitTelemetry();
  }

  public throwGrenade() {
    this.audio.init();
    this.combat.throwGrenade();
    this.emitTelemetry();
  }

  public cycleGrenadeType() {
    this.audio.init();
    this.combat.cycleGrenadeType();
    this.emitTelemetry();
  }

  public buyGrenade(kind: GrenadeType) {
    this.audio.init();
    this.combat.buyGrenade(kind);
    this.emitTelemetry();
  }

  public triggerMelee() {
    this.audio.init();
    this.combat.triggerMelee();
    this.emitTelemetry();
  }

  public buyProperty(id: string) {
    this.audio.init();
    this.combat.buyProperty(id);
    this.emitTelemetry();
  }

  public saveCurrentVehicle() {
    this.audio.init();
    this.combat.saveCurrentVehicle();
    this.emitTelemetry();
  }

  public summonSavedVehicle(slotIndex: number) {
    this.audio.init();
    this.combat.summonSavedVehicle(slotIndex, this.walkPos);
    this.emitTelemetry();
  }

  public deleteSavedVehicle(slotIndex: number) {
    this.audio.init();
    this.combat.deleteSavedVehicle(slotIndex);
    this.emitTelemetry();
  }

  public setPhotoMode(enabled: boolean, enableFreeCam = true) {
    if (this.isPhotoMode === enabled) return;
    this.isPhotoMode = enabled;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchVert = 0;

    this.combat.setPhotoModeVisible(enabled);
    if (enabled) {
      this.isPaused = true;
      this.mouseFiringPrimary = false;
      this.touchFiringPrimary = false;
      if (this.pointerControls.isLocked) {
        this.pointerControls.unlock();
      }
      this.savedWalkPos.copy(this.walkPos);
      this.savedWalkQuat.copy(this.camera.quaternion);
      this.setFreeCam(enableFreeCam);
    } else {
      this.mouseDragging = false;
      this.isFreeCam = false;
      this.camera.position.copy(this.savedWalkPos);
      this.camera.quaternion.copy(this.savedWalkQuat);
      this.walkPos.copy(this.savedWalkPos);
      if (this.gameStarted) {
        this.isPaused = !(this.isTouchExploring || this.pointerControls.isLocked);
      }
    }
    this.emitTelemetry();
  }

  public setFreeCam(enabled: boolean) {
    this.isFreeCam = enabled;
    this.touchVert = 0;
    if (!enabled && this.isPhotoMode) {
      // Snap back to street walking position
      this.camera.position.copy(this.savedWalkPos);
      this.camera.quaternion.copy(this.savedWalkQuat);
    }
    this.emitTelemetry();
  }

  public setTimeOfDay(hours: number) {
    this.atmosphere.setTimeOfDay(hours);
    const night = this.atmosphere.getNightAmount();
    this.materials.setDaylightFactor(night);
    this.lastDaylightFactor = night;
    if (this.bloomPass) {
      this.bloomPass.strength = this.atmosphere.getBloomStrength();
    }
    if (this.sharpenPass) {
      this.sharpenPass.uniforms.uDaylightGrade.value = this.atmosphere.getDaylightGrade();
    }
    this.renderer.shadowMap.needsUpdate = this.renderer.shadowMap.enabled;
    this.emitTelemetry();
  }

  public getTimeOfDay(): number {
    return this.atmosphere.getTimeOfDay();
  }

  public setTimeSpeed(mult: number) {
    this.atmosphere.setTimeSpeed(mult);
    this.emitTelemetry();
  }

  public getTimeSpeed(): number {
    return this.atmosphere.getTimeSpeed();
  }

  public setFogDensityMultiplier(mult: number) {
    this.atmosphere.setFogMultiplier(mult);
  }

  public setFov(fov: number) {
    const clamped = THREE.MathUtils.clamp(fov, 25, 100);
    this.baseFov = clamped;
    this.camera.fov = clamped;
    this.camera.updateProjectionMatrix();
  }

  public getFov(): number {
    return Math.round(this.camera.fov);
  }

  public toggleMute(): boolean {
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    this.emitTelemetry();
    return next;
  }

  public captureScreenshot() {
    // Render synchronously immediately before reading buffer
    if (this.composer && this.useComposer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    const dataUrl = this.renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    a.href = dataUrl;
    a.download = `neo-metropolis-${stamp}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  private getGroundHeight(x: number, z: number): number {
    return this.city.getSurfaceHeight(x, z, this.walkPos.y - 1.7) + 1.7;
  }

  private updateWalking(delta: number) {
    const canMove = this.pointerControls.isLocked || this.isTouchExploring;

    const kbForward =
      (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
      (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
    const kbStrafe =
      (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) -
      (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);

    const forwardInput = THREE.MathUtils.clamp(kbForward + this.touchMoveY, -1, 1);
    const strafeInput = THREE.MathUtils.clamp(kbStrafe + this.touchMoveX, -1, 1);

    const inputMag = Math.min(1, Math.hypot(forwardInput, strafeInput));
    const touchMag = Math.hypot(this.touchMoveX, this.touchMoveY);
    const hasMove = canMove && inputMag > 0.04;
    // Analog joystick auto-sprints smoothly when pulled fully to the edge (> 85%)
    const isSprinting =
      this.keys['ShiftLeft'] ||
      this.keys['ShiftRight'] ||
      this.touchSprint ||
      touchMag > 0.85;
    const speed = (isSprinting ? 11.8 : 5.4) * inputMag;

    if (hasMove) {
      this.camera.getWorldDirection(this.forwardVec);
      this.forwardVec.y = 0;
      this.forwardVec.normalize();
      this.rightVec.crossVectors(this.forwardVec, this.camera.up).normalize();

      this.walkDir
        .set(0, 0, 0)
        .addScaledVector(this.forwardVec, forwardInput)
        .addScaledVector(this.rightVec, strafeInput)
        .normalize();

      this.walkPos.x += this.walkDir.x * speed * delta;
      this.walkPos.z += this.walkDir.z * speed * delta;

      // Foot-level 3D AABB collision resolution (collides with desks & piers, walks under lobbies/skyways)
      this.footPos.set(this.walkPos.x, this.walkPos.y - 1.7, this.walkPos.z);
      this.city.resolveCollision(this.footPos, 0.55, 1.75);
      this.walkPos.x = this.footPos.x;
      this.walkPos.z = this.footPos.z;
    }

    // Jump & Gravity
    const wantsJump = this.keys['Space'] || this.touchJumpQueued;
    this.touchJumpQueued = false;
    if (canMove && wantsJump && this.isGrounded) {
      this.verticalVel = 8.2;
      this.isGrounded = false;
    }

    const targetGround = this.getGroundHeight(this.walkPos.x, this.walkPos.z);
    if (!this.isGrounded || this.walkPos.y > targetGround + 0.01) {
      this.verticalVel -= 22.0 * delta;
      this.walkPos.y += this.verticalVel * delta;
      if (this.walkPos.y <= targetGround) {
        this.walkPos.y = targetGround;
        this.verticalVel = 0;
        this.isGrounded = true;
      }
    } else {
      // Smoothly step up/down sidewalk curbs
      this.walkPos.y = THREE.MathUtils.damp(this.walkPos.y, targetGround, 18, delta);
      this.isGrounded = true;
    }

    // Natural Head-Bobbing while walking on ground
    let bobOffsetY = 0;
    if (hasMove && this.isGrounded) {
      this.bobTimer += delta * (isSprinting ? 13.5 : 8.5) * Math.max(0.55, inputMag);
      bobOffsetY = Math.sin(this.bobTimer) * (isSprinting ? 0.075 : 0.045) * inputMag;
    } else {
      this.bobTimer = 0;
    }

    if (this.combat.isThirdPerson()) {
      // Over-the-shoulder TPS camera offset with building collision pull-in
      this.camera.getWorldDirection(this.forwardVec);
      this.rightVec.crossVectors(this.forwardVec, this.camera.up).normalize();
      const tpsDist = this.combat.getIsAds() ? 2.15 : 3.75;
      const shoulderR = this.combat.getIsAds() ? 0.58 : 0.45;
      this.camera.position
        .set(this.walkPos.x, this.walkPos.y + 0.18 + bobOffsetY * 0.4, this.walkPos.z)
        .addScaledVector(this.forwardVec, -tpsDist)
        .addScaledVector(this.rightVec, shoulderR);
      this.camera.position.y = Math.max(
        this.city.getSurfaceHeight(this.camera.position.x, this.camera.position.z, this.camera.position.y, 0.9) + 0.55,
        this.camera.position.y
      );
      this.city.resolveCollision(this.camera.position, 0.42, 0.6);
    } else {
      this.camera.position.set(this.walkPos.x, this.walkPos.y + bobOffsetY, this.walkPos.z);
    }
  }

  private updateFreeCam(delta: number) {
    const kbForward =
      (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
      (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
    const kbStrafe =
      (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) -
      (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);
    const kbVert =
      (this.keys['KeyE'] || this.keys['Space'] ? 1 : 0) -
      (this.keys['KeyQ'] || this.keys['KeyC'] ? 1 : 0);

    const forwardInput = THREE.MathUtils.clamp(kbForward + this.touchMoveY, -1, 1);
    const strafeInput = THREE.MathUtils.clamp(kbStrafe + this.touchMoveX, -1, 1);
    const vertInput = THREE.MathUtils.clamp(kbVert + this.touchVert, -1, 1);

    const isBoost = this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.touchSprint;
    const speed = isBoost ? 28.0 : 12.5;

    if (
      Math.abs(forwardInput) > 0.02 ||
      Math.abs(strafeInput) > 0.02 ||
      Math.abs(vertInput) > 0.02
    ) {
      this.camera.getWorldDirection(this.forwardVec);
      this.forwardVec.normalize();
      this.rightVec.crossVectors(this.forwardVec, this.camera.up).normalize();

      this.walkDir
        .set(0, 0, 0)
        .addScaledVector(this.forwardVec, forwardInput)
        .addScaledVector(this.rightVec, strafeInput);
      this.walkDir.y += vertInput;
      if (this.walkDir.lengthSq() > 0.0001) {
        this.walkDir.normalize();
      }

      this.camera.position.addScaledVector(this.walkDir, speed * delta);
      this.camera.position.y = THREE.MathUtils.clamp(this.camera.position.y, 0.5, 160);
    }
  }

  private emitTelemetry() {
    const activePos = this.combat.isInVehicle() || this.isPhotoMode ? this.camera.position : this.walkPos;
    const { cx, cz } = this.city.getChunkCoords(activePos.x, activePos.z);
    this.lookEuler.setFromQuaternion(this.camera.quaternion, 'YXZ');
    this.combat.getAllLoadedBuildingRects(this.radarBuildingsBuf);
    this.combat.getRadarBlips(this.radarBlipsBuf);

    this.onTelemetry({
      fps: this.currentFps,
      x: activePos.x,
      y: activePos.y,
      z: activePos.z,
      yaw: this.lookEuler.y,
      cx,
      cz,
      activeChunks: this.city.getActiveChunkCount(),
      qualityTier: this.qualityTier,
      isLocked: this.pointerControls.isLocked,
      isTouchExploring: this.isTouchExploring,
      isPhotoMode: this.isPhotoMode,
      isFreeCam: this.isFreeCam,
      isMuted: this.audio.isMuted(),
      gameStarted: this.gameStarted,
      isPaused: this.isPaused,
      spawnProtectionLeft: this.spawnProtectionTimer,
      timeOfDay: this.atmosphere.getTimeOfDay(),
      timeLabel: this.atmosphere.getClockLabel(),
      timeSpeed: this.atmosphere.getTimeSpeed(),
      isNight: this.atmosphere.getNightAmount() > 0.5,
      fov: Math.round(this.camera.fov),
      radioStation: this.audio.getRadioStation(),
      combat: this.combat.getSnapshot(),
      radarBuildings: this.radarBuildingsBuf.slice(),
      radarBlips: this.radarBlipsBuf.slice(),
    });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;

      const rawDelta = Math.min(this.clock.getDelta(), 0.08);
      const timeScale = this.isPhotoMode ? 1.0 : this.combat.getTimeScale();
      const delta = rawDelta * timeScale;
      const elapsed = this.clock.elapsedTime;

      // FPS calculation (always uses real wall-clock delta)
      this.fpsFrames++;
      this.fpsAccum += rawDelta;
      if (this.fpsAccum >= 0.5) {
        this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
        this.fpsFrames = 0;
        this.fpsAccum = 0;
      }

      // Update player walking vs driving vs free-cam
      const kbForward =
        (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
        (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
      const kbStrafe =
        (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) -
        (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);
      const combForward = THREE.MathUtils.clamp(kbForward + this.touchMoveY, -1, 1);
      const combStrafe = THREE.MathUtils.clamp(kbStrafe + this.touchMoveX, -1, 1);
      const combBoost =
        !!(this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.touchSprint) ||
        Math.hypot(this.touchMoveX, this.touchMoveY) > 0.85;
      const inVehicle = this.combat.isInVehicle();
      const combBrake = !inVehicle && !!(this.keys['Space'] || this.touchJumpQueued);
      const kbVertFlight =
        (this.keys['Space'] ? 1 : 0) -
        (this.keys['KeyC'] || this.keys['ControlLeft'] || this.keys['ControlRight'] ? 1 : 0);
      const combVert = inVehicle ? THREE.MathUtils.clamp(kbVertFlight + this.touchVert, -1, 1) : 0;

      const combatLocked = !this.gameStarted || this.isPaused || this.isPhotoMode;
      if (!combatLocked && this.spawnProtectionTimer > 0) {
        this.spawnProtectionTimer = Math.max(0, this.spawnProtectionTimer - delta);
      }

      if (this.isPhotoMode && this.isFreeCam) {
        this.updateFreeCam(delta);
      } else if (!this.isPhotoMode && !inVehicle) {
        this.updateWalking(delta);
      }

      this.combat.update(
        delta,
        elapsed,
        this.walkPos,
        combForward,
        combStrafe,
        combBoost,
        combBrake,
        this.mouseFiringPrimary || this.touchFiringPrimary,
        this.isPhotoMode,
        this.vehicleAimYaw,
        this.vehicleAimPitch,
        combVert,
        combatLocked,
        this.spawnProtectionTimer
      );
      if (this.pointerControls.isLocked && this.combat.getSnapshot().isDead) {
        this.mouseFiringPrimary = false;
        this.combat.setAds(false);
        this.pointerControls.unlock();
      }

      // Smooth ADS FOV zoom & look sensitivity damping
      if (!this.isPhotoMode) {
        this.pointerControls.pointerSpeed = this.combat.getLookSensitivityMult();
        const targetFov = this.combat.getAdsFov(this.baseFov);
        if (Math.abs(this.camera.fov - targetFov) > 0.05) {
          this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, delta);
          this.camera.updateProjectionMatrix();
        }
      } else {
        this.pointerControls.pointerSpeed = 1.0;
      }

      const activePos = this.camera.position;

      // Stream infinite city chunks and snap local glow lights around player
      this.city.update(activePos.x, activePos.z);
      const chunkCount = this.city.getActiveChunkCount();

      // Advance real-time day/night cycle & smoothly sync emissive windows/neon
      const sunMoved = this.atmosphere.update(delta, elapsed, activePos);
      const nightAmt = this.atmosphere.getNightAmount();
      this.city.updateLocalLights(activePos, nightAmt);
      if (Math.abs(nightAmt - this.lastDaylightFactor) > 0.008) {
        this.lastDaylightFactor = nightAmt;
        this.materials.setDaylightFactor(nightAmt);
        if (this.bloomPass) {
          this.bloomPass.strength = this.atmosphere.getBloomStrength();
        }
        if (this.sharpenPass) {
          this.sharpenPass.uniforms.uDaylightGrade.value = this.atmosphere.getDaylightGrade();
        }
      }

      // Throttled shadow map refresh (~75-85% GPU savings vs updating every frame)
      if (this.renderer.shadowMap.enabled) {
        const snapX = Math.round(activePos.x / 6) * 6;
        const snapZ = Math.round(activePos.z / 6) * 6;
        if (
          sunMoved ||
          snapX !== this.lastShadowSnapX ||
          snapZ !== this.lastShadowSnapZ ||
          chunkCount !== this.lastActiveChunkCount
        ) {
          this.lastShadowSnapX = snapX;
          this.lastShadowSnapZ = snapZ;
          this.lastActiveChunkCount = chunkCount;
          this.renderer.shadowMap.needsUpdate = true;
        }
      }

      this.hovercars.update(delta, elapsed, activePos);

      // Render frame (direct render on Performa 60 FPS bypasses EffectComposer completely)
      if (this.composer && this.useComposer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      // Periodic HUD telemetry push (~8Hz)
      this.telemetryAccum += delta;
      if (this.telemetryAccum >= 0.12) {
        this.telemetryAccum = 0;
        this.emitTelemetry();
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mousemove', this.handleVehicleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);
    canvas.removeEventListener('contextmenu', this.handleContextMenu);
    canvas.removeEventListener('wheel', this.handleWheel);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);

    this.pointerControls.dispose();
    this.combat.dispose();
    this.hovercars.dispose();
    this.city.dispose();
    this.atmosphere.dispose();
    this.materials.dispose();
    this.audio.dispose();

    if (this.composer) {
      this.composer.dispose();
    }
    this.composerRT?.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
