# FPS Balance and Models in Hexafrags Control

Add **Balance** and **Models** to the existing owner console. The current FPS rules live in the Web engine and are shared with the official match worker. The retired catalog was for a different game mode. The first delivery should prove the full workflow with gun damage before expanding the number of editable fields.

| Balance area | Controls to expose |
| --- | --- |
| Guns and melee | Damage, hit-zone multipliers, armor interaction, range falloff, fire rate, recoil, spread, ammo, reload and draw times, team availability, price and kill reward. Knife damage, reach, swing timing and movement speed. |
| Utility and protection | Prices, carry limits, fuses, blast damage, smoke radius and duration, flash strength, incendiary damage and duration, armor and kits, friendly fire. |
| Economy and loadouts | Starting cash, win and loss awards, objective rewards, cash cap, default loadouts, buy restrictions and buy time. |
| Movement and match rules | Run, walk and crouch speed, acceleration and jumps, round length, plant and defuse times, bomb fuse, halftime and overtime. |
| Bots and map rules | Review live tendencies and versioned bot policies. Expose supported tuning after verifying that decisions and execution use the same values. Show the Fontessa runtime and map-specific rules where the engine already supports them. Geometry and new game mechanics require source changes. |

1. **Inventory the live defaults.** Build a typed field registry from the FPS engine. Each entry needs a stable key, units, limits, dependencies and a link to its runtime consumer. Show current values and defaults, and display fields as read-only until their engine wiring is verified. Start with the 21 gun definitions and one shared knife ruleset.
2. **Wire the first edit end to end.** Add owner-only drafts, validation, a before-and-after diff and release history. Feed the same immutable balance revision into the damage calculation, bot damage estimates and equipment comparisons. Start a private Fontessa match from a draft. For example, change the Outrider R7 from 37 to 35 and verify the change in actual damage with the same range, hit zone and armor.
3. **Pin releases to matches.** Preview a draft, run seeded comparisons, then explicitly publish or roll back for future matches. Put the revision and hash in the match plan and replay metadata. The browser and worker must resolve the same revision. Existing matches continue on their pinned rules. Confirm playback and historical compatibility before enabling official publication.
4. **Build the model viewer.** Reuse the shipped CT and T GLBs and the same equipment builders, grip sockets and animation code as the game. List every current gun and both knife models. Allow orbit, zoom, first- and third-person views, stand, crouch, run, draw, reload and slash previews as applicable. Support pausing and stepping poses to inspect issues such as a knife slipping in the glove. Where a model has shared balance stats, display the same revision on both variants.
5. **Expand the controls and verify each group.** Use controlled fixtures for damage, timing, movement and economics. On Fontessa, run matched seeds and compare buys, weapon use, plants, retakes and side results. Show the effects of changes alongside the diff. Keep engine mechanics, navigation and match authority in code, and carry balance inputs through the shared simulation paths.

The main implementation risks are partial wiring, worker and browser mismatches, and timing changes reaching simulation without reaching animation. Verify each new control changes the expected outcome, that the previous revision still reproduces its result, and that unauthorized users cannot edit or publish.
