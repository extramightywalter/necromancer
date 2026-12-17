import { World, WIDTH, HEIGHT, PLAYER_HEALTH, BOLT_COOLDOWN, WARRIOR_HEALTH } from "./engine.js";
import { createCharacterAnimator } from "./animation.js";

const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const characters = createCharacterAnimator(() => document.createElement("canvas"));
const ui = Object.fromEntries(["health", "health-fill", "souls", "coins", "bolt-status", "bolt-fill", "objective-progress", "objective-icon", "floor-label", "game-status", "overlay", "overlay-kicker", "overlay-title", "overlay-description", "overlay-hint", "play-button", "pause-button", "restart-button", "toast", "shop", "summon-button", "summon-archer-button", "shop-close", "shop-message"].map(id => [id, document.getElementById(id)]));
const sprite = new Image();
sprite.src = "assets/necromancer.png";
sprite.onerror = () => notify("Player artwork could not load. Using the spirit form.");
const enemySprite = new Image();
enemySprite.onerror = () => notify("Enemy artwork could not load. Using the warden form.");
enemySprite.src = "assets/claw-arm.png";
function loadSprite(path, name) {
  const image = new Image();
  image.onerror = () => notify(`${name} artwork could not load.`);
  image.src = path;
  return image;
}
const boorSprite = loadSprite("assets/boor%20runt.png", "Boor runt");
const acidLeachSprite = loadSprite("assets/acid%20leach..png", "Acid Leach");
const warriorSprite = loadSprite("assets/warrior.png", "Skeleton");
const archerSprite = loadSprite("assets/archer..png", "Archer");
const bannerSprite = loadSprite("assets/banner.png", "Banner");
let world = new World();
let mode = "ready";
let camera = { x: 0, y: HEIGHT - 720 };
let last = 0;
let toastUntil = 0;
const held = new Set();
const pressed = new Set();
const input = { held, pressed };
const gameKeys = new Set(["KeyA", "KeyD", "KeyW", "KeyS", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", "KeyE", "KeyF", "Escape", "KeyP", "KeyR", "Enter"]);
const lanterns = [[340,1170],[1230,1170],[1940,1170],[2690,1170],[420,930],[1600,930],[2450,930],[330,690],[1180,690],[2310,690],[720,450],[1840,450],[2640,450],[2050,210],[2860,210]];
const windows = [[190,1000],[990,1000],[1820,1000],[2670,1000],[570,520],[1390,520],[2210,520],[2820,520],[1950,60],[2690,60]];

function random(seed) {
  let value = seed;
  return () => { value = (value * 1664525 + 1013904223) >>> 0; return value / 4294967296; };
}
const rng = random(367);
const masonry = document.createElement("canvas");
masonry.width = WIDTH * 2;
masonry.height = HEIGHT;
const wall = masonry.getContext("2d");
wall.fillStyle = "#1c2724";
wall.fillRect(0, 0, masonry.width, HEIGHT);
for (let row = 0; row < 31; row++) {
  for (let col = -1; col < Math.ceil(masonry.width / 104); col++) {
    const x = col * 104 + (row % 2) * 52;
    const y = row * 49;
    const light = 12 + Math.floor(rng() * 7);
    wall.fillStyle = `hsl(${135 + rng() * 22} 12% ${light}%)`;
    wall.fillRect(x + 2, y + 2, 100, 45);
    wall.strokeStyle = "#74816b14";
    wall.strokeRect(x + 3, y + 3, 98, 43);
    if (rng() > .68) {
      wall.strokeStyle = "#091511aa";
      wall.beginPath(); wall.moveTo(x + 28, y + 3); wall.lineTo(x + 37, y + 17); wall.lineTo(x + 31, y + 28); wall.lineTo(x + 42, y + 46); wall.stroke();
    }
    if (rng() > .7) {
      wall.fillStyle = "#52684220";
      wall.fillRect(x + rng() * 70, y + 38, 15 + rng() * 40, 8);
    }
  }
}
for (let x = 70; x < masonry.width; x += 640) {
  const gradient = wall.createLinearGradient(x, 0, x + 64, 0);
  gradient.addColorStop(0, "#0b151acc"); gradient.addColorStop(.4, "#3a4536"); gradient.addColorStop(1, "#101c18");
  wall.fillStyle = gradient; wall.fillRect(x, 0, 58, HEIGHT);
  for (let y = 0; y < HEIGHT; y += 180) {
    wall.fillStyle = "#091510"; wall.fillRect(x - 5, y, 68, 8);
    wall.fillStyle = "#64725255"; wall.fillRect(x - 5, y + 8, 68, 3);
  }
}

function rect(x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }
function glow(x, y, radius, color) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color); gradient.addColorStop(1, "transparent");
  ctx.fillStyle = gradient; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}
function arch(x, y, w, h) {
  ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x, y + w / 2);
  ctx.quadraticCurveTo(x + w / 2, y - w / 2, x + w, y + w / 2);
  ctx.lineTo(x + w, y + h); ctx.closePath();
}
function drawWindow(x, y) {
  ctx.save();
  arch(x - 9, y - 9, 118, 195); ctx.fillStyle = "#111d19"; ctx.fill(); ctx.strokeStyle = "#53614a"; ctx.lineWidth = 6; ctx.stroke();
  arch(x, y, 100, 180); ctx.clip();
  const g = ctx.createLinearGradient(x, y, x + 100, y + 180);
  g.addColorStop(0, "#94ada2"); g.addColorStop(.5, "#4a716a"); g.addColorStop(1, "#1c3e3c"); ctx.fillStyle = g; ctx.fillRect(x, y, 100, 180);
  glow(x + 52, y + 40, 52, "#c6d9ba55");
  ctx.strokeStyle = "#172d2a"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x + 10, y + 190); ctx.lineTo(x + 28, y + 90); ctx.lineTo(x + 9, y + 49); ctx.moveTo(x + 26, y + 100); ctx.lineTo(x + 62, y + 60); ctx.stroke();
  rect(x + 46, y, 7, 180, "#172821"); rect(x, y + 68, 100, 7, "#172821"); rect(x, y + 125, 100, 6, "#172821");
  ctx.restore(); rect(x - 14, y + 180, 128, 12, "#45513f");
  glow(x + 50, y + 135, 170, "#95c5ac0e");
}
function drawPlatform(f) {
  const deep = f.y === 1280 ? 190 : 35;
  rect(f.x, f.y, f.w, deep, "#101912");
  for (let x = f.x; x < f.x + f.w; x += 51) {
    const w = Math.min(49, f.x + f.w - x);
    rect(x, f.y + 5, w, 24, "#3b4335");
    rect(x + 2, f.y + 7, Math.max(0,w - 4), 2, "#77816a55");
    if (x % 3 < 1) { rect(x + 19, f.y + 7, 2, 14, "#121e15"); rect(x + 17, f.y + 18, 8, 2, "#121e15"); }
  }
  rect(f.x - 3, f.y, f.w + 6, 6, "#778062");
  rect(f.x, f.y + 6, f.w, 3, "#a3ad7344");
  for (let x = f.x + 5; x < f.x + f.w; x += 17) {
    const h = 2 + Math.sin(x * 13) * 3;
    rect(x, f.y - h, 5, h, "#54683d");
    if (Math.sin(x) > .3) rect(x + 2, f.y + 27, 3, 10 + Math.sin(x) * 8, "#3e5637");
  }
}
function drawChest(chest) {
  glow(chest.x, chest.y - 17, 43, "#e7c96a33");
  rect(chest.x - 20, chest.y - 27, 40, 24, "#59442a");
  rect(chest.x - 18, chest.y - 25, 36, 7, "#977347");
  rect(chest.x - 22, chest.y - 19, 44, 16, "#745633");
  rect(chest.x - 20, chest.y - 17, 40, 11, "#8b673a");
  rect(chest.x - 3, chest.y - 24, 6, 19, "#d4b75e");
  rect(chest.x - 22, chest.y - 19, 44, 3, "#c2a454");
  rect(chest.x - 3, chest.y - 12, 6, 7, "#e6ce78");
}
function drawLadder(l) {
  rect(l.x - 22, l.top, 6, l.bottom - l.top, "#111b14");
  rect(l.x + 16, l.top, 6, l.bottom - l.top, "#111b14");
  rect(l.x - 20, l.top, 3, l.bottom - l.top, "#8d7951");
  rect(l.x + 17, l.top, 3, l.bottom - l.top, "#8d7951");
  for (let y = l.top + 10; y < l.bottom; y += 23) {
    rect(l.x - 20, y, 40, 5, "#756443"); rect(l.x - 20, y, 40, 1, "#b09c6a");
  }
}
function drawEnemy(e, t) {
  if (e.hp <= 0) return;
  ctx.save(); ctx.translate(e.x + 17, e.y + 32); ctx.scale(e.dir, 1);
  const sway = Math.sin(t * (e.mode === "chase" || e.mode === "charge" ? 10 : 4) + e.id) * 3;
  const artwork = e.type === "boor" ? boorSprite : e.type === "leach" ? acidLeachSprite : enemySprite;
  glow(0, 0, 65, e.windup > 0 || e.mode === "charge" ? "#df6c4930" : "#b5d7a80b");
  if (artwork.complete && artwork.naturalWidth) {
    ctx.save();
    ctx.filter = e.hit > 0 ? "brightness(2)" : "none";
    ctx.shadowColor = "#bccb9270";
    ctx.shadowBlur = 3;
    if (e.type === "leach") {
      ctx.scale(-1, 1);
      ctx.drawImage(artwork, -25, -32, 50, 64);
    } else {
      ctx.translate(0, 32);
      ctx.scale(-1, 1);
      characters.draw(ctx, artwork, e.type, e.animation);
    }
    ctx.restore();
  } else {
    ctx.fillStyle = e.hit > 0 ? "#becd9e" : "#352c2a";
    ctx.beginPath(); ctx.moveTo(-17, 26); ctx.lineTo(-14, -17); ctx.quadraticCurveTo(0, -49, 16, -18); ctx.lineTo(20, 28); ctx.lineTo(8, 22); ctx.lineTo(0, 31); ctx.lineTo(-7, 24); ctx.fill();
    ctx.fillStyle = "#141c17"; ctx.beginPath(); ctx.ellipse(2, -15, 11, 16, 0, 0, Math.PI * 2); ctx.fill();
    rect(-4, -19, 15, 13, "#a3a485"); rect(0, -17, 4, 3, "#cf835e"); rect(8, -17, 3, 3, "#cf835e"); rect(2, -8, 7, 3, "#33382a");
    rect(-5, 0, 4, 22, "#807f65"); rect(-12, 4, 19, 3, "#6a7058"); rect(-11, 12, 17, 3, "#6a7058");
    rect(-9, 27, 4, 8 + sway, "#8f9276"); rect(8, 26, 4, 9 - sway, "#8f9276");
    ctx.strokeStyle = e.windup > 0 ? "#e1b78b" : "#9b9d7e"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(e.windup > 0 ? 25 : 19, e.windup > 0 ? -23 : 12); ctx.lineTo(e.windup > 0 ? 38 : 28, e.windup > 0 ? -18 : 6); ctx.stroke();
  }
  if (e.windup > 0) {
    ctx.strokeStyle = `rgba(228,155,100,${.4 + Math.sin(t * 25) * .3})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(10, -5, 46, -.9, .8); ctx.stroke();
  }
  ctx.restore();
  const maxHealth = e.type === "leach" ? 6 : 8;
  if (e.hp < maxHealth) { rect(e.x - 3, e.y - 14, 42, 3, "#141c15"); rect(e.x - 3, e.y - 14, 42 * e.hp / maxHealth, 3, e.type === "leach" ? "#95d782" : "#ba9d79"); }
}
function drawSkeleton(s) {
  const archer = s.type === "archer";
  const artwork = archer ? archerSprite : warriorSprite;
  const hasArtwork = artwork.complete && artwork.naturalWidth;
  ctx.save();
  ctx.translate(s.x + s.w / 2, s.y + s.h);
  ctx.scale(s.dir, 1);
  glow(0, -55, 110, "#a9e3ca20");
  const scale = archer ? 1 : 1.7;
  ctx.scale(scale, scale);
  if (hasArtwork) {
    ctx.filter = s.hit > 0 ? "brightness(2)" : "none";
    characters.draw(ctx, artwork, archer ? "archer" : "warrior", s.animation);
  } else {
    rect(-14, -49, 28, 49, "#b8c5a5");
    rect(-8, -43, 16, 8, "#26352b");
  }
  ctx.restore();
  const healthY = s.y + s.h - (hasArtwork ? 88 : 92);
  const maxHealth = archer ? 5 : WARRIOR_HEALTH;
  if (s.hp < maxHealth) { rect(s.x - 3, healthY, 42, 3, "#141c15"); rect(s.x - 3, healthY, 42 * s.hp / maxHealth, 3, "#a9e3ca"); }
}
function drawPlayer(p, t) {
  ctx.save(); ctx.translate(p.x + p.w / 2, p.y + p.h);
  if (p.invulnerable > 0 && Math.floor(t * 18) % 2) ctx.globalAlpha = .35;
  glow(0, -38, 90, "#b4e17c16");
  ctx.scale(p.dir, 1);
  if (sprite.complete && sprite.naturalWidth) characters.draw(ctx, sprite, "necromancer", p.animation);
  else {
    ctx.fillStyle = "#0b0e0c"; ctx.beginPath(); ctx.moveTo(-24,0); ctx.lineTo(-18,-53); ctx.quadraticCurveTo(0,-95,18,-53); ctx.lineTo(24,0); ctx.fill();
    rect(-8,-70,18,19,"#e3e5ce"); rect(-3,-65,4,5,"#101a14"); rect(5,-65,4,5,"#101a14");
    rect(23,-78,4,77,"#75602d");
  }
  if (p.animation?.state !== "attack") {
    glow(27, -65, 26, "#c1ef8566"); rect(25, -69, 4, 7, "#d6f4a8");
  }
  if (p.swing > 0) {
    const progress = 1 - p.swing / .22;
    ctx.strokeStyle = `rgba(210,240,172,${1 - progress})`; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(15, -39, 82, 45, 0, -.9 + progress, 1.3 + progress); ctx.stroke();
  }
  ctx.restore();
}
function draw(t) {
  ctx.clearRect(0, 0, 1280, 720);
  const p = world.player;
  const targetX = Math.max(0, Math.min(world.width - 1280, p.x - 470));
  const targetY = Math.max(0, Math.min(HEIGHT - 720, p.y - 370));
  camera.x += (targetX - camera.x) * .09;
  camera.y += (targetY - camera.y) * .09;
  ctx.save(); ctx.translate(-Math.round(camera.x), -Math.round(camera.y));
  for (let x = 0; x < world.width; x += masonry.width) ctx.drawImage(masonry, x, 0);
  for (let offset = 0; offset < world.width; offset += WIDTH) {
    for (const [x,y] of windows) drawWindow(x + offset,y);
  }
  const exit = world.exit;
  const unlocked = world.souls === world.enemies.length;
  // The door's stone surround stays visible even while its seal is locked.
  arch(exit.x - 55, exit.y - 160, 110, 160); ctx.fillStyle = "#0a110e"; ctx.fill(); ctx.lineWidth = 11; ctx.strokeStyle = "#54604b"; ctx.stroke();
  glow(exit.x, exit.y - 65, 135, unlocked ? "#bbf4a43d" : "#99bbaa10");
  arch(exit.x - 43, exit.y - 144, 86, 144);
  ctx.fillStyle = unlocked ? "#89bf7b55" : "#1d2c24"; ctx.fill();
  rect(exit.x - 2, exit.y - 132, 4, 130, "#c6d7a833");
  ctx.fillStyle = "#b5c29a"; ctx.font = "24px Georgia"; ctx.textAlign = "center"; ctx.fillText(unlocked ? "✧" : "◇", exit.x, exit.y - 65);
  for (const l of world.ladders) drawLadder(l);
  for (const f of world.platforms) drawPlatform(f);
  for (const chest of world.chests) drawChest(chest);
  if (world.banner) {
    const b = world.banner;
    if (bannerSprite.complete && bannerSprite.naturalWidth) ctx.drawImage(bannerSprite, b.x - 65, b.y - 145, 130, 145);
    else { rect(b.x - 4, b.y - 130, 8, 130, "#9d8b63"); rect(b.x, b.y - 130, 65, 80, "#694849"); }
    if (world.nearBanner()) {
      ctx.fillStyle = "#e3e3d4"; ctx.font = "16px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("E · SUMMON", b.x, b.y - 155);
    }
  }
  for (let offset = 0; offset < world.width; offset += WIDTH) for (const [baseX,y] of lanterns) {
    const x = baseX + offset;
    const flicker = 1 + Math.sin(t * 7 + x) * .06;
    rect(x - 3, y, 6, 31, "#171b13"); rect(x - 8, y + 21, 17, 6, "#697052");
    glow(x, y - 5, 113 * flicker, "#d5b06820"); glow(x, y - 5, 28, "#f7c67a5f");
    ctx.fillStyle = "#d9b77d"; ctx.beginPath(); ctx.ellipse(x, y - 4, 5, 12 * flicker, .1, 0, Math.PI * 2); ctx.fill();
    rect(x - 1, y - 7, 3, 9, "#fff1bd");
  }
  for (let i = 0; i < 35; i++) {
    const x = (i * 197 + t * (5 + i % 4)) % world.width;
    const y = (i * 127 + Math.sin(t * .5 + i) * 18) % 1300;
    ctx.globalAlpha = .15 + (Math.sin(t + i) + 1) * .12;
    rect(x, y, 2, 2, "#d6ecc0");
  }
  ctx.globalAlpha = 1;
  for (const e of world.enemies) drawEnemy(e, t);
  for (const s of world.skeletons) drawSkeleton(s);
  drawPlayer(p, t);
  for (const coin of world.drops) {
    glow(coin.x, coin.y, 30, "#e7c96a55");
    ctx.fillStyle = "#f3d37a"; ctx.beginPath(); ctx.arc(coin.x, coin.y, 7, 0, Math.PI * 2); ctx.fill();
  }
  for (const b of world.bolts) {
    glow(b.x,b.y,40,"#b7f57877");
    ctx.strokeStyle = "#a9de7a"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(b.x - Math.sign(b.vx) * 33,b.y); ctx.lineTo(b.x,b.y); ctx.stroke();
    ctx.fillStyle = "#e9ffd3"; ctx.beginPath(); ctx.ellipse(b.x,b.y,9,5,0,0,Math.PI*2); ctx.fill();
  }
  for (const arrow of world.arrows) {
    const direction = Math.sign(arrow.vx);
    ctx.strokeStyle = "#d1b987"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(arrow.x - direction * 28, arrow.y); ctx.lineTo(arrow.x, arrow.y); ctx.stroke();
    ctx.fillStyle = "#e3e3d4"; ctx.beginPath(); ctx.moveTo(arrow.x + direction * 6, arrow.y);
    ctx.lineTo(arrow.x - direction * 2, arrow.y - 4); ctx.lineTo(arrow.x - direction * 2, arrow.y + 4); ctx.closePath(); ctx.fill();
  }
  for (const projectile of world.acidProjectiles) {
    glow(projectile.x, projectile.y, 22, "#9ee35b88");
    ctx.fillStyle = "#b8ec68"; ctx.beginPath(); ctx.ellipse(projectile.x, projectile.y, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e5ff9d"; ctx.beginPath(); ctx.arc(projectile.x, projectile.y, 2, 0, Math.PI * 2); ctx.fill();
  }
  for (const particle of world.particles) { ctx.globalAlpha = Math.min(1,particle.life * 2); rect(particle.x,particle.y,3,3,particle.color); }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 7; i++) {
    const x = camera.x - 100 + ((i * 253 + t * 9) % 1600);
    glow(x, 1240 + Math.sin(t * .3 + i) * 35, 205, "#a3c4a70b");
  }
  ctx.restore();
  const vignette = ctx.createRadialGradient(640,350,170,640,350,750);
  vignette.addColorStop(0,"transparent"); vignette.addColorStop(1,"#020a08bd"); ctx.fillStyle = vignette; ctx.fillRect(0,0,1280,720);
  const shade = ctx.createLinearGradient(0,0,0,720); shade.addColorStop(0,"#07110b66"); shade.addColorStop(.3,"transparent"); shade.addColorStop(.8,"transparent"); shade.addColorStop(1,"#07110b99"); ctx.fillStyle = shade; ctx.fillRect(0,0,1280,720);
}

function notify(message) {
  ui.toast.textContent = message;
  ui.toast.classList.add("visible");
  toastUntil = performance.now() + 3000;
}
function overlay(kicker, title, description, button) {
  ui["overlay-kicker"].textContent = kicker;
  ui["overlay-title"].textContent = title;
  ui["overlay-description"].textContent = description;
  ui["play-button"].textContent = button;
  ui["overlay-hint"].textContent = "THE HOUSE WILL BE WAITING.";
  ui.overlay.hidden = false;
}
function start(level) {
  if (mode !== "paused" || level !== undefined) {
    world = new World();
    if (level !== undefined && level !== 1) world.loadLevel(level);
    camera = { x: 0, y: HEIGHT - 720 };
    toastUntil = 0;
    ui.toast.textContent = "";
    ui.toast.classList.remove("visible");
  }
  mode = "playing";
  ui.shop.hidden = true;
  held.clear(); pressed.clear();
  ui.overlay.hidden = true;
  ui["pause-button"].disabled = false;
  ui["pause-button"].setAttribute("aria-label", "Pause game");
  ui["pause-button"].innerHTML = "Ⅱ <span>PAUSE</span>";
  canvas.focus({ preventScroll: true });
}
function pause() {
  if (mode === "playing") {
    if (world.shopOpen) closeShop();
    mode = "paused"; held.clear(); pressed.clear();
    overlay("A MOMENT IN THE SHADOWS", "Hold your breath.", "Even the restless dead can wait.", "RESUME YOUR JOURNEY →");
    ui["pause-button"].innerHTML = "▷ <span>RESUME</span>";
    ui["pause-button"].setAttribute("aria-label", "Resume game");
  } else if (mode === "paused") start();
}
ui["play-button"].addEventListener("click", () => start());
ui["pause-button"].addEventListener("click", pause);
ui["restart-button"].addEventListener("click", () => { mode = "ready"; start(); });
function closeShop() {
  world.shopOpen = false;
  ui.shop.hidden = true;
  ui["shop-message"].textContent = "";
  held.clear(); pressed.clear();
  canvas.focus({ preventScroll: true });
}
ui["shop-close"].addEventListener("click", closeShop);
ui["summon-button"].addEventListener("click", () => {
  if (world.summonSkeleton()) closeShop();
  else ui["shop-message"].textContent = world.events.at(-1);
});
ui["summon-archer-button"].addEventListener("click", () => {
  if (world.summonArcher()) closeShop();
  else ui["shop-message"].textContent = world.events.at(-1);
});
document.addEventListener("keydown", event => {
  const levelKey = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
  if (levelKey) {
    event.preventDefault();
    if (!event.repeat && mode !== "ready") start(Number(levelKey[1]));
    return;
  }
  if (world.shopOpen && (event.code === "Escape" || event.code === "KeyE")) {
    event.preventDefault(); closeShop(); return;
  }
  if (world.shopOpen) return;
  if (!gameKeys.has(event.code) || event.target instanceof HTMLButtonElement) return;
  event.preventDefault();
  if (event.repeat) return;
  if (event.code === "Escape" || event.code === "KeyP") { pause(); return; }
  if (event.code === "KeyR") { mode = "ready"; start(); return; }
  if (event.code === "Enter" && mode !== "playing") { start(); return; }
  held.add(event.code); pressed.add(event.code);
});
document.addEventListener("keyup", event => held.delete(event.code));
window.addEventListener("blur", () => { if (mode === "playing") pause(); held.clear(); pressed.clear(); });
document.addEventListener("visibilitychange", () => { if (document.hidden && mode === "playing") pause(); });
for (const button of document.querySelectorAll("[data-key]")) {
  button.addEventListener("pointerdown", event => {
    event.preventDefault(); button.setPointerCapture(event.pointerId);
    held.add(button.dataset.key); pressed.add(button.dataset.key);
  });
  const release = () => held.delete(button.dataset.key);
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
}

function updateUI() {
  const p = world.player;
  ui.health.innerHTML = `${p.hp} <small>/ ${PLAYER_HEALTH}</small>`;
  ui["health-fill"].style.width = `${p.hp / PLAYER_HEALTH * 100}%`;
  ui.souls.innerHTML = `${world.souls} <small>/ ${world.enemies.length}</small>`;
  ui.coins.textContent = `${world.coins} ${world.coins === 1 ? "COIN" : "COINS"}`;
  ui["objective-progress"].textContent = `Level ${world.level} · ${world.souls} of ${world.enemies.length} souls set free`;
  ui["objective-icon"].textContent = world.souls === world.enemies.length ? "✧" : "◇";
  ui["bolt-status"].textContent = p.bolt > 0 ? `RECHARGING · ${p.bolt.toFixed(1)}s` : "READY · 3 DAMAGE";
  ui["bolt-fill"].style.width = `${(1 - p.bolt / BOLT_COOLDOWN) * 100}%`;
  ui["floor-label"].textContent = p.y > 1050 ? "THE LOWER HALLS" : p.y > 800 ? "THE FORGOTTEN GALLERY" : p.y > 560 ? "THE SILENT CHAMBERS" : p.y > 320 ? "THE WATCHER'S LOFT" : "THE SEALED SANCTUM";
  ui["game-status"].textContent = { ready: "AWAITING YOUR ARRIVAL", playing: "THE HOUSE IS LISTENING", paused: "LINGERING IN THE SHADOWS", dead: "CLAIMED BY THE HOLLOW", won: "THE HOUSE IS AT PEACE" }[mode];
}
function frame(now) {
  const dt = Math.min((now - last) / 1000, .033);
  last = now;
  if (mode === "playing") {
    world.update(dt,input);
    pressed.clear();
    if (world.shopOpen && ui.shop.hidden) {
      held.clear();
      ui.shop.hidden = false;
      ui["summon-button"].focus({ preventScroll: true });
    }
    for (const event of world.events.splice(0)) notify(event);
    if (world.state === "dead") {
      mode = "dead"; ui["pause-button"].disabled = true;
      overlay("THE DARKNESS TAKES ITS DUE", "Not all souls escape.", `You released ${world.souls} of ${world.enemies.length} souls in level ${world.level}. The manor offers you another chance.`, "RISE AGAIN →");
    }
  }
  if (now > toastUntil) ui.toast.classList.remove("visible");
  draw(mode === "playing" ? world.time : world.time + (mode === "ready" ? now / 2000 : 0));
  updateUI();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
