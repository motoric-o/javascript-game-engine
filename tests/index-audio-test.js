import * as THREE from "three";
import Game from "../engine/Game.js";
import GameScene from "../engine/GameObjects/Scene/GameScene.js";
import Environment from "../engine/GameObjects/Scene/Environment.js";
import GameCamera from "../engine/GameObjects/3D/GameCamera.js";
import PhysicalObject from "../engine/GameObjects/3D/PhysicalObject.js";
import AudioObject from "../engine/GameObjects/Audio/AudioObject.js";
import UIElement from "../engine/GameObjects/UI/UIElement.js";
import { Vector3 } from "../engine/Util/Math.js";

function makeWavUrl(seconds, sampleFn, sampleRate = 22050) {
    const n = Math.floor(seconds * sampleRate);
    const view = new DataView(new ArrayBuffer(44 + n * 2));
    const writeText = (offset, text) => [...text].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));

    writeText(0, "RIFF");
    view.setUint32(4, 36 + n * 2, true);
    writeText(8, "WAVEfmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeText(36, "data");
    view.setUint32(40, n * 2, true);

    for (let i = 0; i < n; i++) {
        const sample = Math.max(-1, Math.min(1, sampleFn(i / sampleRate, i / n)));
        view.setInt16(44 + i * 2, sample * 32767, true);
    }

    return URL.createObjectURL(new Blob([view.buffer], { type: "audio/wav" }));
}

const tone = (freq, t) => Math.sin(Math.PI * 2 * freq * t);

const SOUNDS = {
    bgm: makeWavUrl(4, (t) => 0.2 * tone([220, 277, 330, 440][Math.floor(t * 2) % 4], t)),
    hum: makeWavUrl(2, (t) => 0.4 * (tone(110, t) + 0.5 * tone(220, t))),
    click: makeWavUrl(0.1, (t, p) => 0.6 * tone(1200, t) * (1 - p))
};

const game = new Game({ clearColor: 0x101826, startScene: "audio-a", audioShortcuts: { pause: "p" } });
await game.init();

const audio = game.Audio;
const input = game.Input;

function makeBox(size, pos, color) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial({ color }));
    mesh.position.set(...pos);
    return new PhysicalObject(mesh);
}

function makeEnv(color) {
    const env = new Environment().setBackground(new THREE.Color(color));
    env.addAmbientLight(0xffffff, 0.5);
    env.addDirectionalLight(0xffffff, 1.1, Vector3(6, 12, 8));
    return env;
}

const cameraA = new GameCamera();
cameraA.setPosition(0, 2, 8);
const sceneA = new GameScene("audio-a", cameraA, makeEnv(0x101826));
sceneA.addStaticObject(makeBox([30, 0.5, 30], [0, -0.25, 0], 0x1e293b));

const cameraB = new GameCamera();
cameraB.setPosition(0, 2, 8);
const sceneB = new GameScene("audio-b", cameraB, makeEnv(0x2a1030));
sceneB.addStaticObject(makeBox([30, 0.5, 30], [0, -0.25, 0], 0x3b1d3b));

game.Scene.addScene(sceneA);
game.Scene.addScene(sceneB);

const bgm = new AudioObject("bgm", audio.listener, { channel: "bgm", loop: true, volume: 0.5 });
bgm.setBuffer(await audio.loadBuffer(SOUNDS.bgm));
audio.addAudio(bgm);

const click = new AudioObject("click", audio.listener);
click.setBuffer(await audio.loadBuffer(SOUNDS.click));
audio.addAudio(click);

const humBox = makeBox([1, 1, 1], [-4, 0.5, 0], 0xef4444);
const hum = new AudioObject("hum", audio.listener, { positional: true, loop: true, refDistance: 1.5 });
hum.setBuffer(await audio.loadBuffer(SOUNDS.hum));
humBox.addChild(hum);
audio.addAudio(hum);
sceneA.addObject(humBox);

const panelStyle = {
    padding: "10px 14px",
    background: "rgba(15, 23, 42, 0.8)",
    color: "#e2e8f0",
    fontFamily: "monospace",
    fontSize: "12px",
    lineHeight: "1.6",
    borderRadius: "6px",
    whiteSpace: "pre"
};

const help = new UIElement("audioHelp", {
    tag: "div",
    interactive: false,
    style: { ...panelStyle, top: "12px", left: "12px" },
    text: [
        "AUDIO TEST (klik sekali untuk mengaktifkan audio)",
        "A / D       geser kamera kiri-kanan",
        "1           BGM play / stop",
        "2           click (2D)",
        "3           hum 3D di kotak merah play / stop",
        "4           fade BGM ke 0 / ke 0.5",
        "N           pindah scene A <-> B",
        "X           destroy kotak merah",
        "M  - =  P   mute, volume, pause (shortcut engine)"
    ].join("\n")
});

const status = new UIElement("audioStatus", {
    tag: "div",
    interactive: false,
    style: { ...panelStyle, top: "12px", right: "12px" }
});

game.UIManager.addElement(help).addElement(status);

game.bindToUpdate((dt) => {
    const cam = game.camera.root;
    if (input.isKeyDown("a")) cam.position.x -= 5 * dt;
    if (input.isKeyDown("d")) cam.position.x += 5 * dt;

    if (input.isKeyPressed("1")) bgm.isPlaying() ? bgm.stop() : bgm.play();
    if (input.isKeyPressed("2")) audio.play("click");
    if (input.isKeyPressed("3") && !hum.destroyed) hum.isPlaying() ? hum.stop() : hum.play();
    if (input.isKeyPressed("4")) bgm.fadeVolume(bgm.volume > 0 ? 0 : 0.5, 1);
    if (input.isKeyPressed("x")) humBox.destroy();

    if (input.isKeyPressed("n")) {
        game.Scene.enterScene(game.Scene.currentScene.name === "audio-a" ? "audio-b" : "audio-a", game);
    }

    const playing = [...audio.audioStack.values()].filter((a) => a.isPlaying()).map((a) => a.name);

    status.setText([
        `audio     ${audio.unlocked ? "aktif" : "klik dulu"}${audio.isPaused() ? " (paused)" : ""}`,
        `scene     ${game.Scene.currentScene.name}`,
        `master    ${Math.round(audio.masterVolume * 100)}%${audio.muted ? " MUTED" : ""}`,
        `stack     ${audio.audioStack.size}`,
        `playing   ${playing.join(", ") || "-"}`
    ].join("\n"));
});

game.start();

window.__audioTest = { game, audio, bgm, click, hum, humBox, sceneA, sceneB };
