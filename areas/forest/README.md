# Area 1 - Forest

Run this area with:

```sh
npm run dev:forest
```

The area is isolated from the arena demo in the root `index.js`.

## Map ownership

- `forestMap.js` contains the floor footprint, manual route waypoints, and obstacle placements.
- `forestAssets.js` contains the asset slots for the grass floor, earth path, trees, stones, and fallen logs.
- `ForestArea.js` builds the scene, physics floor, nav mesh, placeholders, player, camera, and route preview.

The route is authored as four road segments in `forestMap.js`: south trunk, left branch, right branch, and north trunk. The preferred guide route through the left branch is approximately `84.8 m` long. It is open-ended: the guide stops at the `Lobby gate` waypoint and does not loop. The lobby teleport is intentionally left for later. The nav mesh still defines walkable space for future NPCs.

## Asset slots

Area 1 currently uses:

```js
floor.texture = "/textures/forest/forest-floor-painted-v1.png";
path.texture = "/textures/forest/forest-earth-color.png";
tree.model = "/models/forest/elder-canopy-tree.glb";
fallenLog.model = "/models/forest/fallen-log.glb";
steppingStone.model = "/models/forest/mossy-stepping-stone.glb";
fence.model = "/models/forest/fence-quaternius.glb";
```

Model origins should be at ground level. Use `yOffset` or `rotationOffset` if an imported model needs adjustment.
The route ribbon is three earth tiles wide. A single stepping stone is placed periodically along its centerline, with a wider gap between stones. The earth path is the walking surface; the thin stones are decorative and do not push the character controller.

The scene also places ferns, woodland shrubs, scarlet and amethyst toadstools, grass crowns, stumps, boulders, and mossy stone clusters around the route edges.
All visible trees in Area 1 use the Elder Canopy Tree model.
The map is longer and narrower. At the middle, the road splits left and right around two spaced Elder trees, then merges back into the north trunk. Shrubs follow the inside edge of the branch loop instead of forming a separate circle in the center.
Invisible boundary colliders follow every edge of `FOREST_POLYGON`. A smaller set of decorative trees sits near the perimeter, so trees are not required on every map edge to stop the player falling.

## Controls

- `WASD`: move
- `Shift`: run
- `Right mouse`: orbit camera
- `Wheel`: zoom
- `N`: toggle nav mesh overlay
- `R`: toggle the manual route
- `H`: toggle engine debug helpers

Area 2 and Area 3 are intentionally not scaffolded yet.

The perimeter fence is based on the CC0 "Fence" model by Quaternius and is repeated with `InstancedMesh`. Its sections are decorative; character containment still comes from the invisible boundary colliders.
