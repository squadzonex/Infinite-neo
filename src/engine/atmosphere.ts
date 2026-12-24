import * as THREE from 'three';

export interface TimePreset {
  id: 'morning' | 'noon' | 'sunset' | 'night';
  label: string;
  hour: number;
}

export const TIME_PRESETS: TimePreset[] = [
  { id: 'morning', label: 'Pagi', hour: 7.5 },
  { id: 'noon', label: 'Siang', hour: 12.5 },
  { id: 'sunset', label: 'Senja', hour: 17.75 },
  { id: 'night', label: 'Malam', hour: 22.5 },
];

export const DEFAULT_DAY_DURATION_SEC = 240; // 1x speed: 24h cycle every 4 minutes

const SKY_VERTEX_SHADER = `
  varying vec3 vWorldDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

// Fast atmospheric shader: gradient + sun/moon discs + crisp 3-octave clouds + procedural night stars
const SKY_FRAGMENT_SHADER = `
  varying vec3 vWorldDir;
  uniform vec3 uZenithColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uCloudColor;
  uniform vec3 uCloudLitColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform vec3 uMoonDir;
  uniform float uTime;
  uniform float uNightAmount;

  float hash2(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash2(i);
    float b = hash2(i + vec2(1.0, 0.0));
    float c = hash2(i + vec2(0.0, 1.0));
    float d = hash2(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  // Optimized 3-octave drifting clouds (much faster than 5 octaves)
  float fbm3(vec2 p) {
    float v = 0.0;
    float a = 0.55;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 3; i++) {
      v += a * noise2(p);
      p = rot * p * 2.04;
      a *= 0.48;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float y = clamp(dir.y, 0.0, 1.0);

    float horizonFactor = pow(1.0 - y, 2.55);
    vec3 sky = mix(uZenithColor, uHorizonColor, horizonFactor);

    // Sun halo & disc
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float sunVis = smoothstep(-0.08, 0.06, uSunDir.y) * smoothstep(-0.04, 0.06, dir.y);
    float sunHalo = pow(sunDot, 10.0) * 0.34 + pow(sunDot, 96.0) * 0.72;
    float sunDisc = smoothstep(0.9986, 0.9994, sunDot) * 1.9;
    sky += uSunColor * (sunHalo + sunDisc) * sunVis;

    // Moon halo & disc (opposite sun at night)
    float moonDot = max(dot(dir, normalize(uMoonDir)), 0.0);
    float moonVis = smoothstep(-0.08, 0.08, uMoonDir.y) * smoothstep(-0.04, 0.08, dir.y);
    float moonHalo = pow(moonDot, 22.0) * 0.08;
    float moonDisc = smoothstep(0.9989, 0.9994, moonDot) * 0.85;
    sky += vec3(0.76, 0.86, 1.0) * (moonHalo + moonDisc) * moonVis * (0.35 + 0.65 * uNightAmount);

    // Crisp procedural stars fading in cleanly after dusk
    if (uNightAmount > 0.15 && dir.y > 0.04) {
      vec2 starGrid = floor((dir.xz / (dir.y + 0.25)) * 115.0);
      float sHash = hash2(starGrid);
      if (sHash > 0.991) {
        float twinkle = 0.65 + 0.35 * sin(uTime * 1.9 + sHash * 90.0);
        sky += vec3(0.86, 0.92, 1.0) * twinkle * uNightAmount * smoothstep(0.04, 0.28, dir.y) * 0.72;
      }
    }

    // Light clear-sky clouds (drifting smoothly)
    if (dir.y > 0.02) {
      vec2 cloudUv = dir.xz / (dir.y + 0.22) + vec2(uTime * 0.008, uTime * 0.004);
      float n = fbm3(cloudUv);
      float density = smoothstep(0.50, 0.86, n);
      vec3 cCol = mix(uCloudColor, uCloudLitColor, 0.35 + pow(sunDot, 4.0) * 0.48);
      float horizonFade = smoothstep(0.02, 0.20, dir.y);
      sky = mix(sky, cCol, density * mix(0.42, 0.24, uNightAmount) * horizonFade);
    }

    // Subtle city horizon bounce glow only at night
    sky += vec3(0.015, 0.06, 0.11) * uNightAmount * pow(1.0 - abs(dir.y), 5.5);

    gl_FragColor = vec4(sky, 1.0);
  }
`;

// Reusable color palettes for zero-GC interpolation across 24h cycle
const PAL_DAY_ZENITH = new THREE.Color('#3b73b5');
const PAL_DAY_HORIZON = new THREE.Color('#bed6ea');
const PAL_DAY_CLOUD = new THREE.Color('#97aab9');
const PAL_DAY_CLOUD_LIT = new THREE.Color('#fff5e4');
const PAL_DAY_SUN = new THREE.Color('#fff0d1');
const PAL_DAY_HEMI_SKY = new THREE.Color('#a8c9e6');
const PAL_DAY_HEMI_GND = new THREE.Color('#5a5347');
const PAL_DAY_FOG = new THREE.Color('#b0c2d2');

const PAL_SUNSET_ZENITH = new THREE.Color('#334c7d');
const PAL_SUNSET_HORIZON = new THREE.Color('#e88a55');
const PAL_SUNSET_CLOUD = new THREE.Color('#705568');
const PAL_SUNSET_CLOUD_LIT = new THREE.Color('#ffbe82');
const PAL_SUNSET_SUN = new THREE.Color('#ffab63');
const PAL_SUNSET_HEMI_SKY = new THREE.Color('#8e7a9e');
const PAL_SUNSET_HEMI_GND = new THREE.Color('#4d3c34');
const PAL_SUNSET_FOG = new THREE.Color('#b57c68');

const PAL_NIGHT_ZENITH = new THREE.Color('#030814');
const PAL_NIGHT_HORIZON = new THREE.Color('#0b192e');
const PAL_NIGHT_CLOUD = new THREE.Color('#0a1324');
const PAL_NIGHT_CLOUD_LIT = new THREE.Color('#19334f');
const PAL_NIGHT_MOON = new THREE.Color('#86b0f0');
const PAL_NIGHT_HEMI_SKY = new THREE.Color('#1b3554');
const PAL_NIGHT_HEMI_GND = new THREE.Color('#070d18');
const PAL_NIGHT_FOG = new THREE.Color('#081120');

const _zenith = new THREE.Color();
const _horizon = new THREE.Color();
const _cloud = new THREE.Color();
const _cloudLit = new THREE.Color();
const _keyColor = new THREE.Color();
const _hemiSky = new THREE.Color();
const _hemiGnd = new THREE.Color();
const _fogColor = new THREE.Color();
const _sunDir = new THREE.Vector3();
const _moonDir = new THREE.Vector3();
const _activeKeyDir = new THREE.Vector3();
const _lastShadowKeyDir = new THREE.Vector3();

export class AtmosphereController {
  public skyMesh: THREE.Mesh;
  public skyMaterial: THREE.ShaderMaterial;
  public fog: THREE.FogExp2;
  public hemiLight: THREE.HemisphereLight;
  public keyLight: THREE.DirectionalLight;

  private pmremGenerator: THREE.PMREMGenerator;
  private envScene: THREE.Scene;
  private envSkyMat: THREE.ShaderMaterial;
  private currentEnvTarget: THREE.WebGLRenderTarget | null = null;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;

  private timeOfDay = 9.5; // Starts at crisp morning 09:30
  private timeSpeed = 1.0; // 1x => full 24h cycle every 240s
  private fogMultiplier = 1.0;
  private tierFogBoost = 1.0;
  private nightAmount = 0.0;
  private daylightGrade = 1.0;
  private bloomStrength = 0.16;
  private lastEnvHour = -999;
  private isSoftwareGl: boolean;

  constructor(
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    isSoftwareGl: boolean,
    initialShadowSize = 1024,
    initialFogBoost = 1.0
  ) {
    this.scene = scene;
    this.renderer = renderer;
    this.isSoftwareGl = isSoftwareGl;
    this.tierFogBoost = initialFogBoost;

    this.computeSolarState(this.timeOfDay);

    const skyGeo = new THREE.SphereGeometry(950, 32, 20);
    this.skyMaterial = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenithColor: { value: _zenith.clone() },
        uHorizonColor: { value: _horizon.clone() },
        uCloudColor: { value: _cloud.clone() },
        uCloudLitColor: { value: _cloudLit.clone() },
        uSunColor: { value: _keyColor.clone() },
        uSunDir: { value: _sunDir.clone() },
        uMoonDir: { value: _moonDir.clone() },
        uTime: { value: 0 },
        uNightAmount: { value: this.nightAmount },
      },
    });
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMaterial);
    this.skyMesh.frustumCulled = false;
    this.skyMesh.renderOrder = -10;
    scene.add(this.skyMesh);

    this.fog = new THREE.FogExp2(_fogColor.getHex(), 0.0038 * this.tierFogBoost);
    scene.fog = this.fog;

    this.hemiLight = new THREE.HemisphereLight(_hemiSky.getHex(), _hemiGnd.getHex(), 1.0);
    scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(_keyColor.getHex(), 2.5);
    this.keyLight.position.copy(_activeKeyDir).multiplyScalar(140);
    const enableShadows = !isSoftwareGl && initialShadowSize > 0;
    this.keyLight.castShadow = enableShadows;
    const mapDim = initialShadowSize > 0 ? initialShadowSize : 1024;
    this.keyLight.shadow.mapSize.set(mapDim, mapDim);
    this.keyLight.shadow.camera.near = 10;
    this.keyLight.shadow.camera.far = 340;
    const d = 96;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.04;
    scene.add(this.keyLight);
    scene.add(this.keyLight.target);
    _lastShadowKeyDir.copy(_activeKeyDir);

    this.pmremGenerator = new THREE.PMREMGenerator(renderer);
    this.pmremGenerator.compileEquirectangularShader();

    this.envScene = new THREE.Scene();
    this.envSkyMat = this.skyMaterial.clone();
    const envDome = new THREE.Mesh(new THREE.SphereGeometry(48, 20, 12), this.envSkyMat);
    this.envScene.add(envDome);

    const groundBounce = new THREE.Mesh(
      new THREE.PlaneGeometry(96, 96),
      new THREE.MeshBasicMaterial({ color: 0x3f3c36 })
    );
    groundBounce.rotation.x = -Math.PI / 2;
    groundBounce.position.y = -2;
    this.envScene.add(groundBounce);

    this.bakeEnvironmentMap();
  }

  public getTimeOfDay(): number {
    return this.timeOfDay;
  }

  public setTimeOfDay(hours: number) {
    this.timeOfDay = ((hours % 24) + 24) % 24;
    this.computeSolarState(this.timeOfDay);
    this.bakeEnvironmentMap();
  }

  public getTimeSpeed(): number {
    return this.timeSpeed;
  }

  public setTimeSpeed(speed: number) {
    this.timeSpeed = THREE.MathUtils.clamp(speed, 0, 32);
  }

  public getNightAmount(): number {
    return this.nightAmount;
  }

  public getDaylightGrade(): number {
    return this.daylightGrade;
  }

  public getBloomStrength(): number {
    return this.bloomStrength;
  }

  public getClockLabel(): string {
    const totalMin = Math.floor(this.timeOfDay * 60) % (24 * 60);
    const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
    const mm = String(totalMin % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  public setFogMultiplier(mult: number) {
    this.fogMultiplier = mult;
  }

  public setTierFogBoost(boost: number) {
    this.tierFogBoost = boost;
  }

  public setShadowConfig(shadowMapSize: number) {
    const enabled = !this.isSoftwareGl && shadowMapSize > 0;
    this.renderer.shadowMap.enabled = enabled;
    this.keyLight.castShadow = enabled;

    if (enabled && this.keyLight.shadow.mapSize.x !== shadowMapSize) {
      if (this.keyLight.shadow.map) {
        this.keyLight.shadow.map.dispose();
        this.keyLight.shadow.map = null;
      }
      this.keyLight.shadow.mapSize.set(shadowMapSize, shadowMapSize);
      this.renderer.shadowMap.needsUpdate = true;
    } else if (!enabled && this.keyLight.shadow.map) {
      this.keyLight.shadow.map.dispose();
      this.keyLight.shadow.map = null;
    }
  }

  private computeSolarState(hour: number) {
    // 06:00 sunrise (0 rad), 12:00 zenith (PI/2), 18:00 sunset (PI), 00:00 nadir (-PI/2)
    const angle = ((hour - 6.0) / 24.0) * Math.PI * 2.0;
    const sunElev = Math.sin(angle);
    const sunHoriz = Math.cos(angle);

    _sunDir.set(sunHoriz, sunElev, -0.46).normalize();
    _moonDir.copy(_sunDir).negate();

    // Smooth day / sunset / night blend weights
    const dayW = THREE.MathUtils.smoothstep(sunElev, 0.08, 0.42);
    const nightW = 1.0 - THREE.MathUtils.smoothstep(sunElev, -0.22, 0.14);
    const twilightW = Math.max(0.0, 1.0 - dayW - nightW);

    this.nightAmount = nightW;
    this.daylightGrade = THREE.MathUtils.lerp(1.0, 0.0, nightW);
    this.bloomStrength = THREE.MathUtils.lerp(0.10, 0.22, nightW);

    const mixPalette = (out: THREE.Color, day: THREE.Color, set: THREE.Color, nit: THREE.Color) => {
      out.setRGB(
        day.r * dayW + set.r * twilightW + nit.r * nightW,
        day.g * dayW + set.g * twilightW + nit.g * nightW,
        day.b * dayW + set.b * twilightW + nit.b * nightW
      );
    };

    mixPalette(_zenith, PAL_DAY_ZENITH, PAL_SUNSET_ZENITH, PAL_NIGHT_ZENITH);
    mixPalette(_horizon, PAL_DAY_HORIZON, PAL_SUNSET_HORIZON, PAL_NIGHT_HORIZON);
    mixPalette(_cloud, PAL_DAY_CLOUD, PAL_SUNSET_CLOUD, PAL_NIGHT_CLOUD);
    mixPalette(_cloudLit, PAL_DAY_CLOUD_LIT, PAL_SUNSET_CLOUD_LIT, PAL_NIGHT_CLOUD_LIT);
    mixPalette(_keyColor, PAL_DAY_SUN, PAL_SUNSET_SUN, PAL_NIGHT_MOON);
    mixPalette(_hemiSky, PAL_DAY_HEMI_SKY, PAL_SUNSET_HEMI_SKY, PAL_NIGHT_HEMI_SKY);
    mixPalette(_hemiGnd, PAL_DAY_HEMI_GND, PAL_SUNSET_HEMI_GND, PAL_NIGHT_HEMI_GND);
    mixPalette(_fogColor, PAL_DAY_FOG, PAL_SUNSET_FOG, PAL_NIGHT_FOG);

    // Shadow casting key light smoothly tracks Sun by day and Moon by night (never dips below horizon)
    if (sunElev >= -0.02) {
      _activeKeyDir.copy(_sunDir);
      _activeKeyDir.y = Math.max(0.16, _activeKeyDir.y);
      _activeKeyDir.normalize();
    } else {
      _activeKeyDir.copy(_moonDir);
      _activeKeyDir.y = Math.max(0.24, _activeKeyDir.y);
      _activeKeyDir.normalize();
    }
  }

  private bakeEnvironmentMap() {
    this.envSkyMat.uniforms.uZenithColor.value.copy(_zenith);
    this.envSkyMat.uniforms.uHorizonColor.value.copy(_horizon);
    this.envSkyMat.uniforms.uCloudColor.value.copy(_cloud);
    this.envSkyMat.uniforms.uCloudLitColor.value.copy(_cloudLit);
    this.envSkyMat.uniforms.uSunColor.value.copy(_keyColor);
    this.envSkyMat.uniforms.uSunDir.value.copy(_sunDir);
    this.envSkyMat.uniforms.uMoonDir.value.copy(_moonDir);
    this.envSkyMat.uniforms.uNightAmount.value = this.nightAmount;

    const newTarget = this.pmremGenerator.fromScene(this.envScene, 0.04);
    if (this.currentEnvTarget) {
      this.currentEnvTarget.dispose();
    }
    this.currentEnvTarget = newTarget;
    this.scene.environment = newTarget.texture;
    this.lastEnvHour = this.timeOfDay;
  }

  /**
   * Advances time-of-day cycle and returns true if shadow key light moved noticeably.
   */
  public update(delta: number, elapsed: number, cameraPos: THREE.Vector3): boolean {
    if (this.timeSpeed > 0) {
      const hoursPerSec = (24 / DEFAULT_DAY_DURATION_SEC) * this.timeSpeed;
      this.timeOfDay = (this.timeOfDay + delta * hoursPerSec) % 24;
    }

    this.computeSolarState(this.timeOfDay);

    this.skyMesh.position.copy(cameraPos);
    this.skyMaterial.uniforms.uTime.value = elapsed;
    this.skyMaterial.uniforms.uZenithColor.value.copy(_zenith);
    this.skyMaterial.uniforms.uHorizonColor.value.copy(_horizon);
    this.skyMaterial.uniforms.uCloudColor.value.copy(_cloud);
    this.skyMaterial.uniforms.uCloudLitColor.value.copy(_cloudLit);
    this.skyMaterial.uniforms.uSunColor.value.copy(_keyColor);
    this.skyMaterial.uniforms.uSunDir.value.copy(_sunDir);
    this.skyMaterial.uniforms.uMoonDir.value.copy(_moonDir);
    this.skyMaterial.uniforms.uNightAmount.value = this.nightAmount;

    this.hemiLight.color.copy(_hemiSky);
    this.hemiLight.groundColor.copy(_hemiGnd);
    this.hemiLight.intensity = THREE.MathUtils.lerp(1.04, 0.52, this.nightAmount);

    this.keyLight.color.copy(_keyColor);
    this.keyLight.intensity = THREE.MathUtils.lerp(2.75, 0.58, this.nightAmount);

    const snapX = Math.round(cameraPos.x / 6) * 6;
    const snapZ = Math.round(cameraPos.z / 6) * 6;
    this.keyLight.target.position.set(snapX, 0, snapZ);
    this.keyLight.position.copy(_activeKeyDir).multiplyScalar(140).add(this.keyLight.target.position);

    this.fog.color.copy(_fogColor);
    const baseDensity = THREE.MathUtils.lerp(0.0036, 0.0054, this.nightAmount);
    this.fog.density = baseDensity * this.fogMultiplier * this.tierFogBoost;

    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(1.04, 0.88, this.nightAmount);

    // Refresh PMREM reflection map gently (only when time advances >= ~0.85h)
    let hourDiff = Math.abs(this.timeOfDay - this.lastEnvHour);
    if (hourDiff > 12) hourDiff = 24 - hourDiff;
    if (hourDiff >= 0.85) {
      this.bakeEnvironmentMap();
    }

    const dirMoved = _lastShadowKeyDir.dot(_activeKeyDir) < 0.9994;
    if (dirMoved) {
      _lastShadowKeyDir.copy(_activeKeyDir);
    }
    return dirMoved;
  }

  public dispose() {
    this.skyMesh.geometry.dispose();
    this.skyMaterial.dispose();
    this.envSkyMat.dispose();
    if (this.currentEnvTarget) {
      this.currentEnvTarget.dispose();
    }
    this.pmremGenerator.dispose();
  }
}
