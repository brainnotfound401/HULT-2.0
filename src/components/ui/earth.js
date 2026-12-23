import * as THREE from "three";
import dayUrl from "../../assets/earth/day.jpg";
import nightUrl from "../../assets/earth/night.jpg";
import cloudsUrl from "../../assets/earth/clouds.jpg";
import surfaceUrl from "../../assets/earth/surface.jpg";

/**
 * A realistic Earth, rising from the bottom of the hero.
 * NASA Blue Marble imagery (public domain, as packed with the three-globe example files):
 * daytime surface, city lights at night, terrain height and an ocean mask, and clouds.
 *
 * Lighting: the sun comes from the left, so the left of the globe is in daylight with a sun glint
 * on the sea, the right is night with city lights, and a warm band of sunset runs along the terminator.
 * Clouds drift a little faster than the ground and throw soft shadows. A thin atmosphere glows at the rim.
 * One turn takes about a minute.
 */

const SPIN = (Math.PI * 2) / 60; // radians per second
const TILT = 0.41; // the Earth's 23.4° axial tilt

const surfaceVertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vObjN;
varying vec3 vWorldPos;
void main() {
  vUv = uv;
  vObjN = normal;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const surfaceFragment = /* glsl */ `
precision highp float;
uniform sampler2D uDay, uNight, uClouds, uSurface;
uniform vec3 uSun;
uniform mat3 uRot;
uniform float uCloudShift, uTime;
varying vec2 vUv;
varying vec3 vObjN;
varying vec3 vWorldPos;

vec3 toLinear(vec3 c) { return pow(c, vec3(2.2)); }

void main() {
  vec3 objN = normalize(vObjN);
  // a local frame on the sphere for the terrain bumps
  vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), objN) + vec3(1e-5));
  vec3 north = cross(objN, east);
  vec2 texel = vec2(1.0 / 1024.0, 1.0 / 512.0);
  float h = texture2D(uSurface, vUv).g;
  float hx = texture2D(uSurface, vUv + vec2(texel.x, 0.0)).g - h;
  float hy = texture2D(uSurface, vUv + vec2(0.0, texel.y)).g - h;
  vec3 bumped = normalize(objN - (east * hx + north * hy) * 6.0);

  vec3 n = normalize(uRot * bumped);
  vec3 nSmooth = normalize(uRot * objN);
  vec3 view = normalize(cameraPosition - vWorldPos);
  vec3 sun = normalize(uSun);

  float water = smoothstep(0.35, 0.65, texture2D(uSurface, vUv).r);
  vec3 day = toLinear(texture2D(uDay, vUv).rgb);
  day = mix(day, day * vec3(0.78, 0.92, 1.12), water); // a touch deeper blue in the sea
  float lights = toLinear(texture2D(uNight, vUv).rrr).r; // city lights only

  // clouds drift east, and throw a soft shadow away from the sun
  vec2 cuv = vUv + vec2(uCloudShift, 0.0);
  float cloud = texture2D(uClouds, cuv).r;
  cloud = smoothstep(0.08, 0.85, cloud);
  float shadow = texture2D(uClouds, cuv + vec2(0.004, -0.002)).r;

  float ndl = dot(n, sun);
  float ndlSmooth = dot(nSmooth, sun);
  float lit = smoothstep(-0.08, 0.35, ndlSmooth);          // day to night
  float diffuse = max(ndl, 0.0) * 0.95 + 0.05 * lit;

  vec3 ground = day * diffuse * 1.6;
  ground *= 1.0 - 0.45 * smoothstep(0.1, 0.9, shadow) * lit;  // cloud shadows

  // sun glint on the sea
  vec3 hv = normalize(sun + view);
  float spec = pow(max(dot(nSmooth, hv), 0.0), 90.0) * water * (1.0 - cloud);
  float wideSpec = pow(max(dot(nSmooth, hv), 0.0), 12.0) * water * (1.0 - cloud) * 0.12;
  ground += vec3(1.0, 0.9, 0.75) * (spec * 1.6 + wideSpec) * step(0.0, ndlSmooth);

  // clouds, lit by the sun
  vec3 cloudCol = vec3(1.0) * (max(ndlSmooth, 0.0) * 1.15 + 0.03);
  vec3 col = mix(ground, cloudCol, cloud * 0.9);

  // a warm sunset band along the terminator
  float band = exp(-pow(ndlSmooth / 0.12, 2.0));
  col += vec3(1.0, 0.38, 0.12) * band * 0.18 * (0.4 + cloud);

  // city lights on the night side, dimmed under clouds
  float night = 1.0 - smoothstep(-0.2, 0.12, ndlSmooth);
  col += lights * vec3(1.0, 0.68, 0.36) * 1.6 * night * (1.0 - cloud * 0.85);
  col += day * vec3(0.25, 0.35, 0.6) * 0.012 * night; // faint moonlight on the dark side

  // the atmosphere seen through, strongest towards the edge
  float fres = pow(1.0 - max(dot(nSmooth, view), 0.0), 3.0);
  vec3 sky = mix(vec3(0.18, 0.42, 1.0), vec3(0.55, 0.3, 1.0), 0.25);
  col += sky * fres * (0.03 + 0.95 * smoothstep(-0.25, 0.5, ndlSmooth));
  col = mix(col, sky * 0.12 * lit, fres * 0.25);

  // filmic curve, then to sRGB
  col = 1.0 - exp(-col * 1.5);
  gl_FragColor = vec4(pow(max(col, 0.0), vec3(1.0 / 2.2)), 1.0);
}`;

const glowVertex = /* glsl */ `
varying vec3 vN;
varying vec3 vWorldPos;
void main() {
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const glowFragment = /* glsl */ `
precision highp float;
uniform vec3 uSun;
varying vec3 vN;
varying vec3 vWorldPos;
void main() {
  vec3 view = normalize(cameraPosition - vWorldPos);
  float rim = dot(normalize(vN), view);           // seen from inside: negative at the edge
  float a = pow(clamp(1.0 + rim * 1.15, 0.0, 1.0), 5.0);
  float day = smoothstep(-0.45, 0.6, dot(normalize(vN), normalize(uSun)));
  vec3 col = mix(vec3(0.35, 0.22, 0.85), vec3(0.3, 0.6, 1.0), day); // violet on the night side, blue in the day
  gl_FragColor = vec4(col * a * (0.35 + 1.1 * day), a);
}`;

function loadTexture(loader, url, srgb = false) {
  const t = loader.load(url);
  t.anisotropy = 4;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}

export function createEarth(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: false });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  camera.position.set(0, 0, 4.2);
  camera.lookAt(0, 0, 0);

  const loader = new THREE.TextureLoader();
  // read the maps as plain data: the shader does its own colour handling
  const maps = {
    uDay: loadTexture(loader, dayUrl),
    uNight: loadTexture(loader, nightUrl),
    uClouds: loadTexture(loader, cloudsUrl),
    uSurface: loadTexture(loader, surfaceUrl),
  };
  const sun = new THREE.Vector3(-1.0, 0.05, 0.3).normalize();

  const tilt = new THREE.Group();
  tilt.rotation.z = TILT;
  tilt.rotation.x = 0.28; // lean the north pole towards us, so more of the globe faces the camera
  scene.add(tilt);

  const geometry = new THREE.SphereGeometry(1, 128, 96);
  const surfaceMaterial = new THREE.ShaderMaterial({
    vertexShader: surfaceVertex,
    fragmentShader: surfaceFragment,
    uniforms: {
      ...Object.fromEntries(Object.entries(maps).map(([k, v]) => [k, { value: v }])),
      uSun: { value: sun },
      uRot: { value: new THREE.Matrix3() },
      uCloudShift: { value: 0 },
      uTime: { value: 0 },
    },
  });
  const globe = new THREE.Mesh(geometry, surfaceMaterial);
  globe.rotation.y = -1.75; // start with India and Asia facing us
  tilt.add(globe);

  const glowMaterial = new THREE.ShaderMaterial({
    vertexShader: glowVertex,
    fragmentShader: glowFragment,
    uniforms: { uSun: { value: sun } },
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1.09, 96, 64), glowMaterial);
  scene.add(glow);

  let last = null;

  function resize() {
    const box = canvas.getBoundingClientRect();
    const W = Math.max(1, Math.round(box.width)),
      H = Math.max(1, Math.round(box.height));
    renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    renderer.setSize(W, H, false);
    // The globe's radius on screen, and where its centre sits: below the bottom edge, so only its top shows.
    const R = Math.min(W * (W < 700 ? 0.62 : 0.37), H * 0.9);
    const k = 1 / Math.sqrt(4.2 * 4.2 - 1);
    camera.fov = (2 * Math.atan((H / 2) * k / R) * 180) / Math.PI;
    camera.aspect = W / H;
    const cx = W / 2,
      cy = H + R * (W < 700 ? 0.42 : 0.52);
    camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
    camera.updateProjectionMatrix();
  }

  const rot = new THREE.Matrix3();
  return {
    resize,
    render() {
      const now = performance.now() / 1000;
      const dt = last === null ? 0 : Math.min(0.1, now - last);
      last = now;
      globe.rotation.y += SPIN * dt;
      surfaceMaterial.uniforms.uCloudShift.value = (surfaceMaterial.uniforms.uCloudShift.value - dt * 0.0016) % 1;
      surfaceMaterial.uniforms.uTime.value = now % 1000;
      globe.updateMatrixWorld();
      rot.setFromMatrix4(globe.matrixWorld);
      surfaceMaterial.uniforms.uRot.value.copy(rot);
      renderer.render(scene, camera);
    },
    dispose() {
      Object.values(maps).forEach((t) => t.dispose());
      geometry.dispose();
      glow.geometry.dispose();
      surfaceMaterial.dispose();
      glowMaterial.dispose();
      renderer.dispose();
    },
  };
}
