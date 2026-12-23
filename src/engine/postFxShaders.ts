import * as THREE from 'three';

/**
 * Custom Screen-Space Depth-Based Contact AO shader (GTAO-style)
 * Darkens crevices where buildings, curbs, shipping containers, barriers, and vehicles meet the ground.
 * Reads directly from EffectComposer's primary DepthTexture — zero extra geometry draw pass!
 */
export const ContactSSAOShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    tDepth: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uCameraNear: { value: 0.15 },
    uCameraFar: { value: 1100.0 },
    uIntensity: { value: 0.58 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    #include <packing>
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform vec2 uResolution;
    uniform float uCameraNear;
    uniform float uCameraFar;
    uniform float uIntensity;
    varying vec2 vUv;

    float getLinearDepth(vec2 coord) {
      float fragCoordZ = texture2D(tDepth, coord).x;
      float viewZ = perspectiveDepthToViewZ(fragCoordZ, uCameraNear, uCameraFar);
      return -viewZ;
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      float centerDepth = getLinearDepth(vUv);

      // Leave sky dome & very distant fog horizon completely untouched
      if (centerDepth > 220.0) {
        gl_FragColor = base;
        return;
      }

      vec2 texel = 1.0 / max(uResolution, vec2(1.0));
      float radiusPx = clamp(240.0 / (centerDepth + 8.0), 2.0, 14.0);
      vec2 stepUv = texel * radiusPx;

      // 8-tap rotated Poisson/compass ring for clean contact darkening
      float occ = 0.0;
      vec2 dirs[8];
      dirs[0] = vec2( 1.0,  0.0);
      dirs[1] = vec2(-1.0,  0.0);
      dirs[2] = vec2( 0.0,  1.0);
      dirs[3] = vec2( 0.0, -1.0);
      dirs[4] = vec2( 0.707,  0.707);
      dirs[5] = vec2(-0.707,  0.707);
      dirs[6] = vec2( 0.707, -0.707);
      dirs[7] = vec2(-0.707, -0.707);

      float maxRange = clamp(centerDepth * 0.14, 0.8, 6.5);

      for (int i = 0; i < 8; i++) {
        float sd = getLinearDepth(clamp(vUv + dirs[i] * stepUv, 0.001, 0.999));
        float diff = centerDepth - sd;
        if (diff > 0.08 && diff < maxRange) {
          float falloff = 1.0 - (diff / maxRange);
          occ += falloff;
        }
      }

      float distFade = 1.0 - smoothstep(45.0, 200.0, centerDepth);
      float ao = 1.0 - clamp((occ / 8.0) * uIntensity * 1.45 * distFade, 0.0, 0.42);
      gl_FragColor = vec4(base.rgb * ao, base.a);
    }
  `,
};

/**
 * Custom Unsharp-Mask Sharpening + Natural PUBG-Style Color Grading Pass
 * Slightly cools shadows, warms sunlight highlights, adds crisp tactile detail to PBR asphalt & concrete.
 */
export const SharpenColorGradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uSharpen: { value: 0.32 },
    uDaylightGrade: { value: 1.0 }, // 1.0 = PUBG gritty daylight, 0.0 = neon night
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uSharpen;
    uniform float uDaylightGrade;
    varying vec2 vUv;

    void main() {
      vec2 texel = 1.0 / max(uResolution, vec2(1.0));
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb;
      vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb;
      vec3 e = texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb;
      vec3 w = texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb;

      // Crisp 5-tap unsharp mask (clamped to prevent dark/white ringing halos)
      vec3 blur = (n + s + e + w) * 0.25;
      vec3 sharp = c + (c - blur) * uSharpen;
      sharp = clamp(sharp, 0.0, 6.0);

      // Subtle gritty split-tone color grading (cool slate shadows, warm sunlit highlights)
      float luma = dot(sharp, vec3(0.2126, 0.7152, 0.0722));
      vec3 shadowTint = vec3(0.95, 0.99, 1.06);
      vec3 highTint = vec3(1.05, 1.01, 0.94);
      vec3 graded = sharp * mix(shadowTint, highTint, smoothstep(0.18, 0.78, luma));

      // Slightly restrain oversaturation in Daylight mode for grounded tactical realism
      vec3 desat = mix(vec3(luma), graded, mix(1.06, 0.88, uDaylightGrade));
      vec3 finalRgb = mix(sharp, desat, uDaylightGrade * 0.75);

      gl_FragColor = vec4(max(finalRgb, 0.0), 1.0);
    }
  `,
};
