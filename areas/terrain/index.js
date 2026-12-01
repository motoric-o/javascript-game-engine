/** AIGEN
 * prompt 1: I need help on generating code to load the terrain as the map. There's an existing npm run dev:forest make it with the same format like npm run dev:terrain
 * prompt 2: try loading the character in as well like the default index.js from the development branch
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import Game from "../../engine/Game.js";
import GameScene from "../../engine/GameObjects/Scene/GameScene.js";
import Environment from "../../engine/GameObjects/Scene/Environment.js";
import GameCamera from "../../engine/GameObjects/3D/GameCamera.js";
import PhysicalObject from "../../engine/GameObjects/3D/PhysicalObject.js";
import ModelObject from "../../engine/GameObjects/3D/ModelObject.js";
import CharacterController from "../../engine/GameObjects/Physics/CharacterController.js";
import { Vector3, clamp } from "../../engine/Util/Math.js";

const game = new Game({
    clearColor: 0x87ceeb,
    startScene: "terrain",
    debug: true
});
await game.init();

const camera = new GameCamera({ far: 6000 });

const env = new Environment()
    .setBackground(new THREE.Color(0x87ceeb))
    .setFog(0x87ceeb, 400, 3500);

env.addHemisphereLight(0xdbeafe, 0x3f3f46, 0.7);
env.addDirectionalLight(0xfff7ed, 1.4, Vector3(600, 900, 400), {
    castShadow: true,
    mapSize: 2048,
    extent: 1200,
    far: 3000
});

const scene = new GameScene("terrain", camera, env);

// Load terrain.glb + color/normal textures from public/terrain-test/assets/
const textureLoader = new THREE.TextureLoader();
const colorTex = textureLoader.load("/terrain-test/assets/terrain_color.png");
colorTex.colorSpace = THREE.SRGBColorSpace;
colorTex.flipY = false;

const normalTex = textureLoader.load("/terrain-test/assets/terrain_normal.png");
normalTex.flipY = false;

const gltfLoader = new GLTFLoader();
const gltf = await gltfLoader.loadAsync("/terrain-test/assets/terrain.glb");
const terrainRoot = gltf.scene;

terrainRoot.traverse((child) => {
    if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.material = new THREE.MeshStandardMaterial({
            map: colorTex,
            normalMap: normalTex,
            roughness: 0.9,
            metalness: 0.05
        });
    }
});

const terrainObj = new PhysicalObject(terrainRoot).setColliderShape("trimesh");
scene.addStaticObject(terrainObj);

// Raycast down at (0, 0) to find the terrain surface height for spawning
const spawnRay = new THREE.Raycaster(new THREE.Vector3(0, 1000, 0), new THREE.Vector3(0, -1, 0));
const spawnHits = spawnRay.intersectObject(terrainRoot, true);
const spawnY = spawnHits.length > 0 ? spawnHits[0].point.y + 0.2 : 100;

// Spawn Warrior character (matching development branch index.js)
function getBodyHeight(root) {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    root.traverse((obj) => {
        if (obj.isSkinnedMesh) {
            box.expandByObject(obj);
        }
    });
    if (box.isEmpty()) {
        box.setFromObject(root);
    }
    return box.getSize(new THREE.Vector3()).y || 1;
}

const playerRoot = await game.Assets.instantiate("/models/Warrior.gltf");
const player = new ModelObject(playerRoot);
const playerHeight = 1.8;
const playerRadius = 0.4;
playerRoot.scale.setScalar(playerHeight / getBodyHeight(playerRoot));
playerRoot.position.set(0, spawnY, 0);
playerRoot.traverse((c) => {
    if (c.isMesh) {
        c.castShadow = true;
        c.receiveShadow = true;
    }
});
player.setColliderShape("capsule", {
    halfHeight: playerHeight / 2 - playerRadius,
    radius: playerRadius,
    offset: { x: 0, y: playerHeight / 2, z: 0 }
});
player.setAnimations(await game.Assets.getAnimations("/models/Warrior.gltf"));

const playerCC = new CharacterController("PlayerCC")
    .setOffset(0.02)
    .setMaxSlopeClimbAngle(50 * Math.PI / 180)
    .setMinSlopeSlideAngle(35 * Math.PI / 180)
    .setAutoStep(0.4, 0.25, true)
    .setSnapToGround(0.35);

player.addChild(playerCC);
scene.addObject(player);

// Orbit Camera & Player Movement
let yaw = 0;
let pitch = 0.35;
let zoom = 10;
let verticalVelocity = 0;
const GRAVITY = -22;
const JUMP_SPEED = 8.5;

console.log(
    "[Terrain + Warrior Test Controls]\n" +
    "  WASD         : Move\n" +
    "  Shift        : Sprint\n" +
    "  Space        : Jump\n" +
    "  Right-Drag   : Orbit camera\n" +
    "  Scroll Wheel : Zoom\n" +
    "  H            : Toggle DebugManager"
);

game.bindToUpdate((dt) => {
    const input = game.Input;

    if (input.isKeyPressed("h")) {
        game.Debug.toggle();
    }

    if (input.isMouseDown(2) || input.isPointerLocked()) {
        const delta = input.getMouseDelta();
        yaw -= delta.x * 0.004;
        pitch = clamp(pitch + delta.y * 0.004, 0.08, 1.35);
    }

    const wheel = input.getWheelDelta();
    if (wheel !== 0) {
        zoom = clamp(zoom + wheel * 0.005, 4, 28);
    }

    if (playerCC.controller && player.collider && player.rigidBody) {
        const forward = Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
        const right = Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
        const moveDir = Vector3(0, 0, 0);

        if (input.isKeyDown("w")) moveDir.add(forward);
        if (input.isKeyDown("s")) moveDir.sub(forward);
        if (input.isKeyDown("d")) moveDir.add(right);
        if (input.isKeyDown("a")) moveDir.sub(right);

        const speed = input.isKeyDown("shift") ? 14 : 6.5;
        const isMoving = moveDir.lengthSq() > 0;
        if (isMoving) {
            moveDir.normalize().multiplyScalar(speed);
            player.setRotation(0, Math.atan2(moveDir.x, moveDir.z), 0);
        }

        player.play(isMoving ? "Run" : "Idle");

        if (playerCC.grounded && verticalVelocity < 0) {
            verticalVelocity = -0.5;
        }
        if (input.isKeyPressed(" ") && playerCC.grounded) {
            verticalVelocity = JUMP_SPEED;
        }
        verticalVelocity += GRAVITY * dt;

        const desired = {
            x: moveDir.x * dt,
            y: verticalVelocity * dt,
            z: moveDir.z * dt
        };

        playerCC.controller.computeColliderMovement(player.collider, desired, 8);
        const corrected = playerCC.controller.computedMovement();
        const pos = player.rigidBody.translation();
        player.setPosition(pos.x + corrected.x, pos.y + corrected.y, pos.z + corrected.z);
    }

    const target = player.getPosition();
    camera.root.position.set(
        target.x + Math.sin(yaw) * Math.cos(pitch) * zoom,
        target.y + 1.2 + Math.sin(pitch) * zoom,
        target.z + Math.cos(yaw) * Math.cos(pitch) * zoom
    );
    camera.lookAt(Vector3(target.x, target.y + 1.2, target.z));
});

game.Scene.addScene(scene);
game.start();
