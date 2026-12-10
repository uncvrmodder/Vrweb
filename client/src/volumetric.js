// "Volumetric" light: cones of light you can see in the air, with dust drifting
// through them. Real volumetric lighting (ray-marching fog) is far too slow
// for a standalone headset, so this fakes it the cheap way: an additive cone
// that is brightest where you look through the most of it (its middle) and
// fades out at its edges, along its length and towards the floor, with a
// slow shimmer, plus a few hundred soft dust specks floating inside.
import * as THREE from 'three';

/** Shared clock for every beam and speck (seconds); the game sets it each frame. */
export const volTime = { value: 0 };
const UP = new THREE.Vector3(0, 1, 0);

const beamVert = /* glsl */`
varying vec3 vN;
varying vec3 vView;
varying vec3 vWorld;
varying float vAlong;
void main() {
  vAlong = uv.y; // 1 at the lamp, 0 at the far end
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vec4 view = viewMatrix * world;
  vView = view.xyz;
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * view;
}`;

const beamFrag = /* glsl */`
uniform vec3 color;
uniform float opacity;
uniform float time;
uniform float flicker;
varying vec3 vN;
varying vec3 vView;
varying vec3 vWorld;
varying float vAlong;
float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
void main() {
  // looking straight through the middle of the cone = thickest air = brightest
  float facing = abs(dot(normalize(vN), normalize(-vView)));
  float body = pow(facing, 2.2);
  float along = 0.2 + 0.8 * pow(vAlong, 1.4);
  float ends = smoothstep(0.0, 0.18, vAlong) * smoothstep(1.0, 0.97, vAlong);
  // slowly drifting haze
  float haze = 0.75 + 0.25 * noise(vWorld * 1.6 + vec3(0.0, time * 0.25, time * 0.1));
  float flick = 1.0 - flicker * (0.5 + 0.5 * sin(time * 47.0) * sin(time * 13.0));
  gl_FragColor = vec4(color, clamp(opacity * body * along * ends * haze * flick, 0.0, 1.0));
  #include <colorspace_fragment>
}`;

/**
 * A cone of visible light from `from` (the lamp) to `to`, radius rLamp at the
 * lamp and rFar at the far end. `squash` stretches it sideways (x), e.g. for
 * a projector's wide beam. Its material has a `.color` the light dimmer can turn down.
 */
export function volumetricBeam(from, to, rLamp, rFar, color, opacity = 0.2, { squash = 1, flicker = 0, segments = 24 } = {}) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const len = a.distanceTo(b);
  const mat = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) }, opacity: { value: opacity }, time: volTime, flicker: { value: flicker } },
    vertexShader: beamVert,
    fragmentShader: beamFrag,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  mat.color = mat.uniforms.color.value; // lets the light dimmer find and dim it
  const geo = new THREE.CylinderGeometry(rLamp, rFar, len, segments, 6, true); // top (+y, uv.y = 1) is the lamp
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(a).lerp(b, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, a.clone().sub(b).normalize());
  // stretch sideways in the beam's own frame (for a beam along z, that's world x)
  if (squash !== 1) geo.scale(squash, 1, 1);
  mesh.renderOrder = 2;
  mesh.userData.volumetric = true;
  return mesh;
}

const dustVert = /* glsl */`
attribute float seed;
uniform float time;
uniform float size;
varying float vFade;
void main() {
  vec3 p = position;
  // drift slowly, each speck on its own little loop
  p.x += sin(time * 0.21 + seed * 6.28) * 0.12;
  p.y += sin(time * 0.13 + seed * 12.1) * 0.18;
  p.z += cos(time * 0.17 + seed * 3.7) * 0.12;
  vec4 view = modelViewMatrix * vec4(p, 1.0);
  vFade = 0.4 + 0.6 * (0.5 + 0.5 * sin(time * 0.9 + seed * 40.0)); // twinkle as they turn in the light
  gl_PointSize = size * (300.0 / -view.z);
  gl_Position = projectionMatrix * view;
}`;
const dustFrag = /* glsl */`
uniform vec3 color;
uniform float opacity;
varying float vFade;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d) * opacity * vFade;
  gl_FragColor = vec4(color, a);
  #include <colorspace_fragment>
}`;

/** Dust specks floating inside a cone (same arguments as volumetricBeam). */
export function dustInBeam(from, to, rLamp, rFar, color, count = 50, { size = 0.035, opacity = 0.7 } = {}) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const dir = b.clone().sub(a);
  const side1 = new THREE.Vector3().crossVectors(dir, Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP).normalize();
  const side2 = new THREE.Vector3().crossVectors(dir, side1).normalize();
  const pos = new Float32Array(count * 3), seeds = new Float32Array(count);
  const p = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const t = 0.1 + Math.random() * 0.85;
    const r = (rLamp + (rFar - rLamp) * t) * Math.sqrt(Math.random()) * 0.85;
    const ang = Math.random() * Math.PI * 2;
    p.copy(a).addScaledVector(dir, t).addScaledVector(side1, Math.cos(ang) * r).addScaledVector(side2, Math.sin(ang) * r);
    p.toArray(pos, i * 3);
    seeds[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) }, opacity: { value: opacity }, time: volTime, size: { value: size } },
    vertexShader: dustVert,
    fragmentShader: dustFrag,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  mat.color = mat.uniforms.color.value;
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false; // specks drift a little outside their box
  points.renderOrder = 3;
  return points;
}
