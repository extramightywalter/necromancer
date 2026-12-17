export const FRAME_COUNT = 4;
export const FRAME_SIZE = 256;
export const FRAME_ORIGIN = { x: 128, y: 192 };

const rigs = {
  necromancer: {
    bounds: [-43, -92, 86, 95], facing: 1,
    parts: [
      { joint: [108, 169], points: [[68, 173], [126, 173], [126, 280], [48, 280]], role: "backLeg" },
      { joint: [150, 169], points: [[126, 173], [192, 173], [204, 280], [126, 280]], role: "frontLeg" },
      { joint: [180, 145], points: [[145, 169], [177, 129], [196, 94], [210, 50], [228, 50], [226, 85], [204, 129], [202, 139], [229, 139], [238, 134], [244, 134], [244, 186], [145, 186]], role: "weapon" },
    ],
  },
  warrior: {
    bounds: [-47, -70, 94, 98], facing: 1,
    parts: [
      { joint: [83, 150], points: [[55, 152], [85, 152], [87, 205], [44, 205]], role: "backLeg" },
      { joint: [97, 150], points: [[85, 152], [119, 152], [122, 205], [87, 205]], role: "frontLeg" },
      { joint: [72, 125], points: [[18, 75], [49, 75], [45, 114], [75, 120], [75, 145], [44, 140], [20, 129]], role: "weapon" },
      { joint: [108, 128], points: [[112, 121], [166, 120], [166, 174], [119, 174]], role: "shield" },
    ],
  },
  archer: {
    bounds: [-52, -100, 104, 100], facing: 1,
    parts: [
      { joint: [191, 352], points: [[159, 338], [213, 351], [205, 405], [184, 470], [102, 470], [125, 389]], role: "backLeg" },
      { joint: [236, 359], points: [[213, 351], [253, 352], [315, 424], [301, 505], [211, 505], [236, 453], [262, 426]], role: "frontLeg" },
      { joint: [258, 301], points: [[254, 282], [328, 289], [365, 259], [470, 258], [470, 418], [350, 409], [305, 365], [255, 354]], role: "weapon" },
    ],
  },
  claw: {
    bounds: [-31, -89, 62, 89], facing: -1,
    parts: [
      { joint: [43, 95], points: [[18, 97], [44, 97], [44, 132], [9, 132]], role: "backLeg" },
      { joint: [51, 95], points: [[44, 97], [67, 97], [74, 132], [44, 132]], role: "frontLeg" },
      { joint: [52, 62], points: [[57, 14], [85, 14], [85, 83], [60, 99], [48, 84], [53, 69]], role: "weapon" },
    ],
  },
  boor: {
    bounds: [-48, -89, 96, 89], facing: -1,
    parts: [
      { joint: [177, 220], points: [[139, 218], [179, 218], [182, 280], [120, 280]], role: "backLeg" },
      { joint: [195, 220], points: [[179, 218], [216, 218], [231, 280], [182, 280]], role: "frontLeg" },
      { joint: [181, 196], points: [[178, 197], [197, 197], [218, 228], [158, 247], [117, 244], [144, 226]], role: "weapon" },
    ],
  },
};

const actions = {
  necromancer: ["idle", "run", "jump", "attack"],
  warrior: ["idle", "run", "jump", "attack"],
  archer: ["idle", "run", "jump", "shoot"],
  claw: ["idle", "run", "attack"],
  boor: ["idle", "run", "attack", "charge"],
};

export function animationState(actor, kind, moving) {
  if (kind === "boor") {
    if (actor.mode === "charge") return "charge";
    if (actor.mode === "windup") return "attack";
  }
  if (actor.swing > 0) return kind === "archer" ? "shoot" : "attack";
  if ((kind === "necromancer" || kind === "warrior" || kind === "archer") && !actor.grounded && !actor.climbing) return "jump";
  return moving ? "run" : "idle";
}

export function advanceAnimation(actor, kind, dt, moving) {
  const state = animationState(actor, kind, moving);
  if (actor.animation?.state !== state) actor.animation = { state, elapsed: 0, frame: 0 };
  else actor.animation.elapsed += dt;
  const duration = state === "attack" || state === "shoot" ? (kind === "boor" ? 1 : kind === "necromancer" ? .22 : .32) :
    state === "jump" ? .4 : state === "idle" ? 1 : state === "charge" ? .28 : .4;
  const frame = Math.floor(actor.animation.elapsed / (duration / FRAME_COUNT));
  actor.animation.frame = state === "attack" || state === "shoot" || state === "jump" ? Math.min(3, frame) : frame % FRAME_COUNT;
}

function polygon(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
}

function pose(state, frame, facing) {
  const stride = [0, 1, 0, -1][frame];
  if (state === "shoot") return {
    weapon: [-.28, -.16, .08, 0][frame] * facing,
    frontLeg: -.08 * facing, backLeg: .08 * facing,
    lean: [-.04, -.08, .05, 0][frame] * facing, bob: 0,
  };
  if (state === "attack") return {
    weapon: [-1.25, -.9, -.45, 0][frame] * facing,
    shield: [-.2, -.15, -.08, 0][frame] * facing,
    lean: [.12, .09, .04, 0][frame] * facing,
    frontLeg: -.12 * facing, backLeg: .12 * facing, bob: [1, 0, -1, 0][frame],
  };
  if (state === "jump") return {
    frontLeg: [.25, -.7, -.5, .15][frame] * facing,
    backLeg: [-.2, .65, .4, -.1][frame] * facing,
    weapon: [-.2, -.4, -.25, .1][frame] * facing,
    shield: .15 * facing, lean: [-.05, -.1, .05, .1][frame] * facing, bob: 0,
  };
  const running = state === "run" || state === "charge";
  return {
    frontLeg: stride * (state === "charge" ? .65 : running ? .5 : .025),
    backLeg: -stride * (state === "charge" ? .65 : running ? .5 : .025),
    weapon: state === "charge" ? -.75 * facing + stride * .08 : stride * (running ? .18 : .035),
    shield: -stride * (running ? .14 : .025),
    lean: (state === "charge" ? .25 : running ? .06 : stride * .012) * facing,
    bob: running ? [0, -2, 0, -2][frame] : [0, -.5, -1, -.5][frame],
  };
}

// Cut out articulated limbs once; the remaining pixels form the unchanged body.
export function createCharacterAnimator(createCanvas) {
  const sheets = new WeakMap();
  function sheetFor(image, kind) {
    if (sheets.has(image)) return sheets.get(image);
    const rig = rigs[kind];
    const layer = () => {
      const canvas = createCanvas();
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      return canvas;
    };
    const body = layer();
    const bodyCtx = body.getContext("2d");
    bodyCtx.drawImage(image, 0, 0);
    const parts = rig.parts.map(part => {
      const canvas = layer();
      const ctx = canvas.getContext("2d");
      polygon(ctx, part.points);
      ctx.clip();
      ctx.drawImage(image, 0, 0);
      bodyCtx.save();
      bodyCtx.globalCompositeOperation = "destination-out";
      polygon(bodyCtx, part.points);
      bodyCtx.fill();
      bodyCtx.restore();
      return { ...part, canvas };
    });
    const sheet = createCanvas();
    sheet.width = FRAME_SIZE * FRAME_COUNT;
    sheet.height = FRAME_SIZE * actions[kind].length;
    const ctx = sheet.getContext("2d");
    const [x, y, w, h] = rig.bounds;
    for (const [row, state] of actions[kind].entries()) {
      for (let frame = 0; frame < FRAME_COUNT; frame++) {
        const angles = pose(state, frame, rig.facing);
        ctx.save();
        ctx.translate(frame * FRAME_SIZE + FRAME_ORIGIN.x, row * FRAME_SIZE + FRAME_ORIGIN.y + angles.bob);
        ctx.rotate(angles.lean);
        ctx.translate(x, y);
        ctx.scale(w / image.naturalWidth, h / image.naturalHeight);
        for (const part of parts.filter(p => p.role.endsWith("Leg"))) drawPart(part, angles);
        ctx.drawImage(body, 0, 0);
        for (const part of parts.filter(p => !p.role.endsWith("Leg"))) drawPart(part, angles);
        ctx.restore();
      }
    }
    function drawPart(part, angles) {
      ctx.save();
      ctx.translate(...part.joint);
      ctx.rotate(angles[part.role]);
      ctx.translate(-part.joint[0], -part.joint[1]);
      ctx.drawImage(part.canvas, 0, 0);
      ctx.restore();
    }
    sheets.set(image, sheet);
    return sheet;
  }
  return {
    draw(ctx, image, kind, animation = { state: "idle", frame: 0 }) {
      const row = actions[kind].indexOf(animation.state);
      if (row < 0) throw new Error(`Unsupported ${kind} animation: ${animation.state}`);
      ctx.drawImage(sheetFor(image, kind), animation.frame * FRAME_SIZE, row * FRAME_SIZE,
        FRAME_SIZE, FRAME_SIZE, -FRAME_ORIGIN.x, -FRAME_ORIGIN.y, FRAME_SIZE, FRAME_SIZE);
    },
  };
}
