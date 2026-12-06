/** AIGEN
 * prompt 1: make a branch to test these new features. Make a scenario like the current index.js, but now adjusted for the new version of the engine (Rapier3D, CharacterController child GameObject, GameCamera.raycast(), sensors, slopes/stairs)
 * prompt 2: Before committing, update index js to test these new features (EventManager, Environment, DebugManager)
 * prompt 3: add bonfire ember + crate-kick spark ParticleEmitter tests in index.js
 * prompt 4: add more scenarios in the scene to test followTarget persistent trail and SaveManager save/load
 * prompt 5: make one more trail that's not persistent for the player to test the local space particles
 * prompt 6: add a separated pathfinding test section at the bottom of index.js for Navigation and NavAgent
 * prompt 7: replace the player with the Warrior model and make a bunch of orc enemies follow the player; both can attack
 *           and die by disappearing immediately. Keep it simple, focus on the animation loader
 */
import * as THREE from "three";
import Game from "./engine/Game.js";
import GameScene from "./engine/GameObjects/Scene/GameScene.js";
import Environment from "./engine/GameObjects/Scene/Environment.js";
import GameCamera from "./engine/GameObjects/3D/GameCamera.js";
import PhysicalObject from "./engine/GameObjects/3D/PhysicalObject.js";
import CharacterController from "./engine/GameObjects/Physics/CharacterController.js";
import Debris from "./engine/GameObjects/3D/Debris.js";
import ParticleEmitter from "./engine/GameObjects/3D/Particle.js";
import UIElement from "./engine/GameObjects/UI/UIElement.js";
/** AIGEN
 * prompt: import ShaderLibrary and gsap for the post-processing & shaders test section
 */
import ShaderLibrary from "./engine/Rendering/ShaderLibrary.js";
import gsap from "gsap";
import Navigation from "./engine/Core/Navigation.js";
import NavAgent from "./engine/GameObjects/AI/NavAgent.js";
import { Vector3, clamp } from "./engine/Util/Math.js";
import { R15_MASKS, listRigBones, makePoseClip } from "./engine/Util/index.js";
import ModelObject from "./engine/GameObjects/3D/ModelObject.js";

const game = new Game({
    clearColor: 0x16162a,
    startScene: "rapier-test",
    debug: true
});
await game.init();

const camera = new GameCamera();

// Environment (Lighting + Fog + Background)
const env = new Environment()
    .setBackground(new THREE.Color(0x16162a))
    .setFog(0x16162a, 14, 42);

env.addAmbientLight(0x9ca3af, 0.45);
const sunLight = env.addDirectionalLight(0xfff1e0, 1.25, Vector3(10, 18, 12), {
    castShadow: true,
    mapSize: 2048,
    extent: 20
});
// Warm bonfire-style PointLight at the checkpoint sensor zone
env.addPointLight(0xff7b29, 3.0, Vector3(0, 1.4, -7), 12, 2, true);

// DebugManager helpers
game.Debug.addGrid(28, 28);
game.Debug.addAxes(3);
game.Debug.addShadowHelper(sunLight);

const scene = new GameScene("rapier-test", camera, env);

function createBox({ size = [1, 1, 1], pos = [0, 0, 0], rot = [0, 0, 0], color = 0x4cc9f0, restitution = 0.25, mass = 1, debrisTimeout = null }) {
    const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(...size),
        new THREE.MeshStandardMaterial({ color })
    );
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const obj = debrisTimeout != null ? new Debris(mesh, debrisTimeout) : new PhysicalObject(mesh);
    obj.setRestitution(restitution);
    obj.setMass(mass);
    return obj;
}

// Static Floor
const floor = createBox({ size: [28, 0.5, 28], pos: [0, -0.25, 0], color: 0x2b2d42, restitution: 0.3 });
scene.addStaticObject(floor);

// Stairs to test CharacterController auto-step
for (let i = 0; i < 5; i++) {
    const step = createBox({
        size: [4, 0.3, 1.0],
        pos: [-6, 0.15 + i * 0.3, -4 - i * 1.0],
        color: 0x475569
    });
    scene.addStaticObject(step);
}

// Ramp to test CharacterController slope climb & ground snap
const ramp = createBox({
    size: [4, 0.3, 7],
    pos: [6, 1.0, -5],
    rot: [0.32, 0, 0],
    color: 0x64748b
});
scene.addStaticObject(ramp);

/** AIMOD
 * prompt: the world doesn't have the checkpoint zone yet, can you add that so I can test it as well?
 */
// Sensor Trigger Zone (Souls-like Bonfire / Checkpoint Zone at z = -7)
const sensorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(3, 1.6, 3),
    new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x22c55e,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.45
    })
);
sensorMesh.position.set(0, 0.8, -7);

// Visual bonfire marker inside the checkpoint zone so it's easy to spot
const bonfireCore = new THREE.Mesh(
    new THREE.ConeGeometry(0.35, 1.1, 6),
    new THREE.MeshStandardMaterial({
        color: 0xff7b29,
        emissive: 0xff5500,
        emissiveIntensity: 1.5
    })
);
bonfireCore.position.set(0, -0.2, 0);
sensorMesh.add(bonfireCore);

const sensorZone = new PhysicalObject(sensorMesh).setCanCollide(false);
scene.addStaticObject(sensorZone);

/** AIGEN
 * prompt: Want me to add a quick bonfire ember + crate-kick spark test in index.js before committing? / yes lets do that
 */
// Continuous bonfire embers at the checkpoint zone
const bonfireEmbers = new ParticleEmitter({
    position: Vector3(0, 0.9, -7),
    maxParticles: 120,
    rate: 25,
    lifetimeMin: 0.8,
    lifetimeMax: 1.8,
    speedMin: 0.8,
    speedMax: 2.0,
    direction: Vector3(0, 1, 0),
    spread: 0.45,
    spawnRadius: 0.35,
    gravity: Vector3(0, 0.4, 0),
    startColor: 0xffe066,
    endColor: 0xff3300,
    size: 0.14
});
scene.addObject(bonfireEmbers);

// One-shot burst sparks for crate kicks (persistent so rapid kicks don't teleport existing sparks)
const hitSparks = new ParticleEmitter({
    maxParticles: 200,
    rate: 0,
    emitting: false,
    persistent: true,
    lifetimeMin: 0.25,
    lifetimeMax: 0.55,
    speedMin: 3.0,
    speedMax: 7.0,
    direction: Vector3(0, 1, 0),
    spread: 1.2,
    gravity: Vector3(0, -14, 0),
    startColor: 0xffffaa,
    endColor: 0xff5500,
    size: 0.12
});
scene.addObject(hitSparks);

/** AIGEN
 * prompt 7: replace the player with the Warrior model (animated ModelObject)
 */
// Measure only the skinned body: props attached to bones (e.g. the Warrior's sword in T-pose)
// stick out below the feet and would make the model too small and sink the collider into the floor.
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

// Load a rigged GLTF character, scale it to `height`, give it a capsule collider and its animation clips.
// The model's origin is at its feet, so setPosition() places the feet.
async function spawnCharacter(url, height, radius = 0.4) {
    const root = await game.Assets.instantiate(url);
    const model = new ModelObject(root);

    root.scale.setScalar(height / getBodyHeight(root));

    // AIMOD: explicit offset puts the capsule bottom exactly at the feet (origin), not at the bounding-box center
    model.setColliderShape("capsule", {
        halfHeight: Math.max(height / 2 - radius, 0.05),
        radius,
        offset: { x: 0, y: height / 2, z: 0 }
    });
    model.setAnimations(await game.Assets.getAnimations(url));
    return model;
}

const PLAYER_SPAWN = Vector3(0, 0.2, 4);
const player = await spawnCharacter("/models/TestKnight/TestKnight.glb", 1.8);
player.setPosition(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_SPAWN.z);
player.play("Idle");

/** AIGEN
 * prompt: log Knight3 rig bones and register masked lower-body clips + procedural Block_Upper pose for layering test
 */
listRigBones(player.root);
player.createMaskedAnimation("Walk", "Walk_Lower", R15_MASKS.UPPER_BODY, { exclude: true });
player.createMaskedAnimation("Idle", "Idle_Lower", R15_MASKS.UPPER_BODY, { exclude: true });
player.addAnimation(makePoseClip("Block_Upper", {
    UpperTorso: [{ time: 0, rot: [0, -15, 0] }],
    LeftUpperArm: [{ time: 0, rot: [-65, 35, 0] }],
    LeftLowerArm: [{ time: 0, rot: [-45, 0, 0] }],
    RightUpperArm: [{ time: 0, rot: [-20, -10, 15] }]
}, { referenceRoot: player.root, degrees: true }));

/** AIGEN
 * prompt: give the Knight a sword and shield from the Dungeon pack using attachToBone
 */
const rightHandBone = player.getBone("RightHand") ? "RightHand" : "mixamorig:RightHand";
const leftHandBone = player.getBone("LeftHand") ? "LeftHand" : "mixamorig:LeftHand";
const playerSword = player.attachToBone(rightHandBone, await game.Assets.instantiate("/models/Dungeon/weapon-sword.glb"), {
    position: [0, 0.07, -0.1],
    rotation: [-Math.PI / 2, 0, 0],
    scale: 2.2
});
const playerShield = player.attachToBone(leftHandBone, await game.Assets.instantiate("/models/Dungeon/shield-round.glb"), {
    position: [0.08, 0.06, 0],
    rotation: [-Math.PI / 2, Math.PI / 2, 0],
    scale: 2
});

const playerCC = new CharacterController("PlayerCC")
    .setOffset(0.02)
    .setMaxSlopeClimbAngle(45 * Math.PI / 180)
    .setMinSlopeSlideAngle(30 * Math.PI / 180)
    .setAutoStep(0.4, 0.25, true)
    .setSnapToGround(0.35)
    .setApplyImpulsesToDynamicBodies(true);

player.addChild(playerCC);
scene.addObject(player);

const goblin = await spawnCharacter("/models/Goblin/Goblin.glb", 1.5);
const goblinCC = new CharacterController("GoblinCC")
    .setOffset(0.02)
    .setMaxSlopeClimbAngle(45 * Math.PI / 180)
    .setMinSlopeSlideAngle(30 * Math.PI / 180)
    .setAutoStep(0.4, 0.25, true)
    .setSnapToGround(0.35)
    .setApplyImpulsesToDynamicBodies(true);

goblin.addChild(goblinCC);
scene.addObject(goblin);
goblin.setPosition(2.5, 0.2, 4);

// Goblin loops: Idle once, then Slash once, forever
const goblinCycle = () => goblin.playOnce("Idle", 0.2, () => goblin.playOnce("SwordAndShieldSlash", 0.2, goblinCycle));
goblinCycle();

const knight2 = await spawnCharacter("/models/Knight2/Knight2.glb", 1.8);
knight2.addChild(new CharacterController("Knight2CC")
    .setOffset(0.02)
    .setAutoStep(0.4, 0.25, true)
    .setSnapToGround(0.35));
knight2.setPosition(-2.5, 0.2, 4);
scene.addObject(knight2);

// Knight2 loops: CrouchedWalking once, then PunchCombo once, forever
const knight2Cycle = () => knight2.playOnce("CrouchedWalking", 0.2, () => knight2.playOnce("PunchCombo", 0.2, knight2Cycle));
knight2Cycle();

/** AIGEN
 * prompt: load Bandit test rig to the left of knight2
 */
const bandit = await spawnCharacter("/models/Bandit/Bandit.glb", 1.8);
bandit.addChild(new CharacterController("BanditCC")
    .setOffset(0.02)
    .setAutoStep(0.4, 0.25, true)
    .setSnapToGround(0.35));
bandit.setPosition(-4.5, 0.2, 4);
scene.addObject(bandit);
if (bandit.hasAnimation("Jog")) {
    bandit.play("Jog");
} else if (bandit.getAnimationNames().length > 0) {
    bandit.play(bandit.getAnimationNames()[0]);
}





/** AIGEN
 * prompt: add more scenarios in the scene to test followTarget persistent trail
 */
// Persistent trail following the player's feet
const playerTrail = new ParticleEmitter({
    maxParticles: 150,
    rate: 30,
    persistent: true,
    followTarget: player,
    followOffset: Vector3(0, 0.05, 0), // AIMOD: player origin is now at the feet
    lifetimeMin: 0.35,
    lifetimeMax: 0.75,
    speedMin: 0.1,
    speedMax: 0.4,
    direction: Vector3(0, 1, 0),
    spread: 0.8,
    spawnRadius: 0.15,
    gravity: Vector3(0, 0.2, 0),
    startColor: 0x38bdf8,
    endColor: 0x1e3a8a,
    size: 0.11
});
scene.addObject(playerTrail);

/** AIGEN
 * prompt: make one more trail that's not persistent for the player to test the local space particles
 */
// Non-persistent (local-space) aura parented directly to player via addChild()
const playerAura = new ParticleEmitter({
    maxParticles: 80,
    rate: 20,
    persistent: false,
    lifetimeMin: 0.4,
    lifetimeMax: 0.8,
    speedMin: 0.3,
    speedMax: 0.8,
    direction: Vector3(0, 1, 0),
    spread: 0.5,
    spawnRadius: 0.45,
    gravity: Vector3(0, 0.2, 0),
    startColor: 0xc084fc,
    endColor: 0x6b21a8,
    size: 0.12
});
player.addChild(playerAura);

/** AIGEN
 * prompt: I got one more feature to test, the UIManager and elements, that was my teammate's work and I just merged and wired it, generate codes to test the new UIManager and UIElement feature
 */
// UIManager & UIElement test (HUD, Bonfire Banner, Interactive Button)
const hudStatus = new UIElement("hudStatus", {
    tag: "div",
    text: "Crates Kicked: 0",
    interactive: false,
    style: {
        top: "12px",
        right: "14px",
        padding: "8px 12px",
        background: "rgba(15, 23, 42, 0.75)",
        color: "#f8fafc",
        fontFamily: "monospace",
        fontSize: "13px",
        borderRadius: "6px",
        border: "1px solid rgba(148, 163, 184, 0.3)"
    }
});

const bonfireBanner = new UIElement("bonfireBanner", {
    tag: "div",
    text: "BONFIRE ZONE ACTIVE",
    interactive: false,
    visible: false,
    style: {
        bottom: "48px",
        left: "50%",
        transform: "translateX(-50%)",
        padding: "10px 24px",
        background: "rgba(0, 0, 0, 0.72)",
        color: "#facc15",
        fontFamily: "serif",
        fontSize: "20px",
        letterSpacing: "3px",
        borderTop: "1px solid #facc15",
        borderBottom: "1px solid #facc15"
    }
});

const debugToggleBtn = new UIElement("debugToggleBtn", {
    tag: "button",
    text: "Toggle Debug (H)",
    interactive: true,
    style: {
        bottom: "14px",
        right: "14px",
        padding: "8px 14px",
        background: "#1e293b",
        color: "#e2e8f0",
        fontFamily: "monospace",
        fontSize: "12px",
        border: "1px solid #475569",
        borderRadius: "6px",
        cursor: "pointer"
    }
})
    .bindClick(() => {
        game.Debug.toggle();
    })
    .bindHover((el) => {
        el.setStyle("background", "#334155");
    })
    .bindHoverEnd((el) => {
        el.setStyle("background", "#1e293b");
    });

game.UIManager
    .addElement(hudStatus)
    .addElement(bonfireBanner)
    .addElement(debugToggleBtn);

// EventManager listeners (test on / once / emit + UIManager updates)
let kickCount = 0;
game.Event.on("checkpoint:entered", () => {
    console.log("[EventManager] checkpoint:entered -> Bonfire zone active!");
    sensorMesh.material.color.setHex(0xfacc15);
    game.UIManager.show("bonfireBanner");
});
game.Event.on("checkpoint:exited", () => {
    console.log("[EventManager] checkpoint:exited -> Left bonfire zone.");
    sensorMesh.material.color.setHex(0x22c55e);
    game.UIManager.hide("bonfireBanner");
});
game.Event.once("checkpoint:firstVisit", () => {
    console.log("[EventManager.once] First time reaching the bonfire! (Will not fire again)");
});
game.Event.on("crate:kicked", (count) => {
    console.log(`[EventManager] crate:kicked -> Total kicks: ${count}`);
    hudStatus.setText(`Crates Kicked: ${count}`);
});

player.bindOnCollision((self, other) => {
    if (other === sensorZone) {
        game.Event.fire("checkpoint:entered");
        game.Event.fire("checkpoint:firstVisit");
    }
});
player.bindOnCollisionEnded((self, other) => {
    if (other === sensorZone) {
        game.Event.fire("checkpoint:exited");
    }
});

// Interactive Dynamic Crates (pushable by CharacterController or kickable via camera.raycast)
const crates = [];
const crateColors = [0xf59e0b, 0xef4444, 0x10b981, 0xa855f7, 0xec4899];
for (let i = 0; i < 5; i++) {
    const crate = createBox({
        size: [1.1, 1.1, 1.1],
        pos: [-3 + i * 1.5, 0.55 + (i % 2) * 1.2, -1.5],
        color: crateColors[i],
        mass: 1.2,
        restitution: 0.4
    });
    crates.push(crate);
    scene.addObject(crate);
}

// Dynamic duck: falls and gets knocked around
const duckRoot = await game.Assets.instantiate("/models/Duck.glb");
const duck = new ModelObject(duckRoot);
duck.setPosition(2, 3, 0);
scene.addObject(duck);

// Orbit Camera & Custom Player Movement State
let yaw = 0;
let pitch = 0.38;
let zoom = 10;
let verticalVelocity = 0;
const GRAVITY = -22;
const JUMP_SPEED = 8.5;

/** AIGEN
 * prompt 7: player sword attack (F) kills orcs in front; the player can't die (orc hits only show sparks)
 */
const PLAYER_ATTACK_RANGE = 2.2;
const PLAYER_HIT_DELAY = 0.35; // seconds into the swing when the hit lands
let playerAttacking = false;
let playerRolling = false;
let rollMoveTimer = 0;
let rollDir = Vector3(0, 0, 1);
let playerHitTimer = -1;

function startPlayerAttack() {
    playerAttacking = true;
    playerHitTimer = PLAYER_HIT_DELAY;
    player.playOnce("SwordSeq1", 0.1, () => {
        playerAttacking = false;
    });
}

function startPlayerRoll(dir) {
    playerRolling = true;
    rollMoveTimer = 0.55;
    if (dir && dir.lengthSq() > 0) {
        rollDir.copy(dir).normalize();
        player.setRotation(0, Math.atan2(rollDir.x, rollDir.z), 0);
    } else {
        const yaw = player.root.rotation.y;
        rollDir.set(Math.sin(yaw), 0, Math.cos(yaw));
    }
    player.stopAllOverlays(0.08);
    player.playOnce("Roll", 0.08, () => {
        playerRolling = false;
    });
}

/** AIGEN
 * prompt: make the attack not use direction but a hitbox in front
 */
// Sword hitbox: 1.6 wide, 1.8 tall, PLAYER_ATTACK_RANGE deep, starting just in front of the Warrior's body
const HITBOX_HALF = Vector3(0.8, 0.9, PLAYER_ATTACK_RANGE / 2);
const HITBOX_START = 0.3; // distance from the player's center to the front face of the body

// Debug view of the hitbox (only flashes while the DebugManager is on)
const hitboxMesh = new THREE.Mesh(
    new THREE.BoxGeometry(HITBOX_HALF.x * 2, HITBOX_HALF.y * 2, HITBOX_HALF.z * 2),
    new THREE.MeshBasicMaterial({ color: 0xff3b3b, wireframe: true })
);
hitboxMesh.visible = false;
scene.root.add(hitboxMesh);

function landPlayerHit() {
    const pos = player.getPosition();
    // Use the quaternion (not rotation.y) so facing is correct at any angle
    const rot = player.root.quaternion.clone();
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(rot);
    forward.y = 0;
    forward.normalize();

    const reach = HITBOX_START + HITBOX_HALF.z;
    const center = Vector3(pos.x + forward.x * reach, pos.y + HITBOX_HALF.y, pos.z + forward.z * reach);

    if (game.Debug.enabled) {
        hitboxMesh.position.copy(center);
        hitboxMesh.quaternion.copy(rot);
        hitboxMesh.visible = true;
        setTimeout(() => { hitboxMesh.visible = false; }, 150);
    }

    const hitObjects = game.Physics.overlapBox(center, HITBOX_HALF, rot, player);

    for (const orc of [...orcs]) { // copy: killOrc() removes from the list
        if (hitObjects.includes(orc.model)) {
            killOrc(orc);
        }
    }
}

// The player can't die: an orc hit only shows sparks
function hitPlayer() {
    const p = player.getPosition();
    hitSparks.setPosition(p.x, p.y + 1.2, p.z).burst(15);
    console.log("[Combat] Player was hit by an orc!");
}

console.log(
    "[Rapier3D + EventManager + Environment + DebugManager Test Controls]\n" +
    "  WASD         : Move capsule (custom CharacterController physics)\n" +
    "  Shift        : Sprint\n" +
    "  Space        : Roll (TestKnight Roll clip)\n" +
    "  Ctrl         : Jump (uses playerCC.grounded)\n" +
    "  B (Hold)     : Block (tests Block_Upper overlay + Walk_Lower)\n" +
    "  Right-Drag   : Orbit camera\n" +
    "  L            : Toggle Pointer Lock\n" +
    "  H            : Toggle DebugManager (overlay, Rapier wireframes, grid/axes/shadow helpers)\n" +
    "  Scroll Wheel : Zoom camera\n" +
    "  Left-Click   : camera.raycast() (kick crate via applyImpulse + emit event, or spawn Debris)\n" +
    "  F            : Sword attack (kills orcs in front of the Warrior)\n" +
    "  Try walking up the stairs (left), ramp (right), and lit bonfire sensor zone (back)!"
);

game.bindToUpdate((dt) => {
    const input = game.Input;

    // 0. DebugManager toggle ('H' key)
    if (input.isKeyPressed("h")) {
        game.Debug.toggle();
        console.log(`[DebugManager] enabled = ${game.Debug.enabled}`);
    }

    /** AIGEN
     * prompt: add SaveManager save/load test (K = save, R = load)
     */
    if (input.isKeyPressed("k")) {
        const pos = player.getPosition();
        game.Saves.save("testSlot", {
            pos: { x: pos.x, y: pos.y, z: pos.z },
            kickCount
        });
        console.log(`[SaveManager] Saved slot "testSlot" at (${pos.x.toFixed(1)}, ${pos.y.toFixed(1)}, ${pos.z.toFixed(1)}), kicks=${kickCount}`);
    }

    if (input.isKeyPressed("r")) {
        const saved = game.Saves.load("testSlot");
        if (saved) {
            player.setPosition(saved.pos.x, saved.pos.y, saved.pos.z);
            kickCount = saved.kickCount ?? 0;
            hudStatus.setText(`Crates Kicked: ${kickCount}`);
            console.log(`[SaveManager] Loaded slot "testSlot"!`);
        } else {
            console.log(`[SaveManager] No save found in "testSlot". Press K to save first.`);
        }
    }

    // 1. Cursor Lock toggle ('L' key: free cursor vs center-locked camera orbit)
    if (input.isKeyPressed("l")) {
        input.setCursorLocked(!input.cursorLocked);
        game.UIManager.setCursorVisible(!game.UIManager.cursorVisible);
        console.log(`Cursor Lock ${input.cursorLocked ? "ON (centered + free look)" : "OFF (free cursor)"}`);
    }

    // 2. Camera Orbit via mouseDelta (when Cursor Lock is ON OR Right-Mouse held)
    if (input.cursorLocked || input.isMouseDown(2)) {
        const delta = input.getMouseDelta();
        yaw -= delta.x * 0.004;
        pitch = clamp(pitch + delta.y * 0.004, 0.08, 1.35);
    }

    // 3. Camera Zoom via wheelDelta
    const wheel = input.getWheelDelta();
    if (wheel !== 0) {
        zoom = clamp(zoom + wheel * 0.005, 4, 22);
    }

    // 4. Custom CharacterController Movement (Option B: driven directly in game script)
    if (playerCC.controller && player.collider && player.rigidBody) {
        const forward = Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
        const right = Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
        const moveDir = Vector3(0, 0, 0);

        // AIMOD: no movement mid-swing or mid-roll
        const canAct = !playerAttacking && !playerRolling;

        if (canAct) {
            if (input.isKeyDown("w")) moveDir.add(forward);
            if (input.isKeyDown("s")) moveDir.sub(forward);
            if (input.isKeyDown("d")) moveDir.add(right);
            if (input.isKeyDown("a")) moveDir.sub(right);
        }

        const speed = input.isKeyDown("shift") ? 9.5 : 5.5;
        const isMoving = moveDir.lengthSq() > 0;
        if (isMoving) {
            moveDir.normalize().multiplyScalar(speed);
            // AIGEN: turn the Warrior to face where it walks (model faces +Z)
            player.setRotation(0, Math.atan2(moveDir.x, moveDir.z), 0);
        } else if (playerRolling && rollMoveTimer > 0) {
            rollMoveTimer -= dt;
            // Propel along captured roll direction for the active burst window
            moveDir.copy(rollDir).multiplyScalar(6.8);
        }

        /** AIGEN
         * prompt 7: pick the Warrior animation from the movement state, plus Space roll and B block overlay
         */
        const isBlocking = canAct && input.isKeyDown("b");
        if (canAct && input.isKeyPressed(" ")) {
            startPlayerRoll(moveDir);
        } else if (canAct && input.isKeyPressed("f")) {
            startPlayerAttack();
        } else if (isBlocking) {
            player.play(isMoving ? "Walk_Lower" : "Idle_Lower", 0.12);
            if (!player.hasOverlay("upper")) {
                player.playOverlay("upper", "Block_Upper", { fadeTime: 0.12, loop: true });
            }
        } else if (canAct) {
            if (player.hasOverlay("upper")) {
                player.stopOverlay("upper", 0.12);
            }
            player.play(isMoving ? (input.isKeyDown("shift") ? "Sprint" : "Walk") : "Idle");
        }

        if (playerHitTimer > 0) {
            playerHitTimer -= dt;
            if (playerHitTimer <= 0) {
                landPlayerHit();
            }
        }

        // USER
        if (playerCC.grounded && verticalVelocity < 0) {
            verticalVelocity = -0.5; // small downward bias to keep ground snap engaged
        }

        if (canAct && input.isKeyPressed("control") && playerCC.grounded) {
            verticalVelocity = JUMP_SPEED;
            console.log("Jump!");
        }

        verticalVelocity += GRAVITY * dt;

        const desiredTranslation = {
            x: moveDir.x * dt,
            y: verticalVelocity * dt,
            z: moveDir.z * dt
        };

        playerCC.controller.computeColliderMovement(player.collider, desiredTranslation, 8);
        const corrected = playerCC.controller.computedMovement();
        const pos = player.rigidBody.translation();
        player.setPosition(pos.x + corrected.x, pos.y + corrected.y, pos.z + corrected.z);
    }

    // 5. Left-Click camera.raycast() (kick crate via applyImpulse or spawn Debris)
    if (input.isMousePressed(0)) {
        const ndc = input.getMouseNDC();
        const hit = camera.raycast(ndc, 80, player);

        if (hit && hit.object) {
            if (crates.includes(hit.object)) {
                const kickDir = hit.point.clone().sub(camera.root.position).normalize();
                hit.object.applyImpulse(Vector3(kickDir.x * 9, 4.5, kickDir.z * 9));
                hit.object.setAngularVelocity(2, 3, -2);
                hitSparks.setPosition(hit.point.x, hit.point.y, hit.point.z).burst(25);
                kickCount += 1;
                game.Event.fire("crate:kicked", kickCount);
            } else if (hit.object.static) {
                const p = hit.point;
                const spawned = createBox({
                    size: [0.65, 0.65, 0.65],
                    pos: [p.x, p.y + 3.0, p.z],
                    color: 0xfacc15,
                    mass: 1.0,
                    restitution: 0.55,
                    debrisTimeout: 5.0
                });
                spawned.setAngularVelocity(1.5, 2.0, 1.0);
                game.addObject(spawned);
                console.log(`Spawned Debris at (${p.x.toFixed(2)}, ${p.z.toFixed(2)}) via camera.raycast()`);
            }
        }
    }

    // 6. Position Orbit Camera around Player

    if (!game.Cutscene.isPlaying) {
        const target = player.getPosition();
        camera.root.position.set(
            target.x + Math.sin(yaw) * Math.cos(pitch) * zoom,
            target.y + Math.sin(pitch) * zoom + 1.8, // AIMOD: player origin is now at the feet (+1.0)
            target.z + Math.cos(yaw) * Math.cos(pitch) * zoom
        );

        camera.lookAt(Vector3(target.x, target.y + 1.4, target.z));
    }
});

// ==================== PATHFINDING TEST SECTION ====================
/** AIGEN
 * prompt: try to add it in a quite separated section of script, like at the bottom and marked with a comment indicating the only pathfinding code section
 */
const navigation = new Navigation();
const navGeo = new THREE.PlaneGeometry(26, 26, 12, 12);
navGeo.rotateX(-Math.PI / 2);
navigation.loadNavMesh("arena", navGeo);

/** AIGEN
 * prompt 7: a bunch of animated orc enemies (character-orc.glb) chasing the player with NavAgent; they attack when close
 */
const ORC_URL = "/models/Dungeon/character-orc.glb";
const ORC_SPAWNS = [[8, -8], [-8, -8], [9, 6], [-9, 5]];
const ORC_SPEED = 3.6;
const ORC_ATTACK_RANGE = 1.9;
const ORC_ATTACK_COOLDOWN = 1.6;
const ORC_HIT_DELAY = 0.35;

const orcs = [];

for (const [x, z] of ORC_SPAWNS) {
    const model = await spawnCharacter(ORC_URL, 1.7, 0.35);
    model.setPosition(x, 0.2, z);

    const cc = new CharacterController("OrcCC")
        .setOffset(0.02)
        .setMaxSlopeClimbAngle(45 * Math.PI / 180)
        .setSnapToGround(0.35);

    const nav = new NavAgent("OrcNav")
        .setZone("arena")
        .setStoppingDistance(1.6)
        .setRepathInterval(0.25);

    model.addChild(cc);
    model.addChild(nav);
    model.play("idle");
    scene.addObject(model);

    orcs.push({ model, cc, nav, verticalVel: 0, attacking: false, cooldown: 0, hitTimer: -1 });
}

// Orcs die by disappearing immediately (the game loop unregisters and removes destroyed objects)
function killOrc(orc) {
    const p = orc.model.getPosition();
    hitSparks.setPosition(p.x, p.y + 1.0, p.z).burst(25);
    orc.model.destroy();
    orcs.splice(orcs.indexOf(orc), 1);
    console.log(`[Combat] Orc slain! ${orcs.length} left.`);
}

game.bindToUpdate((dt) => {
    const playerPos = player.getPosition();

    for (const orc of orcs) {
        const { model, cc, nav } = orc;
        if (!cc.controller || !model.collider || !model.rigidBody) {
            continue;
        }

        const pos = model.getPosition();
        const dx = playerPos.x - pos.x;
        const dz = playerPos.z - pos.z;
        const distToPlayer = Math.hypot(dx, dz);

        // Chase (stand still while swinging)
        let steerDir = Vector3(0, 0, 0);
        if (!orc.attacking) {
            nav.setTarget(Vector3(playerPos.x, 0, playerPos.z));
            steerDir = nav.update(dt, navigation);
        }
        const isMoving = steerDir.lengthSq() > 0;

        if (cc.grounded && orc.verticalVel < 0) {
            orc.verticalVel = -0.5;
        }
        orc.verticalVel += GRAVITY * dt;

        const desired = {
            x: steerDir.x * ORC_SPEED * dt,
            y: orc.verticalVel * dt,
            z: steerDir.z * ORC_SPEED * dt
        };

        cc.controller.computeColliderMovement(model.collider, desired, 8);
        const corrected = cc.controller.computedMovement();
        const bodyPos = model.rigidBody.translation();
        model.setPosition(bodyPos.x + corrected.x, bodyPos.y + corrected.y, bodyPos.z + corrected.z);

        // Face the walk direction, or the player when standing next to them
        if (isMoving) {
            model.setRotation(0, Math.atan2(steerDir.x, steerDir.z), 0);
        } else if (distToPlayer > 0.01) {
            model.setRotation(0, Math.atan2(dx, dz), 0);
        }

        // Attack when close, otherwise walk/idle
        orc.cooldown -= dt;
        if (!orc.attacking && distToPlayer <= ORC_ATTACK_RANGE && orc.cooldown <= 0) {
            orc.attacking = true;
            orc.cooldown = ORC_ATTACK_COOLDOWN;
            orc.hitTimer = ORC_HIT_DELAY;
            model.playOnce("attack-melee-right", 0.1, () => {
                orc.attacking = false;
            });
        } else if (!orc.attacking) {
            model.play(isMoving ? "walk" : "idle");
        }

        // The swing lands after a short delay; the player can dodge out of range
        if (orc.hitTimer > 0) {
            orc.hitTimer -= dt;
            if (orc.hitTimer <= 0 && distToPlayer <= ORC_ATTACK_RANGE + 0.3) {
                hitPlayer();
            }
        }

        

        
    }
});
// ==================== END PATHFINDING TEST SECTION ====================

// ==================== CUTSCENE TEST SECTION ====================
/** AIGEN
 * prompt: okay now I need a cutscene test, make it within the same index, at the bottom of it and make a comment dividing it into its own section. Also make the cutscene activate on button press instead
 */
const cutsceneBanner = new UIElement("cutsceneBanner", {
    tag: "div",
    text: "ASHEN ARENA — CUTSCENE",
    interactive: false,
    visible: false,
    style: {
        top: "52px",
        left: "50%",
        transform: "translateX(-50%)",
        padding: "10px 28px",
        background: "rgba(0, 0, 0, 0.78)",
        color: "#f8fafc",
        fontFamily: "serif",
        fontSize: "20px",
        letterSpacing: "4px",
        borderTop: "1px solid #94a3b8",
        borderBottom: "1px solid #94a3b8"
    }
});

const playCutsceneBtn = new UIElement("playCutsceneBtn", {
    tag: "button",
    text: "Play Cutscene",
    interactive: true,
    style: {
        bottom: "14px",
        right: "160px",
        padding: "8px 14px",
        background: "#1e293b",
        color: "#e2e8f0",
        fontFamily: "monospace",
        fontSize: "12px",
        border: "1px solid #475569",
        borderRadius: "6px",
        cursor: "pointer"
    }
})
    .bindClick(() => {
        if (game.Cutscene.isPlaying) {
            game.Cutscene.skip();
            return;
        }

        const camStart = camera.root.position.clone();
        const lookTarget = Vector3(0, 1.0, -7);

        game.Cutscene.play((tl) => {
            cutsceneBanner.show();
            playCutsceneBtn.setText("Skip Cutscene");

            tl.to(camera.root.position, {
                x: 6,
                y: 4.5,
                z: -1,
                duration: 2.0,
                ease: "power2.inOut",
                onUpdate: () => camera.lookAt(lookTarget)
            })
                .to(camera.root.position, {
                    x: -6,
                    y: 3.0,
                    z: -11,
                    duration: 2.2,
                    ease: "sine.inOut",
                    onUpdate: () => camera.lookAt(lookTarget)
                })
                .to(camera.root.position, {
                    x: camStart.x,
                    y: camStart.y,
                    z: camStart.z,
                    duration: 1.5,
                    ease: "power2.out",
                    onUpdate: () => camera.lookAt(player.getPosition())
                });
        }, {
            lockInput: true,
            skippable: true,
            onComplete: () => {
                cutsceneBanner.hide();
                playCutsceneBtn.setText("Play Cutscene");
                console.log("[CutsceneManager] Cutscene finished!");
            }
        });
    })
    .bindHover((el) => el.setStyle("background", "#334155"))
    .bindHoverEnd((el) => el.setStyle("background", "#1e293b"));

game.UIManager
    .addElement(cutsceneBanner)
    .addElement(playCutsceneBtn);
// ==================== END CUTSCENE TEST SECTION ====================

// ==================== POST-PROCESSING & SHADERS TEST SECTION ====================
/** AIGEN
 * prompt: write a sectioned test in index.js for post-processing (RenderManager) and custom shaders (ShaderLibrary)
 */
let soulsPresetOn = false;

// 1. Animated Water Pool (ShaderLibrary.water)
const waterGeo = new THREE.PlaneGeometry(10, 10, 48, 48);
waterGeo.rotateX(-Math.PI / 2);
const waterMesh = new THREE.Mesh(waterGeo, ShaderLibrary.water(game.Render));
waterMesh.position.set(-10, 0.08, 2);
scene.root.add(waterMesh);

// 2. Rim-Lit & Dissolvable Target Pillar (ShaderLibrary.rimLight + ShaderLibrary.dissolve)
const rimPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.6, 2.2, 24),
    ShaderLibrary.rimLight(game.Render, { color: 0x334155, rimColor: 0x38bdf8, rimIntensity: 1.8 })
);
rimPillar.position.set(-10, 1.1, -4);
scene.root.add(rimPillar);

const dissolveMat = ShaderLibrary.dissolve(game.Render, { color: 0x64748b, edgeColor: 0xff6a00 });
const dissolveCube = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), dissolveMat);
dissolveCube.position.set(-7, 0.7, -4);
scene.root.add(dissolveCube);

// 3. Custom Fullscreen Damage Flash Effect (pmndrs Effect)
const damageFlashEffect = game.Render.addCustomEffect("damageFlash", {
    uniforms: { uIntensity: 0 },
    fragmentShader: /* glsl */`
        uniform float uIntensity;
        void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
            outputColor = mix(inputColor, vec4(0.65, 0.0, 0.0, 1.0), uIntensity * 0.45);
        }
    `
});
game.Render.setEffectEnabled("damageFlash", false);

// 4. UI Button to toggle "souls" Post-Processing Preset (Bloom + Vignette + ACES + SMAA)
const postProcessBtn = new UIElement("postProcessBtn", {
    tag: "button",
    text: "PostFX: OFF (P)",
    interactive: true,
    style: {
        top: "54px",
        right: "16px",
        padding: "8px 14px",
        background: "#1e293b",
        color: "#f8fafc",
        border: "1px solid #475569",
        borderRadius: "6px",
        fontFamily: "sans-serif",
        fontSize: "13px",
        cursor: "pointer"
    }
})
    .bindClick(() => toggleSoulsPreset())
    .bindHover((el) => el.setStyle("background", "#334155"))
    .bindHoverEnd((el) => el.setStyle("background", "#1e293b"));

game.UIManager.addElement(postProcessBtn);

function toggleSoulsPreset() {
    soulsPresetOn = !soulsPresetOn;
    if (soulsPresetOn) {
        game.Render.usePreset("souls");
        postProcessBtn.setText("PostFX: SOULS (P)");
        console.log("[RenderManager] Enabled 'souls' preset (Bloom + Vignette + ACES + SMAA)");
    } else {
        for (const name of ["bloom", "vignette", "toneMapping", "smaa"]) {
            game.Render.removeEffect(name);
        }
        postProcessBtn.setText("PostFX: OFF (P)");
        console.log("[RenderManager] Disabled post-processing (direct render bypass)");
    }
}

game.bindToUpdate(() => {
    if (game.Input.isKeyPressed("p")) {
        toggleSoulsPreset();
    }

    // Press 'G' to pulse Damage Flash + Dissolve Cube
    if (game.Input.isKeyPressed("g")) {
        game.Render.setEffectEnabled("damageFlash", true);
        const flashUniform = damageFlashEffect.uniforms.get("uIntensity");
        flashUniform.value = 1.0;
        gsap.to(flashUniform, {
            value: 0.0,
            duration: 0.6,
            ease: "power2.out",
            onComplete: () => game.Render.setEffectEnabled("damageFlash", false)
        });

        dissolveMat.uniforms.uProgress.value = 0.0;
        gsap.to(dissolveMat.uniforms.uProgress, {
            value: 1.0,
            duration: 1.4,
            yoyo: true,
            repeat: 1,
            ease: "power1.inOut"
        });
    }
});
// ==================== END POST-PROCESSING & SHADERS TEST SECTION ====================

game.Scene.addScene(scene);
game.start();
