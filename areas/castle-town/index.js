import Game from "../../engine/Game.js";
import { createCastleTownArea } from "./CastleTownArea.js";

const game = new Game({
    clearColor: 0x0a0d14,
    startScene: "area-2-castle-town",
    debug: false
});

await game.init();

const castleTown = await createCastleTownArea(game);
game.Scene.addScene(castleTown.scene);
game.start();

window.castleTown = castleTown;
