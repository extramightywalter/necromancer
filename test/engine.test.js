import test from "node:test";
import assert from "node:assert/strict";
import { World, platforms, exit } from "../src/engine.js";
import { advanceAnimation } from "../src/animation.js";

const input = (held = [], pressed = []) => ({ held: new Set(held), pressed: new Set(pressed) });
function step(world, seconds, held = []) {
  for (let t = 0; t < seconds; t += 1 / 120) world.update(1 / 120, input(held));
}
function isolated() {
  const world = new World();
  world.enemies.forEach(e => { e.hp = 0; });
  return world;
}

test("movement changes facing and jumping lands back on stone", () => {
  const world = isolated();
  world.update(.016, input(["KeyD"], ["KeyW"]));
  assert.ok(world.player.y < 1210);
  assert.equal(world.player.dir, 1);
  step(world, 1);
  assert.equal(world.player.grounded, true);
  assert.equal(world.player.y, 1210);
  world.update(.016, input(["KeyA"]));
  assert.equal(world.player.dir, -1);
});

test("holding jump makes a higher jump than tapping it", () => {
  const heights = [false, true].map(hold => {
    const world = isolated();
    world.update(1 / 120, input(["Space"], ["Space"]));
    let highest = world.player.y;
    for (let i = 0; i < 120; i++) {
      world.update(1 / 120, input(hold ? ["Space"] : []));
      highest = Math.min(highest, world.player.y);
    }
    assert.equal(world.player.grounded, true);
    return 1210 - highest;
  });
  assert.ok(heights[1] > heights[0] + 20, `${heights}`);
});

test("a running jump clears the widest ground-floor gap", () => {
  const world = isolated();
  Object.assign(world.player, { x: 2045, y: 1210 });
  world.update(.016, input(["KeyD"], ["KeyW"]));
  step(world, .85, ["KeyD"]);
  assert.ok(world.player.x > 2300);
  assert.equal(world.player.grounded, true);
  assert.equal(world.player.hp, 15);
});

test("melee deals two damage in front and triple damage behind", () => {
  const world = new World();
  const e = world.enemies[0];
  Object.assign(e, { x: 190, dir: -1 });
  Object.assign(world.player, { x: 125, dir: 1 });
  world.attack();
  assert.equal(e.hp, 6);
  assert.equal(world.player.hp, 15);
  world.attack();
  assert.equal(e.hp, 6, "melee cannot be spammed during cooldown");
  world.player.melee = 0;
  e.dir = 1;
  world.attack();
  assert.equal(e.hp, 0);
  assert.equal(world.souls, 1);
});

test("soul bolts deal three damage and recharge in five seconds", () => {
  const world = new World();
  Object.assign(world.enemies[0], { x: 300, y: 1216, dir: 1 });
  world.shoot();
  world.shoot();
  assert.equal(world.bolts.length, 1);
  assert.equal(world.player.bolt, 5);
  step(world, .25);
  assert.equal(world.enemies[0].hp, 5);
  world.enemies.forEach(e => { e.hp = 0; });
  step(world, 4.8);
  world.shoot();
  assert.equal(world.player.bolt, 5);
  assert.equal(world.bolts.length, 1);
});

test("wardens turn before edges and never fall", () => {
  const world = new World();
  const e = world.enemies[0];
  Object.assign(e, { x: 800, dir: 1 });
  Object.assign(world.player, { x: 2000, y: 300 });
  step(world, .8);
  assert.equal(e.dir, -1);
  assert.equal(e.y + e.h, platforms[0].y);
  assert.ok(e.x + e.w <= 850);
});

test("wardens chase visible players and telegraph a six-damage swipe", () => {
  const world = new World();
  const e = world.enemies[0];
  Object.assign(e, { x: 300, dir: -1 });
  Object.assign(world.player, { x: 110 });
  step(world, .2);
  assert.equal(e.mode, "chase");
  assert.ok(e.x < 300);
  Object.assign(e, { x: 165, cooldown: 0 });
  world.update(.01);
  assert.ok(e.windup > 0);
  assert.equal(world.player.hp, 15);
  step(world, .55);
  assert.equal(world.player.hp, 9);
  step(world, .2);
  assert.equal(world.player.hp, 9);
});

test("moving out of a telegraphed swipe avoids damage", () => {
  const world = new World();
  Object.assign(world.enemies[0], { x: 165, dir: -1 });
  world.update(.01);
  world.player.x = 0;
  step(world, .6);
  assert.equal(world.player.hp, 15);
});

for (const jumpKey of ["KeyW", "ArrowUp", "Space"]) {
  test(`${jumpKey} climbs all four ladders and allows climbing back down`, () => {
    const world = isolated();
    for (const [x, bottom] of [[590,1280],[1780,1040],[1060,800],[2330,560]]) {
      Object.assign(world.player, { x: x - 17, y: bottom - 70, vy: 0, grounded: true, climbing: false });
      step(world, 1.35, [jumpKey]);
      assert.equal(world.player.y + 70, bottom - 240);
      assert.equal(world.player.grounded, true);
      step(world, 1.35, ["KeyS"]);
      assert.equal(world.player.y + 70, bottom);
      assert.equal(world.player.grounded, true);
    }
  });
}

test("Space jumps away from ladders and pauses climbing when released", () => {
  const world = isolated();
  world.update(.016, input(["Space"], ["Space"]));
  assert.ok(world.player.vy < 0);
  assert.equal(world.player.climbing, false);
  Object.assign(world.player, { x: 573, y: 1210, vy: 0, grounded: true });
  step(world, .5, ["Space"]);
  assert.equal(world.player.climbing, true);
  const y = world.player.y;
  step(world, .5);
  assert.equal(world.player.y, y);
  step(world, 1, ["Space"]);
  assert.equal(world.player.y + world.player.h, 1040);
  assert.equal(world.player.grounded, true);
});

test("falling returns to safe ground and losing all health ends the run", () => {
  const world = isolated();
  world.player.y = 1500;
  world.update(.016);
  assert.equal(world.player.hp, 9);
  assert.equal(world.player.x, world.checkpoint.x);
  assert.equal(world.player.y, world.checkpoint.y);
  world.player.invulnerable = 0;
  world.damagePlayer(24);
  assert.equal(world.player.hp, 0);
  assert.equal(world.state, "dead");
});

test("the upper doorway leads to level two only after all eight souls are released", () => {
  const world = new World();
  Object.assign(world.player, { x: exit.x, y: exit.y - 70 });
  world.update(.016);
  assert.equal(world.state, "playing");
  for (const e of world.enemies) world.damageEnemy(e, 8);
  world.update(.016);
  assert.equal(world.level, 2);
  assert.equal(world.souls, 0);
  assert.equal(world.coins >= 1, true);
  assert.equal(world.state, "playing");
});

test("surviving skeletons join the player at the next level with their health", () => {
  const world = new World({ seed: 1 });
  world.loadLevel(2);
  const skeleton = { x: 1000, y: 970, w: 34, h: 70, hp: 11, dir: -1, vx: 0, vy: 0, grounded: true, climbing: false, cooldown: 0, swing: 0, hit: 0 };
  const other = { ...skeleton, x: 1200, hp: 5 };
  const dead = { ...skeleton, hp: 0 };
  world.skeletons = [skeleton, other, dead];
  world.enemies.forEach(e => { e.hp = 0; });
  world.souls = world.enemies.length;
  Object.assign(world.player, { x: world.exit.x, y: world.exit.y - 70 });
  world.update(.01);

  assert.equal(world.level, 3);
  assert.deepEqual(world.skeletons, [skeleton, other]);
  assert.deepEqual(world.skeletons.map(s => s.hp), [11, 5]);
  for (const s of world.skeletons) {
    assert.equal(s.y, world.player.y);
    assert.ok(Math.abs(s.x - world.player.x) <= 150);
    assert.ok(s.x + s.w <= world.player.x || s.x >= world.player.x + world.player.w);
    assert.equal(s.grounded, true);
  }
  assert.ok(Math.abs(skeleton.x - other.x) >= 134);
});

test("skeletons wait for space at a crowded level entrance without being lost", () => {
  const world = new World({ seed: 1 });
  world.skeletons = Array.from({ length: 8 }, (_, i) => ({
    x: 1000 + i * 134, y: 970, w: 34, h: 70, hp: 20 - i,
    dir: 1, vx: 0, vy: 0, grounded: true, climbing: false, cooldown: 0, swing: 0, hit: 0,
  }));
  world.loadLevel(2);
  assert.equal(world.skeletons.length, 8);
  assert.ok(world.skeletons.some(s => s.awaitingRespawn));
  assert.ok(world.events.some(event => event.includes("waiting for room")));
  world.enemies = [];
  Object.assign(world.player, { x: 750, y: 1210 });
  step(world, 12);
  assert.equal(world.skeletons.length, 8);
  assert.ok(world.skeletons.every(s => !s.awaitingRespawn && s.y < world.height));
  assert.deepEqual(world.skeletons.map(s => s.hp), [20, 19, 18, 17, 16, 15, 14, 13]);
});

test("the complete route to the exit is reachable without falling or teleporting", () => {
  const world = new World();
  for (const e of world.enemies) world.damageEnemy(e, 8);
  const walkTo = target => {
    let frames = 0;
    while (Math.abs(world.player.x - target) > 4 && world.level === 1 && world.state === "playing" && frames++ < 2000) {
      world.update(1 / 120, input([world.player.x < target ? "KeyD" : "KeyA"]));
    }
    assert.ok(frames < 2000, `Could not reach ${target}`);
  };
  walkTo(573);
  step(world, 1.4, ["KeyW"]);
  walkTo(1280);
  world.update(1 / 120, input(["KeyD"], ["KeyW"]));
  walkTo(1763);
  step(world, 1.4, ["KeyW"]);
  walkTo(1043);
  step(world, 1.4, ["KeyW"]);
  walkTo(1420);
  world.update(1 / 120, input(["KeyD"], ["KeyW"]));
  walkTo(2313);
  step(world, 1.4, ["KeyW"]);
  walkTo(exit.x);
  assert.equal(world.level, 2);
  assert.equal(world.player.hp, 15);
});

test("level two is twice as wide with sixteen enemies including five boor runts", () => {
  const world = new World();
  world.loadLevel(2);
  assert.equal(world.width, 6400);
  assert.equal(world.enemies.length, 16);
  assert.equal(world.enemies.filter(e => e.type === "boor").length, 5);
  assert.equal(world.banner.x, world.width / 2);
  assert.equal(world.exit.x, 6210);
});

test("Acid Leaches first appear on level four and shoot five-damage projectiles", () => {
  const world = new World();
  world.loadLevel(3);
  assert.equal(world.enemies.some(enemy => enemy.type === "leach"), false);
  world.loadLevel(4);
  assert.equal(world.enemies.filter(enemy => enemy.type === "leach").length, 2);
  world.loadLevel(6);
  assert.equal(world.enemies.filter(enemy => enemy.type === "leach").length, 3);
  assert.equal(world.enemies.filter(enemy => enemy.type === "boor").length, 6);
  const leach = world.enemies.find(enemy => enemy.type === "leach");
  assert.ok(leach);
  assert.equal(leach.hp, 6);

  world.enemies = [leach];
  Object.assign(leach, { x: 400, y: 1216, dir: 1, cooldown: 0 });
  Object.assign(world.player, { x: 200, y: 1210, hp: 15 });
  world.update(.01);
  assert.equal(world.acidProjectiles.length, 1);
  assert.equal(Math.sign(world.acidProjectiles[0].vx), -1);
  step(world, .6);
  assert.equal(world.player.hp, 10);
  assert.equal(world.acidProjectiles.length, 0);
});

test("one chest appears on level two and every third level, and pays 2 to 4 coins once", () => {
  const world = new World({ seed: 1 });
  for (let level = 1; level <= 8; level++) {
    world.loadLevel(level);
    const shouldHaveChest = level >= 2 && (level - 2) % 3 === 0;
    assert.equal(world.chests.length, shouldHaveChest ? 1 : 0, `level ${level}`);
    if (!shouldHaveChest) continue;

    const chest = world.chests[0];
    assert.ok(chest.value >= 2 && chest.value <= 4);
    world.enemies = [];
    Object.assign(world.player, { x: chest.x - 17, y: chest.y - 70 });
    const coins = world.coins;
    world.update(.01);
    assert.equal(world.coins, coins + chest.value);
    assert.equal(world.chests.length, 0);
    world.update(.01);
    assert.equal(world.coins, coins + chest.value);
  }
});

test("coins drop at the specified probabilities and are collected by the player", () => {
  let roll = 1 / 7;
  const world = new World({ random: () => roll });
  world.damageEnemy(world.enemies[0], 8);
  assert.equal(world.drops.length, 0);
  roll = 1 / 7 - .001;
  world.damageEnemy(world.enemies[1], 8);
  assert.equal(world.drops.length, 1);
  const drop = world.drops[0];
  Object.assign(world.player, { x: drop.x - 17, y: drop.y - 58 });
  world.update(.01);
  assert.equal(world.coins, 1);
  assert.equal(world.drops.length, 0);
  world.loadLevel(2);
  roll = 1 / 4;
  world.damageEnemy(world.enemies.find(e => e.type === "boor"), 8);
  assert.equal(world.drops.length, 0);
  roll = 1 / 4 - .001;
  world.damageEnemy(world.enemies.filter(e => e.type === "boor")[1], 8);
  assert.equal(world.drops.length, 1);
});

test("the banner requires two coins and summons a skeleton without attacking", () => {
  const world = new World();
  world.loadLevel(2);
  Object.assign(world.player, { x: world.banner.x - 17, y: world.banner.y - 70 });
  world.coins = 1;
  world.update(.01, input([], ["KeyE"]));
  assert.equal(world.shopOpen, true);
  assert.equal(world.player.melee, 0);
  assert.equal(world.summonSkeleton(), false);
  assert.equal(world.coins, 1);
  world.coins = 2;
  assert.equal(world.summonSkeleton(), true);
  assert.equal(world.coins, 0);
  assert.equal(world.shopOpen, false);
  assert.equal(world.skeletons[0].hp, 20);
});

test("skeletons recharge before every attack, including after idle time", () => {
  for (const [kind, cooldown] of [["skeleton", 1.1], ["archer", 2]]) {
    const world = new World();
    world.loadLevel(2);
    const enemy = world.enemies[0];
    world.enemies = [];
    Object.assign(world.player, { x: world.banner.x - 17, y: 1210 });
    world.coins = 2;
    world.shopOpen = true;
    assert.equal(world.summonAlly(kind), true);

    const ally = world.skeletons[0];
    const tick = () => world.updateSkeleton(ally, 1 / 120);
    for (let i = 0; i < Math.ceil(cooldown * 2 * 120); i++) tick();

    world.enemies = [enemy];
    Object.assign(enemy, { x: ally.x + 45, y: 1216, hp: 100 });
    tick();
    assert.equal(enemy.hp, 100);
    assert.equal(world.arrows.length, 0);

    const firstWaitFrames = Math.floor((ally.cooldown - 0.02) * 120);
    for (let i = 0; i < firstWaitFrames; i++) tick();
    assert.equal(enemy.hp, 100);
    assert.equal(world.arrows.length, 0);

    for (let i = 0; i < 10; i++) tick();
    if (kind === "archer") {
      assert.equal(enemy.hp, 100);
      assert.equal(world.arrows.length, 1);
    } else {
      assert.equal(enemy.hp, 100 - 3);
    }

    const nextWaitFrames = Math.floor((ally.cooldown - 0.02) * 120);
    for (let i = 0; i < nextWaitFrames; i++) tick();
    assert.equal(enemy.hp, kind === "archer" ? 100 : 97);
    assert.equal(world.arrows.length, kind === "archer" ? 1 : 0);
    for (let i = 0; i < 10; i++) tick();
    assert.equal(enemy.hp, kind === "archer" ? 100 : 94);
    assert.equal(world.arrows.length, kind === "archer" ? 2 : 0);
  }
});

test("the banner sells an archer that survives level changes with its health", () => {
  const world = new World({ seed: 1 });
  world.loadLevel(2);
  Object.assign(world.player, { x: world.banner.x - 17, y: 1210 });
  world.shopOpen = true;
  world.coins = 1;
  assert.equal(world.summonArcher(), false);
  assert.equal(world.coins, 1);
  assert.match(world.events.at(-1), /2 coins/);
  world.coins = 2;
  assert.equal(world.summonArcher(), true);
  const archer = world.skeletons[0];
  assert.equal(archer.hp, 5);
  assert.equal(archer.type, "archer");
  assert.equal(world.shopOpen, false);
  assert.equal(world.coins, 0);
  world.damageSkeleton(archer, 3);
  world.loadLevel(3);
  assert.equal(world.skeletons[0], archer);
  assert.equal(archer.hp, 2);
  world.damageSkeleton(archer, 6);
  world.loadLevel(4);
  assert.equal(world.skeletons.length, 0);
});

test("archers fire arrows in both directions for nine damage with a two-second cooldown", () => {
  for (const dir of [-1, 1]) {
    const world = isolated();
    const enemy = world.enemies[0];
    Object.assign(enemy, { x: 400 + dir * 200, y: 1216, hp: 30, dir: -dir, mode: "recover", cooldown: 100, type: "boor" });
    const archer = { type: "archer", x: 400, y: 1210, w: 34, h: 70, hp: 5, dir, vx: 0, vy: 0, grounded: true, climbing: false, cooldown: 0, swing: 0, hit: 0 };
    world.skeletons.push(archer);
    world.update(1 / 120);
    assert.equal(world.arrows.length, 1);
    assert.equal(Math.sign(world.arrows[0].vx), dir);
    assert.equal(enemy.hp, 30, "the arrow must travel before dealing damage");
    assert.equal(archer.animation.state, "shoot");
    step(world, .4);
    assert.equal(enemy.hp, 21);
    assert.equal(world.arrows.length, 0);
    step(world, 1.5);
    assert.equal(enemy.hp, 21);
    assert.ok(archer.cooldown > 0);
    step(world, .5);
    assert.equal(enemy.hp, 12);
  }
});

test("archers animate walking, jumping, and shooting", () => {
  const archer = { grounded: true, climbing: false, swing: 0 };
  advanceAnimation(archer, "archer", .1, true);
  assert.equal(archer.animation.state, "run");
  archer.grounded = false;
  advanceAnimation(archer, "archer", .1, false);
  assert.equal(archer.animation.state, "jump");
  archer.swing = .32;
  advanceAnimation(archer, "archer", .1, false);
  assert.equal(archer.animation.state, "shoot");
  advanceAnimation(archer, "archer", .1, false);
  assert.ok(archer.animation.frame > 0);
});

test("boor winds up in a fixed direction, charges for eight damage, and recovers", () => {
  const world = new World();
  world.loadLevel(2);
  const boor = world.enemies.find(e => e.type === "boor");
  world.enemies = [boor];
  Object.assign(boor, { x: 400, y: 1216, dir: -1 });
  Object.assign(world.player, { x: 200, y: 1210 });
  world.update(.01);
  assert.equal(boor.mode, "windup");
  const x = boor.x;
  step(world, .8);
  assert.equal(boor.x, x);
  assert.equal(boor.dir, -1);
  assert.equal(world.player.hp, 15);
  step(world, .5);
  assert.equal(world.player.hp, 7);
  assert.ok(world.player.vy < 0);
  step(world, .1);
  assert.equal(boor.mode, "recover");
  const stopped = boor.x;
  step(world, .8);
  assert.equal(boor.x, stopped);
  step(world, .25);
  assert.notEqual(boor.mode, "recover");
});

test("boor charges can damage and launch skeletons", () => {
  const world = new World();
  world.loadLevel(2);
  const boor = world.enemies.find(e => e.type === "boor");
  world.enemies = [boor];
  Object.assign(boor, { x: 400, y: 1216, dir: -1 });
  Object.assign(world.player, { x: 1800, y: 1210 });
  const skeleton = { x: 220, y: 1210, w: 34, h: 70, hp: 20, dir: 1, vx: 0, vy: 0, grounded: true, climbing: false, cooldown: 0, hit: 0 };
  world.skeletons.push(skeleton);
  step(world, 1.5);
  assert.equal(skeleton.hp, 12);
  assert.ok(skeleton.y < 1210);
});

test("skeletons attack enemies for three damage and can be hurt by wardens", () => {
  const world = new World();
  world.loadLevel(2);
  const enemy = world.enemies[0];
  world.enemies = [enemy];
  Object.assign(enemy, { x: 200, y: 1216, dir: -1 });
  Object.assign(world.player, { x: 1000, y: 1210 });
  const skeleton = { x: 155, y: 1210, w: 34, h: 70, hp: 20, dir: 1, vx: 0, vy: 0, grounded: true, climbing: false, cooldown: 0, hit: 0 };
  world.skeletons.push(skeleton);
  world.update(.01);
  assert.equal(enemy.hp, 5);
  step(world, .55);
  assert.equal(skeleton.hp, 14);
  step(world, .6);
  assert.equal(enemy.hp, 2);
  step(world, 1.2);
  assert.equal(enemy.hp, 0);
});

test("summoned skeletons keep their distance while following and attacking", () => {
  const world = new World();
  world.loadLevel(2);
  world.enemies = [];
  Object.assign(world.player, { x: world.banner.x - 17, y: 1210 });
  world.coins = 6;
  for (let i = 0; i < 3; i++) {
    world.shopOpen = true;
    assert.equal(world.summonSkeleton(), true);
  }
  const assertSeparated = () => {
    for (let i = 0; i < world.skeletons.length; i++) {
      for (let j = i + 1; j < world.skeletons.length; j++) {
        const a = world.skeletons[i], b = world.skeletons[j];
        assert.ok(a.y + a.h <= b.y + b.h - 80 || b.y + b.h <= a.y + a.h - 80 || Math.abs(a.x - b.x) >= 134,
          `warriors overlap at ${a.x},${a.y} and ${b.x},${b.y}`);
      }
    }
  };
  assertSeparated();
  world.player.x += 500;
  for (let i = 0; i < 480; i++) {
    world.update(1 / 120);
    assertSeparated();
  }
  assert.ok(world.skeletons.every(s => s.x > world.banner.x));
  const enemy = new World().enemies[0];
  Object.assign(enemy, { x: world.player.x + 70, y: 1216, dir: 1, hp: 100 });
  world.enemies = [enemy];
  for (let i = 0; i < 240; i++) {
    world.update(1 / 120);
    assertSeparated();
  }
  assert.ok(enemy.hp < 100);
});

test("skeletons wait their turn on ladders without overlapping", () => {
  const world = new World();
  world.loadLevel(2);
  world.enemies = [];
  const warrior = x => ({ x, y: 1210, w: 34, h: 70, hp: 20, dir: 1, vx: 0, vy: 0, grounded: true, climbing: false, cooldown: 0, hit: 0 });
  world.skeletons.push(warrior(500), warrior(366));
  Object.assign(world.player, { x: 750, y: 970, vy: 0, grounded: true });
  for (let i = 0; i < 1200; i++) {
    world.update(1 / 120);
    const [a, b] = world.skeletons;
    assert.ok(a.y + a.h <= b.y + b.h - 80 || b.y + b.h <= a.y + a.h - 80 || Math.abs(a.x - b.x) >= 134);
  }
  assert.ok(world.skeletons.every(s => s.y + s.h === 1040), "both warriors reach the upper floor");
  Object.assign(world.player, { x: 400, y: 1210, vy: 0, grounded: true });
  for (let i = 0; i < 1200; i++) {
    world.update(1 / 120);
    const [a, b] = world.skeletons;
    assert.ok(a.y + a.h <= b.y + b.h - 80 || b.y + b.h <= a.y + a.h - 80 || Math.abs(a.x - b.x) >= 134);
  }
  assert.ok(world.skeletons.every(s => s.y + s.h === 1280), "both warriors return to the lower floor");
});

test("opposing skeletons clear a ladder without overlapping or jittering", () => {
  for (const dt of [1 / 120, .033]) {
    const world = isolated();
    const ladder = world.ladders[0];
    const warrior = (y, direction) => ({
      x: ladder.x - 17, y, w: 34, h: 70, hp: 20, dir: 1, vx: 0, vy: 0,
      grounded: false, climbing: true, climbLadder: ladder, climbDirection: direction,
      cooldown: 0, swing: 0, hit: 0,
    });
    const upper = warrior(1030, 1);
    const lower = warrior(1110, -1);
    world.skeletons = [upper, lower];
    Object.assign(world.player, { x: 400, y: 1210, vy: 0, grounded: true });
    let turns = 0;
    let direction = upper.dir;
    for (let t = 0; t < 12; t += dt) {
      world.update(dt);
      if (upper.dir !== direction) { turns++; direction = upper.dir; }
      assert.ok(Math.abs(upper.x - lower.x) >= 134 || Math.abs(upper.y - lower.y) >= 80 - 1e-8);
    }
    assert.ok(world.skeletons.every(s => s.grounded && s.y + s.h === ladder.bottom));
    assert.ok(turns <= 3, `upper skeleton changed direction ${turns} times`);
  }
});

test("a skeleton waits at the top while another climbs up", () => {
  const world = isolated();
  const ladder = world.ladders[0];
  const upper = { x: ladder.x - 17, y: ladder.top - 70, w: 34, h: 70, hp: 20, dir: 1, vx: 0, vy: 0, grounded: true, climbing: false, cooldown: 0, swing: 0, hit: 0 };
  const lower = { ...upper, y: 1120, grounded: false, climbing: true, climbLadder: ladder, climbDirection: -1 };
  world.skeletons = [upper, lower];
  Object.assign(world.player, { x: 400, y: 1210, vy: 0, grounded: true });
  world.update(1 / 120);
  assert.equal(upper.climbing, false);
  assert.ok(upper.x > ladder.x - 17);
  step(world, 10);
  assert.ok(world.skeletons.every(s => s.grounded && s.y + s.h === ladder.bottom));
});

test("a falling skeleton returns beside, not inside, another skeleton", () => {
  const world = new World();
  world.enemies = [];
  const warrior = (x, y) => ({ x, y, w: 34, h: 70, hp: 20, dir: 1, vx: 0, vy: 0, grounded: true, climbing: false, cooldown: 0, hit: 0 });
  const standing = warrior(world.checkpoint.x, world.checkpoint.y);
  const falling = warrior(110, world.height + 1);
  world.skeletons.push(standing, falling);
  world.updateSkeleton(falling, .01);
  assert.equal(falling.y, world.checkpoint.y);
  assert.ok(Math.abs(falling.x - standing.x) >= 134);
});

test("skeleton attacks have a slightly longer cooldown", () => {
  const world = new World();
  const enemy = world.enemies[0];
  world.enemies = [enemy];
  Object.assign(enemy, { x: 200, y: 1216, dir: 1, hp: 100 });
  Object.assign(world.player, { x: 1000, y: 1210 });
  world.skeletons.push({ x: 155, y: 1210, w: 34, h: 70, hp: 20, dir: 1, vx: 0, vy: 0, grounded: true, climbing: false, cooldown: 0, hit: 0 });
  world.update(.01);
  assert.equal(enemy.hp, 97);
  step(world, 1);
  assert.equal(enemy.hp, 97);
  step(world, .15);
  assert.equal(enemy.hp, 94);
});

test("skeletons follow across gaps and climb ladders in both directions", () => {
  const world = new World();
  world.loadLevel(2);
  world.enemies = [];
  const skeleton = { x: 700, y: 1210, w: 34, h: 70, hp: 20, dir: 1, vx: 0, vy: 0, grounded: true, climbing: false, cooldown: 0, hit: 0 };
  world.skeletons.push(skeleton);
  Object.assign(world.player, { x: 1200, y: 1210 });
  step(world, 3);
  assert.ok(skeleton.x > 1030, `skeleton did not cross gap: ${skeleton.x}`);
  Object.assign(skeleton, { x: 500, y: 1210, vx: 0, vy: 0, grounded: true });
  Object.assign(world.player, { x: 750, y: 970, vy: 0, grounded: true });
  step(world, 4);
  assert.equal(skeleton.y + skeleton.h, 1040);
  assert.ok(skeleton.x > 600);
  Object.assign(world.player, { x: 500, y: 1210, vy: 0, grounded: true });
  step(world, 4);
  assert.equal(skeleton.y + skeleton.h, 1280);
});

test("skeletons jump when following a player who is still airborne over a gap", () => {
  const world = new World();
  world.loadLevel(2);
  world.enemies = [];
  const skeleton = { x: 790, y: 1210, w: 34, h: 70, hp: 20, dir: 1, vx: 0, vy: 0, grounded: true, climbing: false, cooldown: 0, hit: 0 };
  world.skeletons.push(skeleton);
  Object.assign(world.player, { x: 920, y: 1020, vx: 0, vy: 0, grounded: false });
  for (let i = 0; i < 36; i++) world.updateSkeleton(skeleton, 1 / 120);
  assert.ok(skeleton.y < 1210);
  for (let i = 0; i < 120 && !skeleton.grounded; i++) world.updateSkeleton(skeleton, 1 / 120);
  assert.ok(skeleton.x + skeleton.w > 1030);
  assert.equal(skeleton.y + skeleton.h, 1280);
});

test("a summoned skeleton follows past the banner in both directions", () => {
  const world = new World();
  world.loadLevel(2);
  world.enemies = [];
  Object.assign(world.player, { x: world.banner.x - 17, y: 1210 });
  world.coins = 2;
  world.shopOpen = true;
  assert.equal(world.summonSkeleton(), true);
  const skeleton = world.skeletons[0];
  world.player.x = world.banner.x + 400;
  step(world, 3);
  assert.ok(skeleton.x > world.banner.x + 250, `skeleton stopped at ${skeleton.x}`);
  world.player.x = world.banner.x - 400;
  step(world, 4);
  assert.ok(skeleton.x < world.banner.x - 250, `skeleton stopped at ${skeleton.x}`);
});

test("skeletons follow onto raised platforms and back down at normal frame rates", () => {
  for (const [skeletonX, playerX, platformY, lowerX] of [[100, 200, 1145, 400], [2680, 2800, 1150, 2650]]) {
    const world = new World();
    world.loadLevel(2);
    world.enemies = [];
    const skeleton = { x: skeletonX, y: 1210, w: 34, h: 70, hp: 20, dir: 1, vx: 0, vy: 0, grounded: true, climbing: false, cooldown: 0, hit: 0 };
    world.skeletons.push(skeleton);
    Object.assign(world.player, { x: playerX, y: platformY - 70, vy: 0, grounded: true });
    for (let i = 0; i < 80; i++) world.update(.033);
    assert.equal(skeleton.y + skeleton.h, platformY);
    Object.assign(world.player, { x: lowerX, y: 1210, vy: 0, grounded: true });
    for (let i = 0; i < 100; i++) world.update(.033);
    assert.equal(skeleton.y + skeleton.h, 1280);
    assert.ok(Math.abs(skeleton.x - lowerX) < 100);
  }
});

test("skeletons follow players down high drops", () => {
  for (const dt of [1 / 120, .033]) {
    const world = isolated();
    world.platforms = [{ x: 0, y: 800, w: 500 }, { x: 0, y: 1280, w: 800 }];
    world.ladders = [];
    const skeleton = { x: 430, y: 730, w: 34, h: 70, hp: 20, dir: 1, vx: 0, vy: 0, grounded: true, climbing: false, cooldown: 0, hit: 0 };
    world.skeletons.push(skeleton);
    Object.assign(world.player, { x: 580, y: 1210, vy: 0, grounded: true });
    for (let t = 0; t < 3; t += dt) world.update(dt);
    assert.equal(skeleton.y + skeleton.h, 1280);
    assert.ok(skeleton.x > 500, `warrior did not leave the upper platform: ${skeleton.x}`);
  }
});

test("a skeleton jumps through a platform from below and lands on top", () => {
  for (const dt of [1 / 120, .033]) {
    const world = isolated();
    const skeleton = { x: 180, y: 1210, w: 34, h: 70, hp: 20, dir: 1, vx: 0, vy: 0, grounded: true, climbing: false, cooldown: 0, swing: 0, hit: 0 };
    world.skeletons.push(skeleton);
    Object.assign(world.player, { x: 200, y: 1075, vy: 0, grounded: true });
    let crossedUpward = false;
    for (let t = 0; t < 2; t += dt) {
      const feet = skeleton.y + skeleton.h;
      world.update(dt);
      if (feet > 1145 && skeleton.y + skeleton.h <= 1145 && skeleton.vy < 0) crossedUpward = true;
    }
    assert.ok(crossedUpward);
    assert.equal(skeleton.y + skeleton.h, 1145);
    assert.equal(skeleton.grounded, true);
  }
});

test("the complete second-level route reaches the next level", () => {
  const world = new World({ random: () => 1 });
  world.loadLevel(2);
  for (const enemy of world.enemies) world.damageEnemy(enemy, 8);
  const walkTo = target => {
    let frames = 0;
    while (Math.abs(world.player.x - target) > 4 && world.level === 2 && world.state === "playing" && frames++ < 4000) {
      world.update(1 / 120, input([world.player.x < target ? "KeyD" : "KeyA"]));
    }
    assert.ok(frames < 4000, `Could not reach ${target}`);
  };
  walkTo(573);
  step(world, 1.4, ["KeyW"]);
  walkTo(1280);
  world.update(1 / 120, input(["KeyD"], ["KeyW"]));
  walkTo(1763);
  step(world, 1.4, ["KeyW"]);
  walkTo(1043);
  step(world, 1.4, ["KeyW"]);
  walkTo(1420);
  world.update(1 / 120, input(["KeyD"], ["KeyW"]));
  walkTo(2313);
  step(world, 1.4, ["KeyW"]);
  walkTo(world.exit.x);
  assert.equal(world.level, 3);
  assert.equal(world.state, "playing");
  assert.equal(world.player.hp, 15);
});

test("clearing level two awards a coin and continues the run", () => {
  const world = new World({ random: () => 1 });
  world.loadLevel(2);
  world.coins = 3;
  for (const enemy of world.enemies) world.damageEnemy(enemy, 8);
  Object.assign(world.player, { x: world.exit.x, y: world.exit.y - 70 });
  world.update(.01);
  assert.equal(world.level, 3);
  assert.equal(world.state, "playing");
  assert.equal(world.coins, 4);
});

test("levels keep growing and remain playable beyond level two", () => {
  const world = new World({ seed: 12345 });
  let previousWidth = 0;
  let previousEnemies = 0;
  for (let level = 1; level <= 5; level++) {
    assert.ok(world.width > previousWidth);
    assert.ok(world.enemies.length > previousEnemies);
    previousWidth = world.width;
    previousEnemies = world.enemies.length;
    for (const enemy of world.enemies) world.damageEnemy(enemy, enemy.hp);
    Object.assign(world.player, { x: world.exit.x, y: world.exit.y - world.player.h });
    world.update(.01);
    assert.equal(world.level, level + 1);
    assert.equal(world.state, "playing");
  }
});

test("generated levels have different terrain for different seeds", () => {
  const first = new World({ seed: 1 });
  const second = new World({ seed: 2 });
  const repeat = new World({ seed: 1 });
  assert.notDeepEqual(first.platforms, second.platforms);
  assert.deepEqual(first.platforms, repeat.platforms);
  assert.notDeepEqual(first.enemies.slice(1).map(({ x, y }) => [x, y]),
    second.enemies.slice(1).map(({ x, y }) => [x, y]));
  first.loadLevel(2);
  second.loadLevel(2);
  assert.notDeepEqual(first.platforms, second.platforms);
  assert.equal(first.enemies.length, 16);
  assert.equal(first.enemies.filter(enemy => enemy.type === "boor").length, 5);
});
