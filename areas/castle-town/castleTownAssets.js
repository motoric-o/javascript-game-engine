const KIT = "/models/castle-town";

const model = (name) => `${KIT}/${name}.gltf`;

export const CASTLE_TOWN_ASSETS = {
    wall: {
        moduleWidth: 2,
        storeyHeight: 3.12,
        brick: {
            straight: model("Wall_UnevenBrick_Straight"),
            door: model("Wall_UnevenBrick_Door_Round"),
            windowWide: model("Wall_UnevenBrick_Window_Wide_Round"),
            windowThin: model("Wall_UnevenBrick_Window_Thin_Round")
        },
        plaster: {
            straight: model("Wall_Plaster_Straight"),
            woodGrid: model("Wall_Plaster_WoodGrid"),
            windowThin: model("Wall_Plaster_Window_Thin_Round"),
            door: model("Wall_Plaster_Door_Round")
        },
        bottomCover: model("Wall_BottomCover")
    },
    corner: {
        brick: model("Corner_Exterior_Brick"),
        wood: model("Corner_Exterior_Wood")
    },
    window: {
        wide: model("Window_Wide_Round1"),
        thin: model("Window_Thin_Round1"),
        wideShutters: model("WindowShutters_Wide_Round_Closed"),
        thinShutters: model("WindowShutters_Thin_Round_Closed")
    },
    door: {
        house: model("Door_1_Round"),
        large: model("Door_8_Round"),
        frame: model("DoorFrame_Round_Brick")
    },
    roof: {
        "4x4": model("Roof_RoundTiles_4x4"),
        "4x6": model("Roof_RoundTiles_4x6"),
        "4x8": model("Roof_RoundTiles_4x8"),
        "6x6": model("Roof_RoundTiles_6x6"),
        "6x8": model("Roof_RoundTiles_6x8"),
        "8x8": model("Roof_RoundTiles_8x8"),
        tower: model("Roof_Tower_RoundTiles")
    },
    chimney: [model("Prop_Chimney"), model("Prop_Chimney2")],
    floor: {
        street: model("Floor_UnevenBrick"),
        plaza: model("Floor_Brick"),
        tileSize: 2
    },
    ground: {
        color: 0x1c1a18,
        roughness: 1
    },
    props: {
        wagon: model("Prop_Wagon"),
        crate: model("Prop_Crate"),
        fence: model("Prop_WoodenFence_Single"),
        fenceExtension: model("Prop_WoodenFence_Extension1"),
        metalFence: model("Prop_MetalFence_Simple"),
        metalFenceOrnament: model("Prop_MetalFence_Ornament"),
        support: model("Prop_Support"),
        curb: model("Prop_ExteriorBorder_Straight1"),
        stairs: model("Stairs_Exterior_Straight"),
        bricks: [model("Prop_Brick1"), model("Prop_Brick2"), model("Prop_Brick3"), model("Prop_Brick4")],
        vines: [model("Prop_Vine1"), model("Prop_Vine2"), model("Prop_Vine5"), model("Prop_Vine6")]
    },
    lamp: {
        color: 0xffa04a,
        intensity: 14,
        distance: 11
    }
};
