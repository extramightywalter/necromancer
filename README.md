# The Hollow

A dependency-free JavaScript / Canvas 2D platformer set inside Blackthorn Manor.

## Play

Play online at https://extramightywalter.github.io/necromancer/.

Run `npm start`, then open http://localhost:3000. Requires Node.js 18 or newer.
Set `PORT` to use another port. The development server listens on localhost only.
Alternatively, serve this directory with any static HTTP server.

Release every warden, then enter the sealed door at the far right of the highest
floor to descend into the next level. Every run adds seed-generated platforms
and varies enemy placement, including in the first level. After that, levels
grow larger and add more enemies and boor runts. There is no final level.
Ladders connect the floors; jump over gaps and onto small platforms.

| Action | Controls |
| --- | --- |
| Move and face left / right | A / D or left / right arrows |
| Jump; climb up near a ladder | W, up arrow, or Space (hold to jump higher or climb) |
| Climb down | S or down arrow |
| Melee / interact with banner | E — 2 damage, or 6 when behind an enemy |
| Soul bolt | F — 3 damage, 5-second recharge |
| Jump straight to a level after starting on level one | 1–9 (number row or numpad) |
| Pause / resume | Esc or P |
| Restart | R |

The player has 15 health. Claw-arms have 8 health, patrol without walking off
ledges, and chase players and skeletons they see on their floor. Their
telegraphed swipe deals 6 damage. Boor runts have 8 health; they face their
target for one second before charging, dealing 8 damage and launching players
or skeletons into the air. They rest for one second after charging. Acid Leaches
first appear on level four, with two in that level and more in later levels;
they have 6 health and shoot acid projectiles that deal 5 damage.
From level six onward, Acid Leach counts increase while the number of Boor
runts is halved.

Completing a level earns one coin. Defeated claw-arms have a 1-in-7 chance to
drop a coin, and boor runts have a 1-in-4 chance. Walk into a dropped coin to
collect it. Coins carry into the next level. From level two onward, a banner
halfway along the bottom floor lets you press E to open the summon menu. A
skeleton costs 2 coins, has 20 health, deals 3 damage, follows you across gaps
and ladders, and attacks nearby enemies.
One chest appears on level two and every three levels after that, giving 2–4
coins when collected.
It can also jump onto nearby raised platforms and drop down to follow you.
Buying one places it beside you and closes the menu so you can keep moving.
An archer also costs 2 coins, has 5 health, and shoots arrows for 9 damage
at most once every 2 seconds. Archers follow you and carry over between levels
like skeletons.
Surviving skeletons carry their health into the next level and rejoin you at
the entrance; if it is crowded, they return as space becomes available.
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
warrior artwork are used for the level banners, boor runts, and skeletons.
The archer artwork is used for the ranged ally.
The house, lighting, and effects are drawn procedurally. `.notes/` and
`assets/raw/` are ignored by Git; the latter remains an unrestricted source-asset
sandbox. Optional Google Fonts have local serif/sans-serif fallbacks.
