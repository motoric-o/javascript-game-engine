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
import { FOREST_ASSETS } from "./forestAssets.js";
import {
    FOREST_ZONE,
    FOREST_ROUTE_CLOSED,
    FOREST_LOOP_BUSHES,
    FOREST_POLYGON,
    FOREST_ROUTE,
    FOREST_ROAD_SEGMENTS,
    FOREST_TREES,
    FOREST_BOUNDARY_TREES,
    FOREST_STONES,
    FOREST_BOULDERS,
    FOREST_STUMPS,
    FOREST_DETAIL_PROPS,
    FOREST_LOGS
} from "./forestMap.js";

const PLAYER_SPAWN = Vector3(FOREST_ROUTE[0].x, 0.2, FOREST_ROUTE[0].z);
const PLAYER_HEIGHT = 1.8;
const GUIDE_HEIGHT = 0.9;
const GUIDE_SPEED = 2.2;
const GRAVITY = -22;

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

function createRouteCurve(points = FOREST_ROUTE) {
    return new THREE.CatmullRomCurve3(
        points.map((point) => Vector3(point.x, 0.025, point.z)),
        false,
        "catmullrom",
        0.3
    );
}

function createRoadCurves() {
    return FOREST_ROAD_SEGMENTS.map((segment) => createRouteCurve(segment));
}

function createForestShapes(routeCurves) {
    const groundShape = new THREE.Shape();
    shapePoints(groundShape, FOREST_POLYGON);

    const navShape = new THREE.Shape();
    shapePoints(navShape, FOREST_POLYGON);

    const obstacles = [
        ...FOREST_TREES,
        ...FOREST_STONES,
        ...FOREST_BOULDERS,
        ...FOREST_STUMPS,
        ...FOREST_LOGS
    ].filter((obstacle) => isClearOfRoutes(routeCurves, obstacle));

    for (const obstacle of obstacles) {
        if (!obstacle.navRadius) {
            continue;
        }

        const hole = new THREE.Path();
        hole.absarc(obstacle.x, obstacle.z, obstacle.navRadius, 0, Math.PI * 2, true);
        navShape.holes.push(hole);
    }

    return { groundShape, navShape };
}

function makeHorizontalGeometry(shape) {
    const geometry = new THREE.ShapeGeometry(shape);
    geometry.rotateX(Math.PI / 2);
    geometry.computeVertexNormals();
    return geometry;
}

function distanceToRoute(curve, x, z, samples = 360) {
    let nearest = Infinity;
    const point = Vector3();
    for (let i = 0; i <= samples; i++) {
        curve.getPointAt(i / samples, point);
        nearest = Math.min(nearest, Math.hypot(point.x - x, point.z - z));
    }
    return nearest;
}

function distanceToRoutes(curves, x, z) {
    return Math.min(...curves.map((curve) => distanceToRoute(curve, x, z)));
}

function isClearOfRoutes(curves, prop, extraClearance = 0.15) {
    const clearance = FOREST_ASSETS.path.width / 2 + (prop.navRadius ?? 0.5) + extraClearance;
    return distanceToRoutes(curves, prop.x, prop.z) >= clearance;
}

function createPathRibbonGeometry(curve, width = 1.45, segments = 320) {
    const positions = [];
    const uvs = [];
    const indices = [];
    const side = Vector3();
    const tangent = Vector3();
    const start = Vector3();
    const end = Vector3();

    for (let i = 0; i < segments; i++) {
        const t0 = i / segments;
        const t1 = (i + 1) / segments;
        curve.getPointAt(t0, start);
        curve.getPointAt(t1, end);
        tangent.subVectors(end, start).setY(0).normalize();
        side.set(-tangent.z, 0, tangent.x).normalize();

        positions.push(
            start.x + side.x * width / 2, start.y, start.z + side.z * width / 2,
            start.x - side.x * width / 2, start.y, start.z - side.z * width / 2,
            end.x + side.x * width / 2, end.y, end.z + side.z * width / 2,
            end.x - side.x * width / 2, end.y, end.z - side.z * width / 2
        );
        uvs.push(0, t0, 1, t0, 0, t1, 1, t1);

        const a = i * 4;
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
}

async function buildSteppingStones(game, scene, curve, closed) {
    const config = FOREST_ASSETS.steppingStone;
    if (!config.model) {
        return [];
    }

    const routeLength = curve.getLength();
    const count = Math.max(2, Math.round(routeLength / config.spacing));
    const stones = [];

    for (let i = 0; i < count; i++) {
        const t = closed ? i / count : i / (count - 1);
        const point = curve.getPointAt(t);
        const tangent = curve.getTangentAt(t).setY(0).normalize();
        const scale = config.scale;

        const root = await game.Assets.instantiate(config.model);
        root.scale.multiplyScalar(scale);
        root.position.y = config.yOffset;
        root.rotation.y = config.rotationOffset + Math.atan2(tangent.x, tangent.z);
        markShadows(root);

        const stone = new PhysicalObject(root);
        stone.setColliderShape("box", {
            halfExtents: {
                x: 0.3 * scale,
                y: 0.06 * scale,
                z: 0.3 * scale
            },
            offset: { x: 0, y: 0.06 * scale, z: 0 }
        });
        stone.setFriction(1);
        // The earth path is the walking surface; stones are thin decorative markers.
        stone.setCanCollide(false);
        stone.setPosition(point.x, 0.012, point.z);
        scene.addStaticObject(stone);
        stones.push(stone);
    }

    return stones;
}

async function createRouteVisual(game, scene, routeCurves) {
    const group = new THREE.Group();
    group.name = "ForestManualRoute";

    const pathRows = FOREST_ASSETS.path.columns ?? 1;

    const steppingStones = [];
    for (const routeCurve of routeCurves) {
        const pathLengthRows = Math.max(
            1,
            Math.round(routeCurve.getLength() / FOREST_ASSETS.path.tileSize)
        );
        const pathMaterial = await loadSurfaceMaterial(FOREST_ASSETS.path, [
            pathRows,
            pathLengthRows
        ]);
        pathMaterial.polygonOffset = true;
        pathMaterial.polygonOffsetFactor = -2;
        pathMaterial.depthWrite = false;
        const ribbonGeometry = createPathRibbonGeometry(
            routeCurve,
            FOREST_ASSETS.path.width,
            320
        );
        const ribbon = new THREE.Mesh(ribbonGeometry, pathMaterial);
        ribbon.renderOrder = 1;
        ribbon.receiveShadow = true;
        group.add(ribbon);

        steppingStones.push(...await buildSteppingStones(game, scene, routeCurve, false));
    }

    return { group, steppingStones };
}

function markShadows(root) {
    root.traverse((child) => {
        if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
        }
    });
}

function createPlaceholderTree(scale = 1) {
    const root = new THREE.Group();

    const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.42, 2.2, 7),
        new THREE.MeshStandardMaterial({ color: 0x5c3c25, roughness: 1 })
    );
    trunk.position.y = 1.1;

    const lowerCanopy = new THREE.Mesh(
        new THREE.ConeGeometry(1.55, 2.9, 8),
        new THREE.MeshStandardMaterial({ color: 0x294d2d, roughness: 0.95 })
    );
    lowerCanopy.position.y = 2.75;

    const upperCanopy = new THREE.Mesh(
        new THREE.ConeGeometry(1.08, 2.35, 8),
        new THREE.MeshStandardMaterial({ color: 0x37683a, roughness: 0.95 })
    );
    upperCanopy.position.y = 4.05;
    upperCanopy.rotation.y = 0.4;

    root.add(trunk, lowerCanopy, upperCanopy);
    root.scale.setScalar(scale);
    markShadows(root);
    return root;
}

function createPlaceholderStone(scale = 1) {
    const root = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.9, 0),
        new THREE.MeshStandardMaterial({ color: 0x6f796b, roughness: 1 })
    );
    root.scale.set(scale, scale * 0.55, scale * 0.8);
    root.position.y = 0.35 * scale;
    markShadows(root);
    return root;
}

function createPlaceholderLog(spec) {
    const root = new THREE.Group();
    const radius = spec.radius ?? 0.34;
    const length = spec.length ?? 4.5;

    const log = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius * 0.9, length, 10),
        new THREE.MeshStandardMaterial({ color: 0x4c3322, roughness: 1 })
    );
    log.rotation.z = Math.PI / 2;
    log.position.y = radius;

    const cutMaterial = new THREE.MeshStandardMaterial({
        color: 0x9a7149,
        roughness: 0.9
    });
    const leftCut = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.9, 12), cutMaterial);
    leftCut.rotation.y = -Math.PI / 2;
    leftCut.position.set(-length / 2 + 0.006, radius, 0);
    const rightCut = new THREE.Mesh(new THREE.CircleGeometry(radius, 12), cutMaterial);
    rightCut.rotation.y = Math.PI / 2;
    rightCut.position.set(length / 2 - 0.006, radius, 0);

    root.add(log, leftCut, rightCut);
    markShadows(root);
    return root;
}

async function createAssetPropRoot(game, assetConfig, spec, fallbackFactory) {
    if (!assetConfig.model) {
        const fallback = fallbackFactory();
        fallback.rotation.y += spec.rotation + assetConfig.rotationOffset;
        return fallback;
    }

    const root = new THREE.Group();
    const visual = await game.Assets.instantiate(assetConfig.model);
    const scale = (spec.scale ?? 1) * assetConfig.scale;
    visual.scale.multiplyScalar(scale);
    visual.position.y = assetConfig.yOffset;
    visual.rotation.y += assetConfig.rotationOffset;
    root.add(visual);
    root.rotation.y = spec.rotation;
    markShadows(root);
    return root;
}

function addObstacleCollider(object, shape, params) {
    object.setColliderShape(shape, params);
    object.setFriction(0.9);
    return object;
}

async function buildTrees(game, scene, obstacles, routeCurves) {
    for (const tree of FOREST_TREES) {
        if (!isClearOfRoutes(routeCurves, tree)) {
            continue;
        }
        const root = await createAssetPropRoot(
            game,
            FOREST_ASSETS.tree,
            tree,
            () => createPlaceholderTree(tree.scale)
        );
        const object = new PhysicalObject(root);
        addObstacleCollider(object, "box", {
            halfExtents: {
                x: 0.48 * tree.scale,
                y: 1.4 * tree.scale,
                z: 0.48 * tree.scale
            },
            offset: {
                x: 0,
                y: 1.4 * tree.scale,
                z: 0
            }
        });
        object.setPosition(tree.x, 0, tree.z);
        scene.addStaticObject(object);
        obstacles.push(object);
    }
}

async function buildBoundaryTrees(game, scene, obstacles, routeCurves) {
    for (const tree of FOREST_BOUNDARY_TREES) {
        if (!isClearOfRoutes(routeCurves, tree)) {
            continue;
        }
        const root = await createAssetPropRoot(
            game,
            FOREST_ASSETS.tree,
            tree,
            () => createPlaceholderTree(tree.scale)
        );
        const object = new PhysicalObject(root);
        const halfY = 1.4 * tree.scale;
        addObstacleCollider(object, "box", {
            halfExtents: {
                x: 0.48 * tree.scale,
                y: halfY,
                z: 0.48 * tree.scale
            },
            offset: { x: 0, y: halfY, z: 0 }
        });
        object.setPosition(tree.x, 0, tree.z);
        scene.addStaticObject(object);
        obstacles.push(object);
    }
}

function buildBoundaryColliders(scene) {
    const wallHeight = 2.6;
    const wallThickness = 0.35;
    const walls = [];

    for (let i = 0; i < FOREST_POLYGON.length; i++) {
        const a = FOREST_POLYGON[i];
        const b = FOREST_POLYGON[(i + 1) % FOREST_POLYGON.length];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const length = Math.hypot(dx, dz);
        if (length < 0.001) {
            continue;
        }

        const root = new THREE.Mesh(
            new THREE.BoxGeometry(length, wallHeight, wallThickness),
            new THREE.MeshBasicMaterial()
        );
        root.visible = false;

        const wall = new PhysicalObject(root);
        wall.setColliderShape("box", {
            halfExtents: {
                x: length / 2,
                y: wallHeight / 2,
                z: wallThickness / 2
            },
            offset: { x: 0, y: wallHeight / 2, z: 0 }
        });
        wall.setPosition((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
        wall.setRotation(0, Math.atan2(-dz, dx), 0);
        scene.addStaticObject(wall);
        walls.push(wall);
    }

    return walls;
}

async function buildBoundaryFence(game, scene) {
    const config = FOREST_ASSETS.fence;
    if (!config.model) {
        return null;
    }

    const source = await game.Assets.instantiate(config.model);
    source.updateMatrixWorld(true);

    const sourceBounds = new THREE.Box3().setFromObject(source);
    const sourceWidth = Math.max(sourceBounds.getSize(new THREE.Vector3()).x, 0.001);
    const sourceInverse = source.matrixWorld.clone().invert();
    const parts = [];

    source.traverse((child) => {
        if (child.isMesh && !Array.isArray(child.material)) {
            parts.push({
                geometry: child.geometry,
                material: child.material,
                matrix: sourceInverse.clone().multiply(child.matrixWorld)
            });
        }
    });

    if (parts.length === 0) {
        return null;
    }

    const placements = [];
    for (let edgeIndex = 0; edgeIndex < FOREST_POLYGON.length; edgeIndex++) {
        const a = FOREST_POLYGON[edgeIndex];
        const b = FOREST_POLYGON[(edgeIndex + 1) % FOREST_POLYGON.length];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const edgeLength = Math.hypot(dx, dz);
        const sectionCount = Math.max(1, Math.ceil(edgeLength / config.sectionLength));
        const sectionLength = edgeLength / sectionCount;
        const inwardX = -dz / edgeLength * config.inset;
        const inwardZ = dx / edgeLength * config.inset;
        const yaw = Math.atan2(-dz, dx);

        for (let i = 0; i < sectionCount; i++) {
            const t = (i + 0.5) / sectionCount;
            placements.push({
                x: a.x + dx * t + inwardX,
                z: a.z + dz * t + inwardZ,
                yaw,
                scaleX: sectionLength / sourceWidth
            });
        }
    }

    const group = new THREE.Group();
    group.name = "ForestBoundaryFence";
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const placementMatrix = new THREE.Matrix4();
    const instanceMatrix = new THREE.Matrix4();

    for (const part of parts) {
        const mesh = new THREE.InstancedMesh(part.geometry, part.material, placements.length);
        mesh.name = `ForestFence_${part.material.name || "wood"}`;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);

        placements.forEach((placement, index) => {
            position.set(placement.x, 0.01, placement.z);
            quaternion.setFromAxisAngle(up, placement.yaw);
            scale.set(placement.scaleX, 1, 1);
            placementMatrix.compose(position, quaternion, scale);
            instanceMatrix.multiplyMatrices(placementMatrix, part.matrix);
            mesh.setMatrixAt(index, instanceMatrix);
        });

        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
        group.add(mesh);
    }

    scene.root.add(group);
    return { group, placements: placements.length, parts: parts.length };
}

async function buildStones(game, scene, obstacles, routeCurves) {
    for (const stone of FOREST_STONES) {
        if (!isClearOfRoutes(routeCurves, stone)) {
            continue;
        }
        const root = await createAssetPropRoot(
            game,
            FOREST_ASSETS.stone,
            stone,
            () => createPlaceholderStone(stone.scale)
        );
        const object = new PhysicalObject(root);
        addObstacleCollider(object, "sphere", {
            radius: 0.7 * stone.scale,
            offset: { x: 0, y: 0.35 * stone.scale, z: 0 }
        });
        object.setPosition(stone.x, 0, stone.z);
        scene.addStaticObject(object);
        obstacles.push(object);
    }
}

async function buildBoulders(game, scene, obstacles, routeCurves) {
    for (const boulder of FOREST_BOULDERS) {
        if (!isClearOfRoutes(routeCurves, boulder)) {
            continue;
        }
        const root = await createAssetPropRoot(
            game,
            FOREST_ASSETS.boulder,
            boulder,
            () => createPlaceholderStone(boulder.scale)
        );
        const object = new PhysicalObject(root);
        addObstacleCollider(object, "sphere", {
            radius: 0.82 * boulder.scale,
            offset: { x: 0, y: 0.55 * boulder.scale, z: 0 }
        });
        object.setPosition(boulder.x, 0, boulder.z);
        scene.addStaticObject(object);
        obstacles.push(object);
    }
}

async function buildStumps(game, scene, obstacles, routeCurves) {
    for (const stump of FOREST_STUMPS) {
        if (!isClearOfRoutes(routeCurves, stump)) {
            continue;
        }
        const root = await createAssetPropRoot(
            game,
            FOREST_ASSETS.stump,
            stump,
            () => createPlaceholderStone(stump.scale)
        );
        const object = new PhysicalObject(root);
        addObstacleCollider(object, "box", {
            halfExtents: {
                x: 0.58 * stump.scale,
                y: 0.375 * stump.scale,
                z: 0.58 * stump.scale
            },
            offset: { x: 0, y: 0.375 * stump.scale, z: 0 }
        });
        object.setPosition(stump.x, 0, stump.z);
        scene.addStaticObject(object);
        obstacles.push(object);
    }
}

async function buildDetailProps(game, scene, routeCurves) {
    const group = new THREE.Group();
    group.name = "ForestDetailProps";

    const clearProps = FOREST_DETAIL_PROPS.filter((prop) => {
        return distanceToRoutes(routeCurves, prop.x, prop.z) >=
            FOREST_ASSETS.path.width / 2 + 0.45;
    });

    const roots = await Promise.all(clearProps.map(async (prop) => {
        const config = FOREST_ASSETS[prop.asset];
        if (!config?.model) {
            return null;
        }

        const root = new THREE.Group();
        const visual = await game.Assets.instantiate(config.model);
        const scale = (prop.scale ?? 1) * config.scale;
        visual.scale.multiplyScalar(scale);
        visual.position.y = config.yOffset;
        visual.rotation.y += config.rotationOffset;
        visual.traverse((child) => {
            if (child.isMesh) {
                child.castShadow = false;
                child.receiveShadow = true;
            }
        });

        root.add(visual);
        root.position.set(prop.x, 0, prop.z);
        root.rotation.y = prop.rotation;
        return root;
    }));

    for (const root of roots) {
        if (root) {
            group.add(root);
        }
    }
    scene.root.add(group);
    return group;
}

async function buildLoopEdgeBushes(game, scene, routeCurves) {
    const config = FOREST_ASSETS.woodlandShrub;
    if (!config.model) {
        return [];
    }

    const bushes = [];
    const loopCurves = routeCurves.slice(1, 3);
    const point = Vector3();
    const tangent = Vector3();
    const normal = Vector3();
    const outward = Vector3();

    for (const curve of loopCurves) {
        const count = Math.max(2, Math.round(curve.getLength() / FOREST_LOOP_BUSHES.spacing));
        for (let i = 0; i < count; i++) {
            const progress = i / (count - 1);
            const t = FOREST_LOOP_BUSHES.startT +
                (FOREST_LOOP_BUSHES.endT - FOREST_LOOP_BUSHES.startT) * progress;
            curve.getPointAt(t, point);
            curve.getTangentAt(t, tangent).setY(0).normalize();
            normal.set(-tangent.z, 0, tangent.x).normalize();
            outward.set(point.x, 0, point.z - 1);
            if (normal.dot(outward) > 0) {
                normal.negate();
            }

            const scale = FOREST_LOOP_BUSHES.scale;
            const root = await game.Assets.instantiate(config.model);
            root.scale.multiplyScalar(scale);
            root.position.y = config.yOffset;
            root.rotation.y = config.rotationOffset + Math.atan2(tangent.x, tangent.z);
            markShadows(root);

            const shrub = new PhysicalObject(root);
            shrub.setColliderShape("box", {
                halfExtents: {
                    x: 0.95 * scale,
                    y: 0.5 * scale,
                    z: 0.45 * scale
                },
                offset: { x: 0, y: 0.5 * scale, z: 0 }
            });
            shrub.setFriction(1);
            shrub.setPosition(
                point.x + normal.x * FOREST_LOOP_BUSHES.offset,
                0,
                point.z + normal.z * FOREST_LOOP_BUSHES.offset
            );
            scene.addStaticObject(shrub);
            bushes.push(shrub);
        }
    }
    return bushes;
}

async function buildLogs(game, scene, obstacles, routeCurves) {
    for (const log of FOREST_LOGS) {
        if (!isClearOfRoutes(routeCurves, log)) {
            continue;
        }
        const root = await createAssetPropRoot(
            game,
            FOREST_ASSETS.fallenLog,
            log,
            () => createPlaceholderLog(log)
        );
        const object = new PhysicalObject(root);
        addObstacleCollider(object, "box", {
            halfExtents: {
                x: (log.length / 2) * log.scale,
                y: log.radius * log.scale,
                z: log.radius * log.scale
            },
            offset: { x: 0, y: log.radius * log.scale, z: 0 }
        });
        object.setPosition(log.x, 0, log.z);
        object.setRotation(0, log.rotation, 0);
        scene.addStaticObject(object);
        obstacles.push(object);
    }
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
    player.setPosition(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_SPAWN.z);
    player.play("Idle");
    return player;
}

function createGuide() {
    const root = new THREE.Group();
    root.name = "ForestRouteGuide";
    root.position.set(FOREST_ROUTE[0].x, GUIDE_HEIGHT, FOREST_ROUTE[0].z);

    const core = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.18, 1),
        new THREE.MeshBasicMaterial({ color: 0xffd58a })
    );
    const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.34, 0.025, 8, 28),
        new THREE.MeshBasicMaterial({
            color: 0xffbd66,
            transparent: true,
            opacity: 0.7
        })
    );
    halo.rotation.x = Math.PI / 2;

    const glow = new THREE.PointLight(0xffb45e, 2.2, 5, 2);
    root.add(core, halo, glow);

    return { root, halo };
}

async function loadTexture(url, colorTexture = false, repeat = [1, 1]) {
    if (!url) {
        return null;
    }

    const texture = await new THREE.TextureLoader().loadAsync(url);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(...repeat);
    texture.anisotropy = 8;
    if (colorTexture) {
        texture.colorSpace = THREE.SRGBColorSpace;
    }
    return texture;
}

async function loadSurfaceMaterial(config, repeatOverride = null) {
    const repeat = repeatOverride ?? config.textureRepeat ?? [1, 1];
    const material = new THREE.MeshStandardMaterial({
        color: config.color,
        roughness: config.roughness,
        metalness: 0,
        side: THREE.DoubleSide
    });

    const [map, normalMap, roughnessMap] = await Promise.all([
        loadTexture(config.texture, true, repeat),
        loadTexture(config.normalMap, false, repeat),
        loadTexture(config.roughnessMap, false, repeat)
    ]);

    material.map = map;
    material.normalMap = normalMap;
    material.roughnessMap = roughnessMap;
    if (normalMap) {
        material.normalScale.set(0.8, 0.8);
    }
    if (map) {
        material.color.set(0xffffff);
    }
    material.needsUpdate = true;
    return material;
}

export async function createForestArea(game) {
    const camera = new GameCamera();
    camera.setViewDistances(0.1, 150);

    const env = new Environment()
        .setBackground(new THREE.Color(0x102019))
        .setFog(0x102019, 38, 115);

    env.addHemisphereLight(0xb9d5b5, 0x1c2518, 1.1);
    const sun = env.addDirectionalLight(0xffe5b0, 1.5, Vector3(24, 36, -16), {
        castShadow: true,
        mapSize: 2048,
        extent: 48,
        far: 180
    });
    env.addPointLight(0xffb65e, 1.6, Vector3(-4, 3.5, -3), 16, 2, false);

    const scene = new GameScene("area-1-forest", camera, env);
    game.Debug.addGrid(64, 64);
    game.Debug.addAxes(6);
    game.Debug.addShadowHelper(sun);

    const routeCurve = createRouteCurve();
    const routeCurves = createRoadCurves();
    const { groundShape, navShape } = createForestShapes(routeCurves);
    const floorGeometry = makeHorizontalGeometry(groundShape);
    const navGeometry = makeHorizontalGeometry(navShape);

    const floor = new PhysicalObject(new THREE.Mesh(
        floorGeometry,
        await loadSurfaceMaterial(FOREST_ASSETS.floor)
    ));
    floor.setColliderShape("trimesh");
    floor.setFriction(1);
    floor.root.receiveShadow = true;
    scene.addStaticObject(floor);

    const navigation = new Navigation().loadNavMesh(FOREST_ZONE, navGeometry);
    const navDebug = new THREE.Mesh(
        navGeometry,
        new THREE.MeshBasicMaterial({
            color: 0x62d58b,
            wireframe: true,
            transparent: true,
            opacity: 0.24,
            depthWrite: false
        })
    );
    navDebug.position.y = 0.035;
    navDebug.visible = false;
    scene.root.add(navDebug);

    const {
        group: routeVisual,
        steppingStones
    } = await createRouteVisual(game, scene, routeCurves);
    routeVisual.position.y = 0.025;
    scene.root.add(routeVisual);

    const obstacles = [];
    const boundaryColliders = buildBoundaryColliders(scene);
    const boundaryFence = await buildBoundaryFence(game, scene);
    await buildTrees(game, scene, obstacles, routeCurves);
    await buildBoundaryTrees(game, scene, obstacles, routeCurves);
    await buildStones(game, scene, obstacles, routeCurves);
    await buildBoulders(game, scene, obstacles, routeCurves);
    await buildStumps(game, scene, obstacles, routeCurves);
    await buildLogs(game, scene, obstacles, routeCurves);
    const detailProps = await buildDetailProps(game, scene, routeCurves);
    const loopEdgeBushes = await buildLoopEdgeBushes(game, scene, routeCurves);

    const player = await spawnPlayer(game);
    const playerCC = new CharacterController("ForestPlayerCC")
        .setOffset(0.02)
        .setMaxSlopeClimbAngle(45 * Math.PI / 180)
        .setMinSlopeSlideAngle(30 * Math.PI / 180)
        .setAutoStep(0.35, 0.25, true)
        .setSnapToGround(0.35)
        .setApplyImpulsesToDynamicBodies(true);
    player.addChild(playerCC);
    scene.addObject(player);

    const { root: guide, halo } = createGuide();
    scene.root.add(guide);

    const areaLabel = new UIElement("forestAreaLabel", {
        tag: "div",
        interactive: false,
        text: "AREA 1  /  FOREST",
        style: {
            top: "18px",
            left: "50%",
            transform: "translateX(-50%)",
            padding: "8px 18px",
            color: "#edf7ed",
            background: "rgba(10, 24, 16, 0.76)",
            border: "1px solid rgba(151, 196, 151, 0.45)",
            borderRadius: "999px",
            fontFamily: "Georgia, serif",
            fontSize: "14px",
            letterSpacing: "3px",
            pointerEvents: "none"
        }
    });
    const hud = new UIElement("forestControls", {
        tag: "div",
        interactive: false,
        text:
            "WASD  MOVE\n" +
            "SHIFT  RUN\n" +
            "RMB  ORBIT\n" +
            "WHEEL  ZOOM\n" +
            "N  NAV MESH\n" +
            "R  ROUTE\n" +
            "H  DEBUG",
        style: {
            left: "18px",
            bottom: "18px",
            padding: "12px 14px",
            color: "#dfe9de",
            background: "rgba(8, 20, 13, 0.72)",
            border: "1px solid rgba(151, 196, 151, 0.28)",
            borderRadius: "8px",
            fontFamily: "monospace",
            fontSize: "11px",
            lineHeight: "1.65",
            whiteSpace: "pre",
            pointerEvents: "none"
        }
    });
    const routeStatus = new UIElement("forestRouteStatus", {
        tag: "div",
        interactive: false,
        text: "MANUAL ROUTE  /  LOOP",
        style: {
            right: "18px",
            bottom: "18px",
            padding: "9px 12px",
            color: "#ffd18b",
            background: "rgba(8, 20, 13, 0.72)",
            border: "1px solid rgba(243, 169, 75, 0.4)",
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
        .addElement(routeStatus);

    game.Input.setUseCursor(false);
    game.UIManager.setCursorVisible(false);

    let yaw = Math.PI;
    let pitch = 0.82;
    let zoom = 14;
    let verticalVelocity = 0;
    let guideTimer = 0;
    let guideProgress = 0;
    let guideNearestWaypoint = -1;
    let routeComplete = false;
    const routeLength = Math.max(routeCurve.getLength(), 0.001);

    scene.bindToUpdate((dt) => {
        const input = game.Input;

        if (input.isKeyPressed("n")) {
            navDebug.visible = !navDebug.visible;
        }
        if (input.isKeyPressed("r")) {
            routeVisual.visible = !routeVisual.visible;
            for (const stone of steppingStones) {
                stone.root.visible = routeVisual.visible;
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
            zoom = clamp(zoom + wheel * 0.006, 7, 32);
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

        guideTimer += dt;
        if (FOREST_ROUTE_CLOSED) {
            guideProgress = (guideProgress + GUIDE_SPEED * dt) % routeLength;
        } else {
            guideProgress = Math.min(guideProgress + GUIDE_SPEED * dt, routeLength);
        }
        const guidePoint = routeCurve.getPointAt(guideProgress / routeLength);
        guide.position.set(
            guidePoint.x,
            GUIDE_HEIGHT + Math.sin(guideTimer * 2.4) * 0.08,
            guidePoint.z
        );

        let nearestWaypoint = 0;
        let nearestDistance = Infinity;
        FOREST_ROUTE.forEach((point, index) => {
            const dx = point.x - guide.position.x;
            const dz = point.z - guide.position.z;
            const distance = dx * dx + dz * dz;
            if (distance < nearestDistance) {
                nearestDistance = distance;
                nearestWaypoint = index;
            }
        });
        if (!routeComplete && nearestWaypoint !== guideNearestWaypoint) {
            guideNearestWaypoint = nearestWaypoint;
            routeStatus.setText(
                `MANUAL ROUTE  ${String(guideNearestWaypoint + 1).padStart(2, "0")} / ` +
                `${String(FOREST_ROUTE.length).padStart(2, "0")}`
            );
        }
        if (!FOREST_ROUTE_CLOSED && !routeComplete && guideProgress >= routeLength) {
            routeComplete = true;
            routeStatus.setText("ROUTE END  /  LOBBY");
        }
        halo.rotation.z += dt * 1.7;

        const target = player.getPosition();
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
        guide,
        routeCurve,
        routeEnd: FOREST_ROUTE[FOREST_ROUTE.length - 1],
        isRouteComplete: () => routeComplete,
        route: FOREST_ROUTE,
        obstacles,
        boundaryColliders,
        boundaryFence,
        detailProps,
        loopEdgeBushes,
        steppingStones,
        toggleNavMesh(visible = !navDebug.visible) {
            navDebug.visible = Boolean(visible);
        },
        toggleRoute(visible = !routeVisual.visible) {
            routeVisual.visible = Boolean(visible);
            for (const stone of steppingStones) {
                stone.root.visible = routeVisual.visible;
            }
        }
    };
}
