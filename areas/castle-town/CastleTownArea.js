import * as THREE from "three";
import Environment from "../../engine/GameObjects/Scene/Environment.js";
import GameScene from "../../engine/GameObjects/Scene/GameScene.js";
import GameCamera from "../../engine/GameObjects/3D/GameCamera.js";
import PhysicalObject from "../../engine/GameObjects/3D/PhysicalObject.js";
import CharacterController from "../../engine/GameObjects/Physics/CharacterController.js";
import Navigation from "../../engine/Core/Navigation.js";
import UIElement from "../../engine/GameObjects/UI/UIElement.js";
import ModelObject from "../../engine/GameObjects/3D/ModelObject.js";
import { Vector3, clamp } from "../../engine/Util/Math.js";
import { CASTLE_TOWN_ASSETS as A } from "./castleTownAssets.js";
import {
    CASTLE_TOWN_ZONE,
    CASTLE_TOWN_POLYGON,
    CASTLE_TOWN_FLOOR_ZONES,
    CASTLE_TOWN_HOUSES,
    CASTLE_TOWN_FENCES,
    CASTLE_TOWN_PROPS,
    CASTLE_TOWN_RUBBLE,
    CASTLE_TOWN_LANDMARKS,
    CASTLE,
    PLAYER_SPAWN
} from "./castleTownMap.js";

const PLAYER_HEIGHT = 1.8;
const GRAVITY = -22;
const STOREY = A.wall.storeyHeight;
const MODULE = A.wall.moduleWidth;

function createRng(seed) {
    let s = (seed * 9301 + 49297) % 233280;
    return () => {
        s = (s * 9301 + 49297) % 233280;
        return s / 233280;
    };
}

function pick(rng, list) {
    return list[Math.floor(rng() * list.length) % list.length];
}

function transform(x, y, z, rotationY = 0, scale = 1) {
    const s = typeof scale === "number" ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale);
    return new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotationY, 0)),
        s
    );
}

class InstanceBatch {
    constructor() {
        this.placements = new Map();
        this.materials = new Map();
    }

    shareMaterial(material) {
        const key = material.name || material.uuid;
        if (!this.materials.has(key)) {
            this.materials.set(key, material);
        }
        return this.materials.get(key);
    }

    add(url, matrix) {
        if (!this.placements.has(url)) {
            this.placements.set(url, []);
        }
        this.placements.get(url).push(matrix);
    }

    async build(game, parent) {
        let instances = 0;
        for (const [url, matrices] of this.placements) {
            const gltf = await game.Assets.load(url);
            gltf.scene.updateMatrixWorld(true);
            gltf.scene.traverse((child) => {
                if (!child.isMesh) {
                    return;
                }
                const material = Array.isArray(child.material)
                    ? child.material.map((m) => this.shareMaterial(m))
                    : this.shareMaterial(child.material);
                const mesh = new THREE.InstancedMesh(child.geometry, material, matrices.length);
                const local = child.matrixWorld;
                matrices.forEach((matrix, index) => {
                    mesh.setMatrixAt(index, matrix.clone().multiply(local));
                });
                mesh.instanceMatrix.needsUpdate = true;
                mesh.computeBoundingSphere();
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                mesh.name = url.split("/").pop();
                parent.add(mesh);
            });
            instances += matrices.length;
        }
        return instances;
    }
}

function shapePoints(shape, points) {
    points.forEach((point, index) => {
        if (index === 0) {
            shape.moveTo(point.x, point.z);
        } else {
            shape.lineTo(point.x, point.z);
        }
    });
    shape.closePath();
}

function makeHorizontalGeometry(shape) {
    const geometry = new THREE.ShapeGeometry(shape);
    geometry.rotateX(Math.PI / 2);
    geometry.computeVertexNormals();
    return geometry;
}

function createNavGeometry() {
    const shape = new THREE.Shape();
    shapePoints(shape, CASTLE_TOWN_POLYGON);

    for (const prop of CASTLE_TOWN_PROPS) {
        if (!prop.collider) {
            continue;
        }
        const radius = Math.max(prop.collider.w, prop.collider.d) * 0.5 * (prop.scale ?? 1) + 0.3;
        const hole = new THREE.Path();
        hole.absarc(prop.x, prop.z, radius, 0, Math.PI * 2, true);
        shape.holes.push(hole);
    }

    return makeHorizontalGeometry(shape);
}

function addHouse(batch, house, lamps) {
    const rng = createRng(house.seed + 11);
    const root = transform(house.x, 0, house.z, house.rotation);
    const place = (url, x, y, z, rotationY = 0, scale = 1) => {
        batch.add(url, root.clone().multiply(transform(x, y, z, rotationY, scale)));
    };

    const { w, d, floors } = house;
    const columns = w / MODULE;
    const depthColumns = d / MODULE;
    const doorIndex = Math.floor(rng() * columns);

    for (let floor = 0; floor < floors; floor++) {
        const y = floor * STOREY;
        const brick = floor === 0;
        const kit = brick ? A.wall.brick : A.wall.plaster;

        for (let i = 0; i < columns; i++) {
            const x = -w / 2 + MODULE / 2 + i * MODULE;

            if (brick && i === doorIndex) {
                place(kit.door, x, y, d / 2);
                place(A.door.house, x - 0.56, y, d / 2 - 0.12);
                continue;
            }

            if (brick) {
                const wide = rng() > 0.4;
                place(wide ? kit.windowWide : kit.windowThin, x, y, d / 2);
                const shut = rng() > 0.45;
                const insert = wide
                    ? (shut ? A.window.wideShutters : A.window.wide)
                    : (shut ? A.window.thinShutters : A.window.thin);
                place(insert, x, y, d / 2);
                if (shut) {
                    place(wide ? A.window.wide : A.window.thin, x, y, d / 2);
                }
            } else {
                const roll = rng();
                if (roll < 0.55) {
                    place(kit.windowThin, x, y, d / 2);
                    place(A.window.thin, x, y, d / 2);
                    if (rng() > 0.5) {
                        place(A.window.thinShutters, x, y, d / 2);
                    }
                } else {
                    place(kit.woodGrid, x, y, d / 2);
                }
            }

            place(kit.straight, -x, y, -d / 2, Math.PI);
        }

        for (let j = 0; j < depthColumns; j++) {
            const z = d / 2 - MODULE / 2 - j * MODULE;
            const sideWindow = !brick && rng() > 0.6;
            place(sideWindow ? kit.windowThin : kit.straight, -w / 2, y, z, -Math.PI / 2);
            place(kit.straight, w / 2, y, -z, Math.PI / 2);
            if (sideWindow) {
                place(A.window.thinShutters, -w / 2, y, z, -Math.PI / 2);
                place(A.window.thin, -w / 2, y, z, -Math.PI / 2);
            }
        }

        const corner = brick ? A.corner.brick : A.corner.wood;
        place(corner, w / 2, y, d / 2, 0);
        place(corner, -w / 2, y, d / 2, -Math.PI / 2);
        place(corner, w / 2, y, -d / 2, Math.PI / 2);
        place(corner, -w / 2, y, -d / 2, Math.PI);
    }

    const top = floors * STOREY;
    if (A.roof[`${w}x${d}`]) {
        place(A.roof[`${w}x${d}`], 0, top, 0);
    } else {
        place(A.roof[`${d}x${w}`], 0, top, 0, Math.PI / 2);
    }

    if (rng() > 0.35) {
        place(pick(rng, A.chimney), w / 2 - 1.1, top - 0.4, -d / 4, 0, 0.9);
    }

    if (rng() > 0.55) {
        const x = -w / 2 + MODULE / 2 + Math.floor(rng() * columns) * MODULE;
        place(pick(rng, A.props.vines), x, top - 0.25, d / 2 + 0.12);
    }

    if (house.lamp) {
        const x = doorIndex === 0 ? -w / 2 + MODULE : -w / 2 + MODULE * doorIndex;
        place(A.props.support, x, -0.6, d / 2 + 0.06, 0);
        const lampLocal = new THREE.Vector3(x, 2.15, d / 2 + 1.75).applyMatrix4(root);
        lamps.push(lampLocal);
    }
}

function addCastle(batch) {
    const s = CASTLE.moduleScale;
    const width = MODULE * s;
    const height = STOREY * s;
    const z = CASTLE.wallZ;

    for (let x = CASTLE.wallMinX; x <= CASTLE.wallMaxX + 0.01; x += width) {
        for (let row = 0; row < CASTLE.rows; row++) {
            if (row === 0 && Math.abs(x) < CASTLE.gateHalfWidth) {
                continue;
            }
            const window = row === 1 && Math.abs(x) % (width * 3) < 0.01;
            batch.add(window ? A.wall.brick.windowThin : A.wall.brick.straight, transform(x, row * height, z, 0, s));
            if (window) {
                batch.add(A.window.thinShutters, transform(x, row * height, z, 0, s));
            }
        }
    }

    batch.add(A.door.frame, transform(0, 0, z + 0.15, 0, [2.45, 2.42, 2]));
    batch.add(A.props.metalFenceOrnament, transform(0, 0, z - 0.05, 0, [2.0, 2.05, 1.5]));

    const half = CASTLE.towerSize / 2;
    const ts = CASTLE.towerSize / MODULE;
    for (const tower of CASTLE.towers) {
        for (let row = 0; row < CASTLE.towerRows; row++) {
            const y = row * STOREY * ts;
            const window = row > 0;
            const front = window ? A.wall.brick.windowThin : A.wall.brick.straight;
            batch.add(front, transform(tower.x, y, tower.z + half, 0, ts));
            batch.add(A.wall.brick.straight, transform(tower.x - half, y, tower.z, -Math.PI / 2, ts));
            batch.add(A.wall.brick.straight, transform(tower.x + half, y, tower.z, Math.PI / 2, ts));
            batch.add(A.wall.brick.straight, transform(tower.x, y, tower.z - half, Math.PI, ts));
            if (window) {
                batch.add(A.window.thinShutters, transform(tower.x, y, tower.z + half, 0, ts));
            }
            batch.add(A.corner.brick, transform(tower.x + half, y, tower.z + half, 0, ts));
            batch.add(A.corner.brick, transform(tower.x - half, y, tower.z + half, -Math.PI / 2, ts));
        }
        batch.add(A.roof.tower, transform(tower.x, CASTLE.towerRows * STOREY * ts, tower.z, 0, 0.95));
        batch.add(pick(() => 0.1, A.props.vines), transform(tower.x - 0.6, STOREY * ts * 1.6, tower.z + half + 0.25, 0, 1.4));
    }
}

function addFloors(batch) {
    const tile = A.floor.tileSize;
    for (const zone of CASTLE_TOWN_FLOOR_ZONES) {
        const url = zone.type === "plaza" ? A.floor.plaza : A.floor.street;
        for (let x = zone.minX + tile / 2; x < zone.maxX; x += tile) {
            for (let z = zone.minZ + tile / 2; z < zone.maxZ; z += tile) {
                batch.add(url, transform(x, 0.01, z, Math.floor((x + z) * 7) % 4 * Math.PI / 2));
            }
        }
    }

    for (let i = 0; i < CASTLE_TOWN_POLYGON.length; i++) {
        const a = CASTLE_TOWN_POLYGON[i];
        const b = CASTLE_TOWN_POLYGON[(i + 1) % CASTLE_TOWN_POLYGON.length];
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        if ((a.z === 38 && b.z === 38) || (a.z === -34 && b.z === -34)) {
            continue;
        }
        const dirX = (b.x - a.x) / length;
        const dirZ = (b.z - a.z) / length;
        const rotation = Math.atan2(dirZ, -dirX) + Math.PI;
        for (let t = 1; t < length; t += 2) {
            batch.add(A.props.curb, transform(a.x + dirX * t, 0, a.z + dirZ * t, rotation));
        }
    }
}

function addProps(batch, scene, obstacles) {
    for (const fence of CASTLE_TOWN_FENCES) {
        batch.add(fence.broken ? A.props.fenceExtension : A.props.fence, transform(fence.x, 0, fence.z, fence.rotation));
    }

    for (const prop of CASTLE_TOWN_PROPS) {
        const scale = prop.scale ?? 1;
        batch.add(A.props[prop.type], transform(prop.x, prop.y ?? 0, prop.z, prop.rotation, scale));

        if (!prop.collider) {
            continue;
        }
        const c = prop.collider;
        const root = new THREE.Mesh(new THREE.BoxGeometry(c.w * scale, c.h * scale, c.d * scale), new THREE.MeshBasicMaterial());
        root.visible = false;
        const body = new PhysicalObject(root);
        body.setColliderShape("box", {
            halfExtents: { x: c.w * scale / 2, y: c.h * scale / 2, z: c.d * scale / 2 },
            offset: { x: 0, y: c.h * scale / 2, z: (c.offsetZ ?? 0) * scale }
        });
        body.setPosition(prop.x, 0, prop.z);
        body.setRotation(0, prop.rotation, 0);
        scene.addStaticObject(body);
        obstacles.push(body);
    }

    const rng = createRng(77);
    for (const spot of CASTLE_TOWN_RUBBLE) {
        const count = 3 + Math.floor(rng() * 4);
        for (let i = 0; i < count; i++) {
            batch.add(pick(rng, A.props.bricks), transform(
                spot.x + (rng() - 0.5) * 1.6,
                0.1,
                spot.z + (rng() - 0.5) * 1.6,
                rng() * Math.PI * 2
            ));
        }
    }
}

function buildBoundaryColliders(scene) {
    const wallHeight = 4;
    const wallThickness = 0.4;
    const walls = [];

    for (let i = 0; i < CASTLE_TOWN_POLYGON.length; i++) {
        const a = CASTLE_TOWN_POLYGON[i];
        const b = CASTLE_TOWN_POLYGON[(i + 1) % CASTLE_TOWN_POLYGON.length];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const length = Math.hypot(dx, dz);

        const root = new THREE.Mesh(new THREE.BoxGeometry(length, wallHeight, wallThickness), new THREE.MeshBasicMaterial());
        root.visible = false;
        const wall = new PhysicalObject(root);
        wall.setColliderShape("box", {
            halfExtents: { x: length / 2, y: wallHeight / 2, z: wallThickness / 2 },
            offset: { x: 0, y: wallHeight / 2, z: 0 }
        });
        wall.setPosition((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
        wall.setRotation(0, Math.atan2(-dz, dx), 0);
        scene.addStaticObject(wall);
        walls.push(wall);
    }

    return walls;
}

function createLantern(position) {
    const group = new THREE.Group();
    const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.42, 0.28),
        new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.6, metalness: 0.4, wireframe: true })
    );
    const glow = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.3, 0.2),
        new THREE.MeshStandardMaterial({ color: 0xffb36b, emissive: A.lamp.color, emissiveIntensity: 3 })
    );
    const chain = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.35),
        new THREE.MeshStandardMaterial({ color: 0x1a1410 })
    );
    chain.position.y = 0.38;
    const light = new THREE.PointLight(A.lamp.color, A.lamp.intensity, A.lamp.distance, 2);
    light.position.y = -0.1;
    group.add(frame, glow, chain, light);
    group.position.copy(position);
    return { group, light, baseIntensity: A.lamp.intensity };
}

function getBodyHeight(root) {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    root.traverse((child) => {
        if (child.isSkinnedMesh) {
            child.geometry.computeBoundingBox();
            box.union(child.geometry.boundingBox.clone().applyMatrix4(child.matrixWorld));
        }
    });
    if (box.isEmpty()) {
        box.setFromObject(root);
    }
    return box.getSize(new THREE.Vector3()).y;
}

async function spawnPlayer(game) {
    const root = await game.Assets.instantiate("/models/Warrior.gltf");
    const player = new ModelObject(root);
    root.scale.setScalar(PLAYER_HEIGHT / getBodyHeight(root));

    player.setColliderShape("capsule", {
        halfHeight: PLAYER_HEIGHT / 2 - 0.4,
        radius: 0.4,
        offset: { x: 0, y: PLAYER_HEIGHT / 2, z: 0 }
    });
    player.setAnimations(await game.Assets.getAnimations("/models/Warrior.gltf"));
    player.setPosition(PLAYER_SPAWN.x, 0.2, PLAYER_SPAWN.z);
    player.setRotation(0, Math.PI, 0);
    player.play("Idle");
    return player;
}

export async function createCastleTownArea(game) {
    THREE.Cache.enabled = true;

    const camera = new GameCamera();
    camera.setViewDistances(0.1, 160);

    const env = new Environment()
        .setBackground(new THREE.Color(0x0a0d14))
        .setFog(0x0a0d14, 16, 78);

    env.addHemisphereLight(0x6f80a8, 0x17130f, 0.7);
    const moon = env.addDirectionalLight(0x9db2ff, 1.1, Vector3(-22, 40, 26), {
        castShadow: true,
        mapSize: 2048,
        extent: 50,
        far: 180
    });

    const scene = new GameScene(CASTLE_TOWN_ZONE, camera, env);
    game.Debug.addGrid(96, 96);
    game.Debug.addAxes(6);
    game.Debug.addShadowHelper(moon);

    const groundRoot = new THREE.Mesh(
        new THREE.PlaneGeometry(140, 160),
        new THREE.MeshStandardMaterial({ color: A.ground.color, roughness: A.ground.roughness })
    );
    groundRoot.rotation.x = -Math.PI / 2;
    groundRoot.position.y = -0.01;
    groundRoot.receiveShadow = true;
    scene.root.add(groundRoot);

    const floorRoot = new THREE.Mesh(new THREE.BoxGeometry(140, 1, 160), new THREE.MeshBasicMaterial());
    floorRoot.visible = false;
    const floor = new PhysicalObject(floorRoot);
    floor.setColliderShape("box", {
        halfExtents: { x: 70, y: 0.5, z: 80 },
        offset: { x: 0, y: -0.5, z: 0 }
    });
    floor.setFriction(1);
    scene.addStaticObject(floor);

    const navGeometry = createNavGeometry();
    const navigation = new Navigation().loadNavMesh(CASTLE_TOWN_ZONE, navGeometry);
    const navDebug = new THREE.Mesh(
        navGeometry,
        new THREE.MeshBasicMaterial({
            color: 0x7aa2ff,
            wireframe: true,
            transparent: true,
            opacity: 0.3,
            depthWrite: false
        })
    );
    navDebug.position.y = 0.05;
    navDebug.visible = false;
    scene.root.add(navDebug);

    const town = new THREE.Group();
    town.name = "CastleTown";
    scene.root.add(town);

    const batch = new InstanceBatch();
    const lampPositions = [];
    const obstacles = [];

    for (const house of CASTLE_TOWN_HOUSES) {
        addHouse(batch, house, lampPositions);
    }
    addCastle(batch);
    addFloors(batch);
    addProps(batch, scene, obstacles);
    const instanceCount = await batch.build(game, town);

    const gateDark = new THREE.Mesh(
        new THREE.PlaneGeometry(5, 7),
        new THREE.MeshBasicMaterial({ color: 0x020203 })
    );
    gateDark.position.set(0, 3.3, CASTLE.wallZ - 0.5);
    town.add(gateDark);

    for (const x of [-3.2, 3.2]) {
        lampPositions.push(new THREE.Vector3(x, 3.2, CASTLE.wallZ + 0.9));
    }
    const lanterns = lampPositions.map((position) => createLantern(position));
    for (const lantern of lanterns) {
        town.add(lantern.group);
    }

    const boundaryColliders = buildBoundaryColliders(scene);

    const player = await spawnPlayer(game);
    const playerCC = new CharacterController("CastleTownPlayerCC")
        .setOffset(0.02)
        .setMaxSlopeClimbAngle(45 * Math.PI / 180)
        .setMinSlopeSlideAngle(30 * Math.PI / 180)
        .setAutoStep(0.35, 0.25, true)
        .setSnapToGround(0.35)
        .setApplyImpulsesToDynamicBodies(true);
    player.addChild(playerCC);
    scene.addObject(player);

    const areaLabel = new UIElement("castleTownAreaLabel", {
        tag: "div",
        interactive: false,
        text: "AREA 2  /  CASTLE TOWN",
        style: {
            top: "18px",
            left: "50%",
            transform: "translateX(-50%)",
            padding: "8px 18px",
            color: "#e6e9f2",
            background: "rgba(10, 12, 20, 0.76)",
            border: "1px solid rgba(157, 178, 255, 0.4)",
            borderRadius: "999px",
            fontFamily: "Georgia, serif",
            fontSize: "14px",
            letterSpacing: "3px",
            pointerEvents: "none"
        }
    });
    const hud = new UIElement("castleTownControls", {
        tag: "div",
        interactive: false,
        text:
            "WASD  MOVE\n" +
            "SHIFT  RUN\n" +
            "RMB  ORBIT\n" +
            "WHEEL  ZOOM\n" +
            "N  NAV MESH\n" +
            "L  LANTERNS\n" +
            "H  DEBUG",
        style: {
            left: "18px",
            bottom: "18px",
            padding: "12px 14px",
            color: "#dfe3ee",
            background: "rgba(8, 10, 18, 0.72)",
            border: "1px solid rgba(157, 178, 255, 0.28)",
            borderRadius: "8px",
            fontFamily: "monospace",
            fontSize: "11px",
            lineHeight: "1.65",
            whiteSpace: "pre",
            pointerEvents: "none"
        }
    });
    const locationStatus = new UIElement("castleTownLocation", {
        tag: "div",
        interactive: false,
        text: CASTLE_TOWN_LANDMARKS[0].label.toUpperCase(),
        style: {
            right: "18px",
            bottom: "18px",
            padding: "9px 12px",
            color: "#ffc27a",
            background: "rgba(8, 10, 18, 0.72)",
            border: "1px solid rgba(255, 160, 74, 0.4)",
            borderRadius: "8px",
            fontFamily: "monospace",
            fontSize: "11px",
            letterSpacing: "1px",
            pointerEvents: "none"
        }
    });

    game.UIManager
        .addElement(areaLabel)
        .addElement(hud)
        .addElement(locationStatus);

    game.Input.setUseCursor(false);
    game.UIManager.setCursorVisible(false);

    let yaw = 0;
    let pitch = 0.62;
    let zoom = 12;
    let verticalVelocity = 0;
    let flicker = 0;
    let lanternsOn = true;
    let currentLandmark = -1;

    scene.bindToUpdate((dt) => {
        const input = game.Input;

        if (input.isKeyPressed("n")) {
            navDebug.visible = !navDebug.visible;
        }
        if (input.isKeyPressed("l")) {
            lanternsOn = !lanternsOn;
            for (const lantern of lanterns) {
                lantern.group.visible = lanternsOn;
            }
        }
        if (input.isKeyPressed("h")) {
            game.Debug.toggle();
        }

        if (input.isMouseDown(2)) {
            const delta = input.getMouseDelta();
            yaw -= delta.x * 0.004;
            pitch = clamp(pitch + delta.y * 0.004, 0.12, 1.3);
        }

        const wheel = input.getWheelDelta();
        if (wheel !== 0) {
            zoom = clamp(zoom + wheel * 0.006, 5, 30);
        }

        if (playerCC.controller && player.collider && player.rigidBody) {
            const forward = Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
            const right = Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
            const moveDir = Vector3(0, 0, 0);

            if (input.isKeyDown("w")) moveDir.add(forward);
            if (input.isKeyDown("s")) moveDir.sub(forward);
            if (input.isKeyDown("d")) moveDir.add(right);
            if (input.isKeyDown("a")) moveDir.sub(right);

            const isMoving = moveDir.lengthSq() > 0;
            const speed = input.isKeyDown("shift") ? 8.5 : 5.2;

            if (isMoving) {
                moveDir.normalize().multiplyScalar(speed);
                player.setRotation(0, Math.atan2(moveDir.x, moveDir.z), 0);
            }
            player.play(isMoving ? "Run" : "Idle");

            if (playerCC.grounded && verticalVelocity < 0) {
                verticalVelocity = -0.5;
            }
            verticalVelocity += GRAVITY * dt;

            playerCC.controller.computeColliderMovement(player.collider, {
                x: moveDir.x * dt,
                y: verticalVelocity * dt,
                z: moveDir.z * dt
            }, 8);
            const corrected = playerCC.controller.computedMovement();
            const position = player.rigidBody.translation();
            player.setPosition(
                position.x + corrected.x,
                position.y + corrected.y,
                position.z + corrected.z
            );
        }

        flicker += dt;
        lanterns.forEach((lantern, index) => {
            lantern.light.intensity = lantern.baseIntensity * (0.85 + 0.15 * Math.sin(flicker * 9 + index * 1.7) * Math.sin(flicker * 3.3 + index));
        });

        const target = player.getPosition();
        let nearest = 0;
        let nearestDistance = Infinity;
        CASTLE_TOWN_LANDMARKS.forEach((landmark, index) => {
            const distance = Math.hypot(landmark.x - target.x, landmark.z - target.z);
            if (distance < nearestDistance) {
                nearestDistance = distance;
                nearest = index;
            }
        });
        if (nearest !== currentLandmark) {
            currentLandmark = nearest;
            locationStatus.setText(CASTLE_TOWN_LANDMARKS[nearest].label.toUpperCase());
        }

        camera.root.position.set(
            target.x + Math.sin(yaw) * Math.cos(pitch) * zoom,
            target.y + Math.sin(pitch) * zoom + 1.7,
            target.z + Math.cos(yaw) * Math.cos(pitch) * zoom
        );
        camera.lookAt(Vector3(target.x, target.y + 1.25, target.z));
    });

    return {
        scene,
        camera,
        navigation,
        player,
        houses: CASTLE_TOWN_HOUSES,
        landmarks: CASTLE_TOWN_LANDMARKS,
        obstacles,
        boundaryColliders,
        lanterns,
        instanceCount,
        toggleNavMesh(visible = !navDebug.visible) {
            navDebug.visible = Boolean(visible);
        }
    };
}
