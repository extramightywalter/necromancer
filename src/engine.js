import { advanceAnimation } from "./animation.js";

export const WIDTH = 3200;
export const HEIGHT = 1460;
export const PLAYER_HEALTH = 15;
export const BOLT_COOLDOWN = 5;

export const platforms = [
  { x: 0, y: 1280, w: 850 }, { x: 1030, y: 1280, w: 1070 }, { x: 2300, y: 1280, w: 900 },
  { x: 270, y: 1040, w: 1060 }, { x: 1520, y: 1040, w: 1080 },
  { x: 0, y: 800, w: 760 }, { x: 900, y: 800, w: 1100 }, { x: 2160, y: 800, w: 940 },
  { x: 400, y: 560, w: 1070 }, { x: 1660, y: 560, w: 1140 },
  { x: 1800, y: 320, w: 1360 },
  { x: 140, y: 1145, w: 150 }, { x: 2750, y: 1150, w: 160 },
  { x: 2820, y: 670, w: 150 },
];
export const ladders = [
  { x: 590, top: 1040, bottom: 1280 }, { x: 1780, top: 800, bottom: 1040 },
  { x: 1060, top: 560, bottom: 800 }, { x: 2330, top: 320, bottom: 560 },
];
export const exit = { x: 3010, y: 320 };

const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const down = (input, ...keys) => keys.some(key => input.held.has(key));
const secondPlatforms = [
  ...platforms,
  ...platforms.map(f => ({ ...f, x: f.x + WIDTH })),
  { x: 3160, y: 320, w: 1840 },
];
const secondLadders = [...ladders, ...ladders.map(l => ({ ...l, x: l.x + WIDTH }))];
const secondExit = { x: exit.x + WIDTH, y: exit.y };
const banner = { x: WIDTH, y: 1280 };
const WARRIOR_SPACING = 134;
const WARRIOR_HEIGHT = 80;
const warriorTop = s => s.y + s.h - WARRIOR_HEIGHT;
const firstSpawns = [[680,1280],[1500,1280],[1100,1040],[2240,1040],[1430,800],[2560,800],[2050,560],[2770,320]];
const secondSpawns = [
  [680,1280],[1500,1280],[1100,1040],[2240,1040],[1430,800],[2560,800],
  [2050,560],[2770,320],[3880,1280],[4700,1280],[4300,1040],
  [5440,1040],[4630,800],[5760,800],[5250,560],[5970,320],
];

export class World {
  constructor({ random = Math.random } = {}) {
    this.random = random;
    this.player = { x: 110, y: 1210, w: 34, h: 70, vx: 0, vy: 0, dir: 1, hp: PLAYER_HEALTH, grounded: true, climbing: false, invulnerable: 0, melee: 0, bolt: 0, swing: 0 };
    this.events = [];
    this.coins = 0;
    this.time = 0;
    this.state = "playing";
    this.loadLevel(1);
  }

  loadLevel(level) {
    this.level = level;
    this.width = level === 1 ? WIDTH : WIDTH * 2;
    this.height = HEIGHT;
    this.platforms = level === 1 ? platforms : secondPlatforms;
    this.ladders = level === 1 ? ladders : secondLadders;
    this.exit = level === 1 ? exit : secondExit;
    this.banner = level === 2 ? banner : null;
    this.enemies = (level === 1 ? firstSpawns : secondSpawns).map(([x,y], id) => ({
      id, type: level === 2 && id >= 11 ? "boor" : "claw", x, y: y - 64,
      w: 35, h: 64, dir: id % 2 ? 1 : -1, hp: 8, cooldown: 0, windup: 0, swing: 0, hit: 0, mode: "patrol",
    }));
    this.bolts = [];
    this.particles = [];
    this.drops = [];
    this.skeletons = [];
    this.shopOpen = false;
    this.souls = 0;
    this.exitHint = false;
    this.checkpoint = { x: 110, y: 1210 };
    Object.assign(this.player, this.checkpoint, { vx: 0, vy: 0, dir: 1, grounded: true, climbing: false, invulnerable: 0, jumpHold: 0, swing: 0 });
    delete this.player.animation;
  }

  nearBanner() {
    return this.banner && Math.abs(this.player.x + this.player.w / 2 - this.banner.x) < 95 &&
      Math.abs(this.player.y + this.player.h - this.banner.y) < 35;
  }

  skeletonSpawnX(preferredX, y, exclude = null) {
    const positions = [preferredX];
    for (let i = 1; i <= this.skeletons.length + 1; i++) {
      positions.push(preferredX - i * WARRIOR_SPACING, preferredX + i * WARRIOR_SPACING);
    }
    return positions.find(x => x >= 0 && x + 34 <= this.width &&
      this.platforms.some(f => Math.abs(f.y - (y + 70)) < 2 &&
        x + 17 >= f.x && x + 17 <= f.x + f.w) &&
      this.skeletons.every(s => s === exclude || s.hp <= 0 || y + 70 - WARRIOR_HEIGHT >= s.y + s.h ||
        y + 70 <= warriorTop(s) || Math.abs(s.x - x) >= WARRIOR_SPACING));
  }

  summonSkeleton() {
    if (!this.shopOpen || !this.nearBanner()) return false;
    if (this.coins < 2) {
      this.emit("A skeleton requires 2 coins.");
      return false;
    }
    const x = this.skeletonSpawnX(this.player.x - 42, this.player.y);
    if (x === undefined) {
      this.emit("There is no room to summon a skeleton.");
      return false;
    }
    this.coins -= 2;
    this.skeletons.push({
      x, y: this.player.y, w: 34, h: 70,
      vx: 0, vy: 0, dir: 1, hp: 20, grounded: true, climbing: false, cooldown: 0, swing: 0, hit: 0,
    });
    this.shopOpen = false;
    this.emit("A skeleton joins you.");
    return true;
  }

  emit(text) { this.events.push(text); }

  damagePlayer(amount) {
    const p = this.player;
    if (p.invulnerable > 0 || this.state !== "playing") return false;
    p.hp = Math.max(0, p.hp - amount);
    p.invulnerable = 1;
    this.burst(p.x + p.w / 2, p.y + 30, "#d7987e", 14);
    if (p.hp === 0) this.state = "dead";
    return true;
  }

  damageSkeleton(skeleton, amount) {
    if (skeleton.hp <= 0) return false;
    skeleton.hp = Math.max(0, skeleton.hp - amount);
    skeleton.hit = .2;
    this.burst(skeleton.x + 17, skeleton.y + 30, "#d7987e", 10);
    return true;
  }

  damageEnemy(enemy, amount) {
    if (enemy.hp <= 0) return;
    enemy.hp = Math.max(0, enemy.hp - amount);
    enemy.hit = .2;
    this.burst(enemy.x + 17, enemy.y + 25, "#c8eaa1", 12);
    if (enemy.hp === 0) {
      this.souls++;
      if (this.random() < (enemy.type === "boor" ? 1 / 4 : 1 / 7)) {
        this.drops.push({ x: enemy.x + enemy.w / 2, y: enemy.y + enemy.h - 12 });
      }
      this.burst(enemy.x + 17, enemy.y + 20, "#b8e4ba", 24);
      this.emit(this.souls === this.enemies.length ? "The seal is broken. Find the doorway in the highest hall." : `Soul released · ${this.souls} / ${this.enemies.length}`);
    }
  }

  burst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 25 + Math.random() * 110;
      this.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 35, life: .4 + Math.random() * .5, color });
    }
  }

  attack() {
    const p = this.player;
    if (p.melee > 0) return;
    p.melee = .48;
    p.swing = .22;
    for (const e of this.enemies) {
      const distance = (e.x + e.w / 2 - p.x - p.w / 2) * p.dir;
      if (e.hp > 0 && distance > -15 && distance < 105 && Math.abs(e.y - p.y) < 70) {
        const behind = (p.x + p.w / 2 - e.x - e.w / 2) * e.dir < 0;
        this.damageEnemy(e, behind ? 6 : 2);
        if (behind) this.emit("Backstab · triple damage");
      }
    }
  }

  shoot() {
    const p = this.player;
    if (p.bolt > 0) return;
    p.bolt = BOLT_COOLDOWN;
    p.swing = .22;
    this.bolts.push({ x: p.x + p.w / 2 + p.dir * 25, y: p.y + 30, vx: p.dir * 650, life: 1.3 });
  }

  skeletonRoute(skeleton, target) {
    const floors = this.platforms;
    const floorAt = actor => floors.find(f => actor.x + actor.w / 2 >= f.x &&
      actor.x + actor.w / 2 < f.x + f.w && Math.abs(actor.y + actor.h - f.y) < 20);
    const start = floorAt(skeleton);
    const goal = floorAt(target);
    if (!start || !goal || start === goal) return null;
    const queue = [start];
    const previous = new Map([[start, null]]);
    for (let i = 0; i < queue.length && !previous.has(goal); i++) {
      const current = queue[i];
      for (const next of floors) {
        if (previous.has(next)) continue;
        const ladder = this.ladders.find(l =>
          ((l.top === current.y && l.bottom === next.y) || (l.bottom === current.y && l.top === next.y)) &&
          l.x >= current.x && l.x <= current.x + current.w && l.x >= next.x && l.x <= next.x + next.w);
        const gap = Math.max(next.x - (current.x + current.w), current.x - (next.x + next.w), 0);
        const rise = current.y - next.y;
        const jump = rise > 0 && rise <= 140 && gap <= 20;
        const drop = rise < 0 && gap === 0 &&
          (next.x < current.x || next.x + next.w > current.x + current.w);
        if (!ladder && !jump && !drop && (rise !== 0 || gap > 200)) continue;
        previous.set(next, { floor: current, ladder });
        queue.push(next);
      }
    }
    if (!previous.has(goal)) return null;
    let next = goal;
    while (previous.get(next).floor !== start) next = previous.get(next).floor;
    return { floor: next, ladder: previous.get(next).ladder };
  }

  updateSkeleton(s, dt) {
    if (s.hp <= 0) return;
    const previousDirection = s.dir;
    s.cooldown = Math.max(0, s.cooldown - dt);
    s.swing = Math.max(0, s.swing - dt);
    s.hit = Math.max(0, s.hit - dt);
    const feet = s.y + s.h;
    const enemy = this.enemies
      .filter(e => e.hp > 0 && Math.abs(e.y + e.h - feet) < 65 && Math.abs(e.x - s.x) < 460)
      .sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x))[0];
    const target = enemy || this.player;
    if (s.climbing) {
      const l = s.climbLadder;
      if (s.climbDirection > 0 && this.skeletons.some(other => other !== s && other.hp > 0 &&
          other.climbing && other.climbLadder === l && other.climbDirection < 0 && other.y > s.y)) {
        s.climbDirection = -1;
      }
      const destination = s.climbDirection < 0 ? l.top : l.bottom;
      const nextY = s.y + s.climbDirection * 190 * dt;
      if (this.skeletons.some(other => other !== s && other.hp > 0 &&
          Math.abs(other.x - s.x) < WARRIOR_SPACING &&
          nextY + s.h - WARRIOR_HEIGHT < other.y + other.h && nextY + s.h > warriorTop(other))) return;
      s.y = nextY;
      if ((s.climbDirection < 0 && s.y + s.h <= destination) ||
          (s.climbDirection > 0 && s.y + s.h >= destination)) {
        s.y = destination - s.h;
        s.climbing = false;
        s.grounded = true;
        s.vy = 0;
      }
      return;
    } else if (enemy && Math.abs(enemy.x - s.x) < 65) {
      s.dir = enemy.x >= s.x ? 1 : -1;
      s.vx = 0;
      if (s.cooldown === 0) {
        this.damageEnemy(enemy, 6);
        s.cooldown = 1.1;
        s.swing = .32;
      }
    } else if (s.grounded && s.dropFloor && overlap(s, s.dropFloor)) {
      s.vx = s.dir * 270;
    } else if (s.grounded) {
      const route = this.skeletonRoute(s, target);
      const center = s.x + s.w / 2;
      if (route?.ladder && Math.abs(center - route.ladder.x) < 8) {
        s.vx = 0;
        const direction = route.floor.y < feet ? -1 : 1;
        const blocked = this.skeletons.some(other => other !== s && other.hp > 0 &&
          ((other.climbing && other.climbLadder === route.ladder && other.climbDirection !== direction) ||
           (Math.abs(other.x - (route.ladder.x - s.w / 2)) < WARRIOR_SPACING &&
            warriorTop(s) < other.y + other.h && s.y + s.h > warriorTop(other))));
        if (!blocked) {
          s.x = route.ladder.x - s.w / 2;
          s.climbing = true;
          s.grounded = false;
          s.climbLadder = route.ladder;
          s.climbDirection = direction;
          return;
        }
      } else if (route && !route.ladder && route.floor.y < feet) {
        const destination = clamp(center, route.floor.x + 20, route.floor.x + route.floor.w - 20);
        const distance = destination - center;
        if (Math.abs(distance) <= 40) {
          s.vy = -680;
          s.vx = 0;
          s.grounded = false;
          s.jumpTarget = destination;
        } else {
          s.vx = Math.sign(distance) * 270;
          s.dir = Math.sign(s.vx);
        }
      } else if (route && !route.ladder && route.floor.y > feet) {
        const current = this.platforms.find(f => center >= f.x && center < f.x + f.w && Math.abs(f.y - feet) < 2);
        const left = route.floor.x < current.x;
        const right = route.floor.x + route.floor.w > current.x + current.w;
        const direction = left && right ? (target.x + target.w / 2 < center ? -1 : 1) : left ? -1 : 1;
        s.vx = direction * 270;
        s.dir = direction;
        s.dropFloor = current;
      } else {
        const destination = route?.ladder ? route.ladder.x : route?.floor ?
          clamp(center, route.floor.x + 20, route.floor.x + route.floor.w - 20) : target.x + target.w / 2;
        const distance = destination - center;
        s.vx = Math.abs(distance) > (route ? 4 : enemy ? 45 : 55) ?
          Math.sign(distance) * Math.min(270, dt > 0 ? Math.abs(distance) / dt : 0) : 0;
        if (s.vx) s.dir = Math.sign(s.vx);
        if (s.vx && !route?.ladder) {
          const edge = center + s.dir * (s.w / 2 + 22);
          const supported = this.platforms.some(f => Math.abs(f.y - feet) < 2 && edge >= f.x && edge <= f.x + f.w);
          if (!supported) {
            const landing = this.platforms.some(f => Math.abs(f.y - feet) < 2 &&
              (s.dir > 0 ? f.x > center && f.x - center <= 240 : f.x + f.w < center && center - (f.x + f.w) <= 240));
            if (landing) { s.vy = -640; s.grounded = false; }
            else s.vx = 0;
          }
        }
      }
    } else if (s.jumpTarget !== undefined) {
      const distance = s.jumpTarget - (s.x + s.w / 2);
      s.vx = dt > 0 ? clamp(distance / dt, -270, 270) : 0;
      if (s.vx) s.dir = Math.sign(s.vx);
    }
    if (s.grounded && dt > 0) {
      const clearance = WARRIOR_SPACING + 36;
      const climber = this.skeletons.find(other => other !== s && other.hp > 0 && other.climbing &&
        Math.abs(feet - (other.climbDirection < 0 ? other.climbLadder.top : other.climbLadder.bottom)) < 2 &&
        Math.abs(other.y - s.y) < s.h * 2 + 20 && Math.abs(other.x - s.x) < clearance + 270 * dt);
      if (climber) {
        const direction = Math.sign(s.x - climber.x) || s.dir;
        const distance = Math.abs(s.x - climber.x);
        if (distance < clearance) {
          s.vx = direction * Math.min(270, (clearance - distance) / dt);
          s.dir = direction;
        } else if (s.vx * direction < 0) {
          const speed = Math.min(Math.abs(s.vx), (distance - clearance) / dt);
          s.vx = speed < 1 ? 0 : -direction * speed;
          if (!s.vx) s.dir = previousDirection;
        }
      }
    }
    const oldFeet = s.y + s.h;
    s.vy += 1500 * dt;
    let nextX = clamp(s.x + s.vx * dt, 0, this.width - s.w);
    for (const other of this.skeletons) {
      if (other === s || other.hp <= 0 || warriorTop(s) >= other.y + other.h || s.y + s.h <= warriorTop(other)) continue;
      if (nextX > s.x && other.x >= s.x) nextX = Math.max(s.x, Math.min(nextX, other.x - WARRIOR_SPACING));
      if (nextX < s.x && other.x <= s.x) nextX = Math.min(s.x, Math.max(nextX, other.x + WARRIOR_SPACING));
    }
    s.x = nextX;
    if (s.dropFloor && !overlap(s, s.dropFloor)) delete s.dropFloor;
    let nextY = s.y + s.vy * dt;
    for (const other of this.skeletons) {
      if (other === s || other.hp <= 0 || Math.abs(other.x - s.x) >= WARRIOR_SPACING) continue;
      if (s.vy > 0 && oldFeet <= warriorTop(other) && nextY + s.h > warriorTop(other)) {
        nextY = warriorTop(other) - s.h;
        s.vy = 0;
      } else if (s.vy < 0 && warriorTop(s) >= other.y + other.h &&
          nextY + s.h - WARRIOR_HEIGHT < other.y + other.h) {
        nextY = other.y + other.h + WARRIOR_HEIGHT - s.h;
        s.vy = 0;
      }
    }
    s.y = nextY;
    s.grounded = false;
    for (const floor of this.platforms) {
      if (s.vy >= 0 && oldFeet <= floor.y + 1 && s.y + s.h >= floor.y && overlap(s, floor)) {
        s.y = floor.y - s.h;
        s.vy = 0;
        s.grounded = true;
        delete s.jumpTarget;
        break;
      }
    }
    if (s.y > this.height) {
      const x = this.skeletonSpawnX(this.checkpoint.x, this.checkpoint.y, s);
      if (x === undefined) {
        if (!s.awaitingRespawn) this.emit("A skeleton is waiting for room to return.");
        s.awaitingRespawn = true;
      } else {
        Object.assign(s, this.checkpoint, { x, vx: 0, vy: 0, climbing: false, grounded: true });
        delete s.jumpTarget;
        delete s.dropFloor;
        delete s.awaitingRespawn;
      }
    }
  }

  updateBoor(e, targets, dt) {
    const center = actor => actor.x + actor.w / 2;
    const sameFloor = actor => Math.abs(actor.y + actor.h - e.y - e.h) < 65;
    if (e.mode === "windup") {
      e.windup -= dt;
      if (e.windup <= 0) { e.mode = "charge"; e.chargeTime = 1.1; e.chargeHits = new Set(); e.chargeTarget = null; }
      return;
    }
    if (e.mode === "charge") {
      const oldX = e.x;
      const next = e.x + e.dir * 600 * dt;
      const edge = next + e.w / 2 + e.dir * (e.w / 2 + 8);
      const support = this.platforms.some(f => Math.abs(e.y + e.h - f.y) < 2 && edge >= f.x && edge <= f.x + f.w);
      if (support && next >= 0 && next + e.w <= this.width) e.x = next;
      e.chargeTime -= dt;
      for (const target of targets) {
        if (e.chargeHits.has(target) || !sameFloor(target) ||
            Math.max(oldX + e.w, e.x + e.w) < target.x || Math.min(oldX, e.x) > target.x + target.w) continue;
        e.chargeHits.add(target);
        const damaged = target === this.player ? this.damagePlayer(8) : this.damageSkeleton(target, 8);
        if (damaged) {
          target.vy = -650; target.grounded = false; target.climbing = false;
          if (target === this.player) target.jumpHold = 0;
          e.chargeTarget = target;
        }
      }
      const passedTarget = e.chargeTarget && (e.dir > 0 ? e.x > e.chargeTarget.x + e.chargeTarget.w : e.x + e.w < e.chargeTarget.x);
      if (passedTarget || !support || next < 0 || next + e.w > this.width || e.chargeTime <= 0) {
        e.mode = "recover";
        e.cooldown = 1;
      }
      return;
    }
    if (e.mode === "recover") {
      e.cooldown = Math.max(0, e.cooldown - dt);
      if (e.cooldown === 0) e.mode = "patrol";
      return;
    }
    const target = targets.filter(t => sameFloor(t) && Math.abs(center(t) - center(e)) < 460 &&
      ((center(t) - center(e)) * e.dir > 0 || Math.abs(center(t) - center(e)) < 100))
      .sort((a, b) => Math.abs(center(a) - center(e)) - Math.abs(center(b) - center(e)))[0];
    if (target) {
      e.dir = center(target) >= center(e) ? 1 : -1;
      e.mode = "windup";
      e.windup = 1;
      return;
    }
    const next = e.x + e.dir * 50 * dt;
    const edge = next + e.w / 2 + e.dir * (e.w / 2 + 8);
    if (this.platforms.some(f => Math.abs(e.y + e.h - f.y) < 2 && edge >= f.x && edge <= f.x + f.w) &&
        next >= 0 && next + e.w <= this.width) e.x = next;
    else e.dir *= -1;
  }

  update(dt, input = { held: new Set(), pressed: new Set() }) {
    if (this.state !== "playing" || this.shopOpen) return;
    dt = Math.min(dt, .033);
    const positions = new Map([this.player, ...this.skeletons, ...this.enemies].map(actor => [actor, { x: actor.x, y: actor.y }]));
    this.time += dt;
    const p = this.player;
    for (const key of ["invulnerable", "melee", "bolt", "swing"]) p[key] = Math.max(0, p[key] - dt);
    const horizontal = Number(down(input, "KeyD", "ArrowRight")) - Number(down(input, "KeyA", "ArrowLeft"));
    const up = down(input, "KeyW", "ArrowUp", "Space");
    const descend = down(input, "KeyS", "ArrowDown");
    const ladder = this.ladders.find(l => Math.abs(p.x + p.w / 2 - l.x) < 30 && p.y + p.h >= l.top - 4 && p.y + p.h <= l.bottom + 5);
    if (horizontal) p.dir = horizontal;
    if (ladder && (up || descend) && !(descend && p.y + p.h >= ladder.bottom)) p.climbing = true;
    if (!ladder || horizontal) p.climbing = false;
    p.vx = horizontal * 315;
    if (p.climbing) {
      p.jumpHold = 0;
      p.x += (ladder.x - p.w / 2 - p.x) * Math.min(1, dt * 15);
      p.vy = (Number(descend) - Number(up)) * 190;
      p.grounded = false;
      const feet = p.y + p.h + p.vy * dt;
      if (up && feet <= ladder.top) {
        p.y = ladder.top - p.h;
        p.vy = 0;
        p.climbing = false;
        p.grounded = true;
      } else if (descend && feet >= ladder.bottom) {
        p.y = ladder.bottom - p.h;
        p.vy = 0;
        p.climbing = false;
        p.grounded = true;
      }
    } else {
      if (p.grounded && (input.pressed.has("KeyW") || input.pressed.has("ArrowUp") || input.pressed.has("Space"))) {
        p.vy = -640;
        p.grounded = false;
        p.jumpHold = .2;
      }
      if (p.jumpHold > 0 && up && p.vy < 0) p.vy -= 450 * Math.min(dt, p.jumpHold);
      p.jumpHold = up ? Math.max(0, (p.jumpHold || 0) - dt) : 0;
      p.vy += 1500 * dt;
    }
    const oldFeet = p.y + p.h;
    p.x = clamp(p.x + p.vx * dt, 0, this.width - p.w);
    p.y += p.vy * dt;
    if (!p.climbing) {
      p.grounded = false;
      for (const floor of this.platforms) {
        if (p.vy >= 0 && oldFeet <= floor.y + 1 && p.y + p.h >= floor.y && overlap(p, floor)) {
          p.y = floor.y - p.h;
          p.vy = 0;
          p.grounded = true;
          if (p.x > floor.x + 45 && p.x + p.w < floor.x + floor.w - 45) this.checkpoint = { x: p.x, y: p.y };
          break;
        }
      }
    }
    if (input.pressed.has("KeyE")) {
      if (this.nearBanner()) this.shopOpen = true;
      else this.attack();
    }
    if (this.shopOpen) return;
    if (input.pressed.has("KeyF")) this.shoot();
    if (p.y > this.height) {
      this.damagePlayer(6);
      Object.assign(p, this.checkpoint, { vx: 0, vy: 0, climbing: false, jumpHold: 0 });
      this.emit("The abyss takes its toll · 6 essence lost");
    }
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const targets = [p, ...this.skeletons.filter(s => s.hp > 0)];
      if (e.type === "boor") {
        e.hit = Math.max(0, e.hit - dt);
        this.updateBoor(e, targets, dt);
        continue;
      }
      e.cooldown = Math.max(0, e.cooldown - dt);
      e.swing = Math.max(0, e.swing - dt);
      e.hit = Math.max(0, e.hit - dt);
      const target = targets.filter(t => Math.abs(t.y + t.h - e.y - e.h) < 65)
        .sort((a, b) => Math.abs(a.x - e.x) - Math.abs(b.x - e.x))[0] || p;
      const dx = target.x + target.w / 2 - e.x - e.w / 2;
      const sameFloor = Math.abs(target.y + target.h - e.y - e.h) < 65;
      if (e.windup > 0) {
        e.windup -= dt;
        if (e.windup <= 0) {
          if (sameFloor && Math.abs(dx) < 85 && dx * e.dir > -15) {
            if (target === p) this.damagePlayer(6);
            else this.damageSkeleton(target, 6);
          }
          e.cooldown = 1.35;
          e.swing = .32;
          e.mode = "patrol";
        }
        continue;
      }
      const seesPlayer = sameFloor && Math.abs(dx) < 460 && (dx * e.dir > 0 || Math.abs(dx) < 100);
      e.mode = seesPlayer ? "chase" : "patrol";
      if (seesPlayer) e.dir = dx >= 0 ? 1 : -1;
      if (seesPlayer && Math.abs(dx) < 72) {
        if (e.cooldown === 0) { e.windup = .5; e.mode = "attack"; }
        continue;
      }
      const next = e.x + e.dir * (seesPlayer ? 130 : 50) * dt;
      const leadingEdge = next + e.w / 2 + e.dir * (e.w / 2 + 8);
      const support = this.platforms.some(f => Math.abs(e.y + e.h - f.y) < 2 && leadingEdge >= f.x && leadingEdge <= f.x + f.w);
      if (support && next >= 0 && next + e.w <= this.width) e.x = next;
      else e.dir *= -1;
    }
    for (const bolt of this.bolts) {
      const oldX = bolt.x;
      bolt.x += bolt.vx * dt;
      bolt.life -= dt;
      const targets = this.enemies.filter(e => e.hp > 0 && bolt.y > e.y - 5 && bolt.y < e.y + e.h + 5 &&
        Math.max(oldX, bolt.x) >= e.x && Math.min(oldX, bolt.x) <= e.x + e.w);
      targets.sort((a, b) => bolt.vx > 0 ? a.x - b.x : b.x - a.x);
      if (targets.length) { this.damageEnemy(targets[0], 3); bolt.life = 0; }
    }
    this.bolts = this.bolts.filter(b => b.life > 0);
    for (const skeleton of this.skeletons) this.updateSkeleton(skeleton, dt);
    this.skeletons = this.skeletons.filter(s => s.hp > 0);
    this.drops = this.drops.filter(drop => {
      if (Math.abs(drop.x - (p.x + p.w / 2)) < 35 && Math.abs(drop.y - (p.y + p.h / 2)) < 55) {
        this.coins++;
        this.emit("Coin collected.");
        return false;
      }
      return true;
    });
    for (const particle of this.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.life -= dt;
    }
    this.particles = this.particles.filter(particle => particle.life > 0);
    for (const actor of [p, ...this.skeletons, ...this.enemies]) {
      const previous = positions.get(actor);
      const moving = previous && (Math.abs(actor.x - previous.x) > .01 || (actor.climbing && Math.abs(actor.y - previous.y) > .01));
      const kind = actor === p ? "necromancer" : actor.type || "warrior";
      advanceAnimation(actor, kind, dt, moving);
    }
    if (Math.abs(p.x - this.exit.x) < 65 && Math.abs(p.y + p.h - this.exit.y) < 15) {
      if (this.souls === this.enemies.length) {
        this.coins++;
        if (this.level === 1) {
          this.loadLevel(2);
          this.emit("Level 1 complete · 1 coin earned. Enter the deeper halls.");
        } else this.state = "won";
      }
      else if (!this.exitHint) { this.emit(`The door is sealed. Release all ${this.enemies.length} enemies.`); this.exitHint = true; }
    } else this.exitHint = false;
  }
}
