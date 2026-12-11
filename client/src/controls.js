// Desktop (WASD + mouse look + click) and VR (Quest controllers: left stick
// move, right stick snap-turn, trigger to press screens, A/B/X/Y reactions).
// Jump with Space, or in VR push the right stick up or click a stick.
import * as THREE from 'three';
import { XRControllerModelFactory } from 'three/examples/jsm/webxr/XRControllerModelFactory.js';
import { clampToStudio, groundAt, floorUnder } from './studio.js';
import { GorillaMover } from './gorilla.js';

const SPEED = 2.4; // m/s
const JUMP = 3.7; // m/s straight up (about 0.7 m high)
const GRAVITY = 9.8;
const EYE = 1.6;
export const SEAT_EYE = 1.45; // eye height when sitting in a theatre seat

export class Controls {
  constructor({ renderer, camera, scene, dom }) {
    this.renderer = renderer;
    this.camera = camera;
    this.dom = dom;
    this.rig = new THREE.Group(); // moved around the studio; camera is a child
    this.rig.add(camera);
    scene.add(this.rig);
    camera.position.set(0, EYE, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.keys = new Set();
    this.targets = []; // meshes with userData.panel
    this.onReact = null; // (index 0..3)
    this.onToggleMute = null;
    this.raycaster = new THREE.Raycaster();
    this.snapLatch = false;
    this.locked = false;
    this.seated = null; // { x, z } while you're stuck in your seat (the premiere)
    this.onSeatedMove = null; // you tried to walk while seated
    this.onEmptyClick = null; // clicked / pulled the trigger at nothing
    this.onSqueeze = null; // (controller, down) grip button
    this.buttonLatch = new Map();
    // Gorilla Tag movement (VR): push off surfaces with your hands instead of the stick
    this.gorilla = false;
    this.mover = new GorillaMover();
    // jumping
    this.vy = 0; // feet's vertical speed (m/s)
    this.jumpQueued = false;
    this.jumpLatch = false;
    this.onJump = null;
    this.onLand = null; // (speed) you hit the ground
    this.bob = 0; // the camera dips when you land (desktop)
    this.bobV = 0;

    // ---- desktop ----
    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return;
      this.keys.add(e.code);
      if (/^Digit[1-4]$/.test(e.code)) this.onReact?.(Number(e.code.slice(5)) - 1);
      if (e.code === 'KeyM') this.onToggleMute?.();
      if (e.code === 'KeyE') this.onEmptyClick?.();
      if (e.code === 'Space') { this.jumpQueued = true; e.preventDefault(); }
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    dom.addEventListener('click', () => {
      if (this.renderer.xr.isPresenting) return;
      if (!this.locked) { dom.requestPointerLock?.(); return; }
      this.pressFrom(this.centerRay());
    });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === dom; });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.yaw -= e.movementX * 0.0023;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * 0.0023, -1.4, 1.4);
    });

    // ---- VR controllers ----
    renderer.xr.addEventListener('sessionstart', () => this.mover.recalibrate()); // measure this player's height
    const factory = new XRControllerModelFactory();
    this.controllers = [0, 1].map((i) => {
      const c = renderer.xr.getController(i);
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]),
        new THREE.LineBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.8 }),
      );
      line.scale.z = 5;
      c.add(line);
      c.userData.line = line;
      c.addEventListener('selectstart', () => this.pressFrom(this.controllerRay(c)));
      c.addEventListener('squeezestart', () => this.onSqueeze?.(c, true));
      c.addEventListener('squeezeend', () => this.onSqueeze?.(c, false));
      c.addEventListener('connected', (e) => { c.userData.handedness = e.data.handedness; });
      this.rig.add(c);
      const grip = renderer.xr.getControllerGrip(i);
      grip.add(factory.createControllerModel(grip));
      this.rig.add(grip);
      return c;
    });
  }

  setTargets(meshes) { this.targets = meshes; }

  /** Turn Gorilla Tag movement on or off. */
  setGorilla(on) {
    this.gorilla = !!on;
    this.mover.reset();
    this.mover.recalibrate();
    this.rig.position.y = this.gorilla && this.renderer.xr.isPresenting ? -this.mover.drop : 0;
  }

  /** Is Gorilla Tag movement actually driving the body right now (on, and in VR)? */
  get gorillaActive() { return this.gorilla && this.renderer.xr.isPresenting; }

  /** Teleport so the player stands at (x, z) looking toward (lookX, lookZ). */
  placeAt(x, z, lookX = 0, lookZ = -9) {
    const ground = floorUnder(x, z, 1.0); // on the stage, a step… (not on top of a tall prop)
    this.rig.position.set(x, ground + (this.gorillaActive ? -this.mover.drop : 0), z);
    this.mover.reset();
    this.yaw = Math.atan2(-(lookX - x), -(lookZ - z));
    this.pitch = 0;
    if (this.renderer.xr.isPresenting) {
      // In VR the headset owns rotation; rotate the rig so the player faces the target.
      const camYaw = this.headYaw() - this.rig.rotation.y;
      this.rig.rotation.y = this.yaw - camYaw;
    } else {
      this.rig.rotation.y = 0;
    }
  }

  centerRay() {
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    return this.raycaster.ray.clone();
  }

  controllerRay(c) {
    const m = new THREE.Matrix4().identity().extractRotation(c.matrixWorld);
    const origin = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld);
    const dir = new THREE.Vector3(0, 0, -1).applyMatrix4(m);
    return new THREE.Ray(origin, dir);
  }

  hit(ray) {
    this.raycaster.ray.copy(ray);
    this.raycaster.far = 20;
    const h = this.raycaster.intersectObjects(this.targets, false)[0];
    if (!h || !h.uv) return null;
    const panel = h.object.userData.panel;
    return { panel, id: panel.hitTest(h.uv), distance: h.distance };
  }

  pressFrom(ray) {
    const h = this.hit(ray);
    if (h?.id) h.panel.onClick?.(h.id);
    else if (!h) this.onEmptyClick?.();
  }

  /** Sit in a seat at (x, z) facing (lookX, lookZ). You can look around but not walk away. */
  sit(x, z, lookX = 0, lookZ = -9) {
    this.placeAt(x, z, lookX, lookZ);
    this.seated = { x, z };
    if (this.renderer.xr.isPresenting) {
      // lower the world view so your eyes are at seat height, however tall you are
      this.rig.position.y = Math.min(0, SEAT_EYE - this.camera.position.y);
    }
  }

  /** Get up out of the seat. */
  stand() {
    if (!this.seated) return;
    this.seated = null;
    this.mover.reset();
    this.rig.position.y = this.gorillaActive ? -this.mover.drop : 0;
  }

  headYaw() {
    const d = new THREE.Vector3();
    this.camera.getWorldDirection(d);
    return Math.atan2(-d.x, -d.z);
  }

  headPitch() {
    const d = new THREE.Vector3();
    this.camera.getWorldDirection(d);
    return Math.asin(THREE.MathUtils.clamp(d.y, -1, 1));
  }

  /** World-space head position. */
  headPosition(v = new THREE.Vector3()) {
    return this.camera.getWorldPosition(v);
  }

  handPositions() {
    if (!this.renderer.xr.isPresenting) return null;
    const out = {};
    for (const c of this.controllers) {
      const p = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld);
      out[c.userData.handedness === 'left' ? 'l' : 'r'] = p;
    }
    return out.l && out.r ? out : null;
  }

  update(dt) {
    const xr = this.renderer.xr.isPresenting;
    const move = new THREE.Vector2();

    if (xr) {
      const session = this.renderer.xr.getSession();
      for (const src of session?.inputSources || []) {
        const gp = src.gamepad;
        if (!gp) continue;
        const ax = gp.axes.length >= 4 ? [gp.axes[2], gp.axes[3]] : [gp.axes[0] || 0, gp.axes[1] || 0];
        if (src.handedness === 'left') {
          if (!this.gorilla) move.set(ax[0], -ax[1]); // stick movement is off in gorilla mode
        } else if (src.handedness === 'right') {
          if (Math.abs(ax[0]) > 0.7 && !this.snapLatch) {
            this.snapLatch = true;
            this.snapTurn(ax[0] > 0 ? -Math.PI / 4 : Math.PI / 4);
          } else if (Math.abs(ax[0]) < 0.3) this.snapLatch = false;
          // push the right stick up to jump
          if (ax[1] < -0.75 && Math.abs(ax[0]) < 0.5 && !this.jumpLatch) { this.jumpLatch = true; this.jumpQueued = true; } else if (ax[1] > -0.4) this.jumpLatch = false;
        }
        // or click either stick
        const stickKey = `${src.handedness}stick`;
        const click = !!gp.buttons[3]?.pressed;
        if (click && !this.buttonLatch.get(stickKey)) this.jumpQueued = true;
        this.buttonLatch.set(stickKey, click);
        // A/B (right) and X/Y (left) are buttons 4 and 5 on Quest controllers
        [4, 5].forEach((bi) => {
          const key = `${src.handedness}${bi}`;
          const pressed = !!gp.buttons[bi]?.pressed;
          if (pressed && !this.buttonLatch.get(key)) this.onReact?.((src.handedness === 'right' ? 0 : 2) + (bi - 4));
          this.buttonLatch.set(key, pressed);
        });
      }
      if (move.length() < 0.15) move.set(0, 0);
    } else {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) move.y += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) move.y -= 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) move.x -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) move.x += 1;
      if (move.length() > 1) move.normalize();
      this.rig.rotation.y = 0;
      this.camera.position.set(0, (this.seated ? SEAT_EYE : EYE) + this.bob, 0);
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    }

    if (this.seated) {
      if (move.lengthSq() > 0) this.onSeatedMove?.();
      move.set(0, 0);
      if (!xr) this.rig.position.set(this.seated.x, 0, this.seated.z);
    } else if (xr && this.gorilla) {
      const local = [null, null];
      for (const c of this.controllers) {
        const i = c.userData.handedness === 'left' ? 0 : c.userData.handedness === 'right' ? 1 : -1;
        if (i >= 0 && c.visible !== false) local[i] = c.position.clone();
      }
      this.mover.step(dt, this.rig, local, this.camera.position.y);
    }

    if (move.lengthSq() > 0) {
      const yaw = this.headYaw();
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      this.rig.position.x += (fx * move.y + rx * move.x) * SPEED * dt;
      this.rig.position.z += (fz * move.y + rz * move.x) * SPEED * dt;
    }
    // keep the head inside the studio, and the body out of furniture and props
    // (not while seated: you're in a chair)
    const head = this.headPosition();
    const walking = !this.seated && !(xr && this.gorilla);
    const feet = this.seated ? null : this.rig.position.y + (this.gorillaActive ? this.mover.drop : 0);
    const [hx, hz] = clampToStudio(head.x, head.z, feet);
    this.rig.position.x += hx - head.x;
    this.rig.position.z += hz - head.z;
    if (walking) {
      // feet follow the ground: step straight up onto low things, drop down
      // off them, and jump (gravity brings you back)
      const y = this.rig.position.y;
      const g = groundAt(hx, hz, y);
      const grounded = y <= g + 0.001 && this.vy <= 0;
      if (this.jumpQueued && grounded) { this.vy = JUMP; this.onJump?.(); }
      if (grounded && this.vy <= 0) {
        this.rig.position.y = g;
        this.vy = 0;
      } else {
        this.vy = Math.max(-12, this.vy - GRAVITY * dt);
        let ny = y + this.vy * dt;
        if (ny <= g) {
          if (this.vy < 0) {
            if (this.vy < -1.2) { this.onLand?.(-this.vy); if (!xr) this.bobV -= Math.min(1.2, -this.vy * 0.3); }
            this.vy = 0;
          }
          ny = g;
        }
        this.rig.position.y = ny;
      }
    } else this.vy = 0;
    this.jumpQueued = false;
    // the camera's landing dip springs back
    this.bobV += (-this.bob * 160 - this.bobV * 14) * dt;
    this.bob = Math.max(-0.25, Math.min(0.1, this.bob + this.bobV * dt));

    // hover feedback
    for (const t of this.targets) t.userData.panel.setHover(null);
    const rays = xr ? this.controllers.map((c) => [c, this.controllerRay(c)]) : [[null, this.centerRay()]];
    for (const [c, ray] of rays) {
      const h = this.hit(ray);
      if (h) h.panel.setHover(h.id);
      if (c) c.userData.line.scale.z = h ? h.distance : 5;
    }
  }

  snapTurn(angle) {
    // rotate the rig around the head so the player doesn't swing sideways
    const head = this.headPosition();
    this.rig.position.sub(head);
    this.rig.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
    this.rig.position.add(head);
    this.rig.rotation.y += angle;
  }

  /** Is the desktop pointer captured (for the HUD hint)? */
  get isLocked() { return this.locked; }
}
