import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { World, WIDTH, HEIGHT, PLAYER_HEALTH, BOLT_COOLDOWN, WARRIOR_HEALTH } from "../src/engine.js";

for (const artworkLoaded of [false, true]) for (const kind of ["skeleton", "archer"]) {
  test(`buying an ally (${kind}) keeps rendering and movement running (${artworkLoaded ? "artwork" : "fallback"})`, () => {
    const handlers = new Map();
    const drawnImages = [];
    const scales = [];
    const context = new Proxy({}, {
      get: (_, key) => key === "drawImage" ? (...args) => drawnImages.push(args) :
        key === "scale" ? (...values) => scales.push(values) :
        key.startsWith("create") ? () => ({ addColorStop() {} }) : () => {},
    });
    class Element {
      hidden = true;
      classList = { add() {}, remove() {} };
      addEventListener(event, handler) { handlers.set(`${this.id}:${event}`, handler); }
      setAttribute() {}
      focus() {}
      getContext() { return context; }
      style = {};
      constructor(id) { this.id = id; }
    }
    const elements = new Map();
    const element = id => {
      if (!elements.has(id)) elements.set(id, new Element(id));
      return elements.get(id);
    };
    let world;
    class BannerWorld extends World {
      constructor() {
        super();
        this.loadLevel(2);
        this.enemies = [];
        this.coins = 2;
        Object.assign(this.player, { x: this.banner.x - 17, y: this.banner.y - 70 });
        world = this;
      }
    }
    let nextFrame;
    const source = readFileSync(new URL("../src/game.js", import.meta.url), "utf8");
    vm.runInNewContext(source.replace(/^import .*;\n/gm, ""), {
      World: BannerWorld, WIDTH, HEIGHT, PLAYER_HEALTH, BOLT_COOLDOWN, WARRIOR_HEALTH,
      createCharacterAnimator: () => ({
        draw(context, image, kind) {
          const height = kind === "warrior" ? 282 : 280;
          context.drawImage(image, 0, kind === "warrior" ? -height * 200 / 280 : -261, 200, height);
        },
      }),
      document: {
        querySelector: () => element("game"),
        querySelectorAll: () => [],
        getElementById: element,
        createElement: () => new Element("masonry"),
        addEventListener: (event, handler) => handlers.set(`document:${event}`, handler),
      },
      window: { addEventListener() {} },
      HTMLButtonElement: Element,
      Image: class { complete = artworkLoaded; naturalWidth = artworkLoaded ? 100 : 0; },
      performance: { now: () => 0 },
      requestAnimationFrame: callback => { nextFrame = callback; },
    });
    const frame = now => {
      const callback = nextFrame;
      nextFrame = null;
      callback(now);
      assert.equal(typeof nextFrame, "function", "the next animation frame must be scheduled");
    };
    const key = code => handlers.get("document:keydown")({
      code, target: {}, repeat: false, preventDefault() {},
    });
    handlers.get("play-button:click")({});
    key("KeyE");
    frame(16);
    assert.equal(element("shop").hidden, false);
    handlers.get(`${kind === "archer" ? "summon-archer-button" : "summon-button"}:click`)();
    assert.equal(element("shop").hidden, true);
    assert.equal(world.shopOpen, false);
    assert.equal(world.coins, 0);
    const skeleton = world.skeletons[0];
    assert.equal(skeleton.hp, kind === "archer" ? 5 : 20);
    assert.equal(skeleton.x, world.player.x - 42);
    const startX = world.player.x;
    const skeletonStartX = skeleton.x;
    key("KeyD");
    for (let now = 32; now <= 1032; now += 16) frame(now);
    assert.ok(world.player.x > startX + 250, "the player can leave the banner");
    assert.ok(skeleton.x > skeletonStartX + 180, "the purchased skeleton follows");
    assert.ok(scales.some(([x, y]) => x === (kind === "archer" ? 1 : 1.7) && x === y), "the ally is drawn at its intended scale");
    if (artworkLoaded && kind === "archer") {
      assert.ok(drawnImages.some(([image]) => image.src === "assets/archer..png"), "the archer artwork is drawn");
    } else if (artworkLoaded) {
      const warrior = drawnImages.find(([image]) => image.src === "assets/warrior.png");
      assert.ok(warrior, "the skeleton artwork is drawn");
      assert.equal(warrior[2] + warrior[4] * 200 / 280, 0, "the visible feet meet the ground");
      const player = drawnImages.find(([image]) => image.src === "assets/necromancer.png");
      assert.ok(player, "the player artwork is drawn");
      const warriorHeight = warrior[4] * 1.7 * (200 - 66) / 280;
      const playerHeight = player[4] * (261 - 7) / 280;
      assert.ok(warriorHeight < playerHeight && warriorHeight > playerHeight * .9,
        "the warrior is slightly shorter than the player");
    }
  });
}

test("the player starts on level one before number keys select a level", () => {
  const handlers = new Map();
  const context = new Proxy({}, {
    get: (_, key) => key.startsWith("create") ? () => ({ addColorStop() {} }) : () => {},
  });
  class Element {
    hidden = true;
    classList = { add() {}, remove() {} };
    style = {};
    addEventListener(event, handler) { handlers.set(`${this.id}:${event}`, handler); }
    setAttribute() {}
    focus() {}
    getContext() { return context; }
    constructor(id) { this.id = id; }
  }
  const elements = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, new Element(id));
    return elements.get(id);
  };
  const worlds = [];
  class TestWorld {
    constructor() { this.level = 1; worlds.push(this); }
    loadLevel(level) { this.level = level; }
  }
  const source = readFileSync(new URL("../src/game.js", import.meta.url), "utf8");
  vm.runInNewContext(source.replace(/^import .*;\n/gm, ""), {
    World: TestWorld, WIDTH, HEIGHT, PLAYER_HEALTH, BOLT_COOLDOWN, WARRIOR_HEALTH,
    createCharacterAnimator: () => ({ draw() {} }),
    document: {
      querySelector: () => element("game"),
      querySelectorAll: () => [],
      getElementById: element,
      createElement: () => new Element("masonry"),
      addEventListener: (event, handler) => handlers.set(`document:${event}`, handler),
    },
    window: { addEventListener() {} },
    HTMLButtonElement: Element,
    Image: class {},
    performance: { now: () => 0 },
    requestAnimationFrame() {},
  });

  const key = code => handlers.get("document:keydown")({
    code, target: {}, repeat: false, preventDefault() {},
  });
  key("Digit3");
  assert.equal(worlds.length, 1, "number keys do not skip the initial level");
  assert.equal(worlds[0].level, 1);
  handlers.get("play-button:click")();
  assert.equal(worlds.at(-1).level, 1, "starting the game begins on level one");
  for (const [code, level] of [["Digit3", 3], ["Numpad7", 7], ["Digit1", 1]]) {
    key(code);
    assert.equal(worlds.at(-1).level, level);
  }
});
