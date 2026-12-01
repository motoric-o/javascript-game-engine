# Area 2 - Castle Town (testing)

Run this area with:

```sh
npx vite
```

then open `http://localhost:5173/castle-town.html`.

The area is isolated from the arena demo in the root `index.js` and from `package.json` / `vite.config.mjs`.
These files are for local testing only and are not meant to be committed.

## Map ownership

- `castleTownMap.js` contains the walkable polygon, floor zones, house rows, castle layout, fences, props and rubble spots.
- `castleTownAssets.js` contains the model paths for walls, windows, doors, roofs, floors and props.
- `CastleTownArea.js` builds the scene, physics floor, boundary colliders, nav mesh, houses, castle, lanterns, player and camera.

## Layout

- South: town entrance (`z = 38`), player spawn.
- Main street: 10 m wide, runs north from the entrance.
- East side: small abandoned market with a wagon and crates.
- North: castle square (boss arena candidate), 30 m x 22 m.
- Far north: castle wall with an iron gate and two towers.

Houses are generated from `HOUSE_ROWS` in `castleTownMap.js`. Each house has a width `w` and depth `d` in metres (multiples of 2) and `floors` (1 or 2). Add `lamp: true` for a hanging lantern beside the door. Supported roof sizes: 4x4, 4x6, 4x8, 6x6, 6x8, 8x8 (the reverse, e.g. 8x6, uses the rotated roof).

Repeated models are drawn with `InstancedMesh` and share one material per kit material name, so the whole town is about 64 draw calls.

## Controls

- `WASD`: move
- `Shift`: run
- `Right mouse`: orbit camera
- `Wheel`: zoom
- `N`: toggle nav mesh overlay
- `L`: toggle lanterns
- `H`: toggle engine debug helpers

## Assets

Models are from the Medieval Village MegaKit (Standard) by Quaternius, CC0 1.0. Only the files used here are copied into `public/models/castle-town/`, and their textures are downscaled to 1024 px.
