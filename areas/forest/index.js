import Game from "../../engine/Game.js";
import { createForestArea } from "./ForestArea.js";

const game = new Game({
    clearColor: 0x102019,
    startScene: "area-1-forest",
    debug: false
});

await game.init();

const forest = await createForestArea(game);
game.Scene.addScene(forest.scene);
game.start();
