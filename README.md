# The Hollow

A dependency-free JavaScript / Canvas 2D platformer set inside Blackthorn Manor.

## Play

Play online at https://extramightywalter.github.io/necromancer/.

Run `npm start`, then open http://localhost:3000. Requires Node.js 18 or newer.
Set `PORT` to use another port. The development server listens on localhost only.
Alternatively, serve this directory with any static HTTP server.

Release all eight wardens, then enter the sealed door at the far right of the
highest floor to reach level two. The second level is twice as wide, with 16
enemies: 11 claw-arms and 5 boor runts. Release them all and reach its upper
door to win. Ladders connect the floors; jump over gaps and onto small platforms.

| Action | Controls |
| --- | --- |
| Move and face left / right | A / D or left / right arrows |
| Jump; climb up near a ladder | W, up arrow, or Space (hold to jump higher or climb) |
| Climb down | S or down arrow |
| Melee / interact with banner | E — 2 damage, or 6 when behind an enemy |
| Soul bolt | F — 3 damage, 5-second recharge |
| Pause / resume | Esc or P |
| Restart | R |

The player has 15 health. Claw-arms have 8 health, patrol without walking off
ledges, and chase players and skeletons they see on their floor. Their
telegraphed swipe deals 6 damage. Boor runts have 8 health; they face their
target for one second before charging, dealing 8 damage and launching players
or skeletons into the air. They rest for one second after charging.

Completing a level earns one coin. Defeated claw-arms have a 1-in-7 chance to
drop a coin, and boor runts have a 1-in-4 chance. Walk into a dropped coin to
collect it. Coins carry into level two. At the banner halfway along its bottom
floor, press E to open the summon menu. A skeleton costs 2 coins, has 20 health,
deals 6 damage, follows you across gaps and ladders, and attacks nearby enemies.
It can also jump onto nearby raised platforms and drop down to follow you.
Buying one places it beside you and closes the menu so you can keep moving.
Multiple skeletons keep their distance and take turns on ladders; they can
jump through platforms from below. Each attacks at most once every 1.1 seconds.
The menu pauses the action; close it with E, Escape, or the close button.

Falling into the abyss costs 6 health and returns you to your last safe footing.
Losing all health ends the run. Touch controls and pause/restart buttons are
also available.

Run `npm test` for focused gameplay tests. No package installation is necessary.

## Assets

The supplied player artwork is copied into `assets/necromancer.png`, and the
claw-arm enemy artwork into `assets/claw-arm.png`. The banner, boor runt, and
warrior artwork are used for the level-two banner, boor runts, and skeletons.
The house, lighting, and effects are drawn procedurally. `.notes/` and
`assets/raw/` are ignored by Git; the latter remains an unrestricted source-asset
sandbox. Optional Google Fonts have local serif/sans-serif fallbacks.
