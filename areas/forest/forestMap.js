export const FOREST_ZONE = "area-1-forest";
export const FOREST_ROUTE_CLOSED = false;
export const FOREST_LOOP_BUSHES = {
    spacing: 2.2,
    offset: 2.15,
    startT: 0.04,
    endT: 0.96,
    scale: 0.95
};

export const FOREST_POLYGON = [
    { x: -16.0, z: -27.0 },
    { x: -11.0, z: -29.0 },
    { x: -5.0, z: -27.0 },
    { x: 0.0, z: -29.0 },
    { x: 6.0, z: -27.0 },
    { x: 12.0, z: -28.0 },
    { x: 16.0, z: -22.0 },
    { x: 15.0, z: -14.0 },
    { x: 17.0, z: -6.0 },
    { x: 15.0, z: 2.0 },
    { x: 17.0, z: 10.0 },
    { x: 14.0, z: 18.0 },
    { x: 16.0, z: 25.0 },
    { x: 11.0, z: 28.0 },
    { x: 4.0, z: 29.0 },
    { x: -3.0, z: 27.0 },
    { x: -10.0, z: 28.0 },
    { x: -15.0, z: 23.0 },
    { x: -17.0, z: 16.0 },
    { x: -15.0, z: 8.0 },
    { x: -17.0, z: 0.0 },
    { x: -15.0, z: -8.0 },
    { x: -17.0, z: -16.0 },
    { x: -15.0, z: -23.0 }
];

export const FOREST_ROAD_SOUTH = [
    { x: -10.0, z: -25.0, label: "Forest entrance" },
    { x: -10.0, z: -21.0 },
    { x: -10.0, z: -17.0 },
    { x: -8.0, z: -13.0 },
    { x: -6.0, z: -11.0 },
    { x: 0.0, z: -5.0, label: "Fork" }
];

export const FOREST_ROAD_LEFT = [
    { x: 0.0, z: -5.0 },
    { x: -7.0, z: -4.0 },
    { x: -9.0, z: 1.0 },
    { x: -5.0, z: 5.0 },
    { x: 0.0, z: 7.0, label: "Merge" }
];

export const FOREST_ROAD_RIGHT = [
    { x: 0.0, z: -5.0 },
    { x: 7.0, z: -4.0 },
    { x: 9.0, z: 1.0 },
    { x: 5.0, z: 5.0 },
    { x: 0.0, z: 7.0, label: "Merge" }
];

export const FOREST_ROAD_NORTH = [
    { x: 0.0, z: 7.0 },
    { x: 4.0, z: 12.0 },
    { x: 0.0, z: 16.0 },
    { x: -6.0, z: 18.0 },
    { x: -8.0, z: 22.0 },
    { x: -3.0, z: 22.0 },
    { x: -3.0, z: 24.0 },
    { x: -3.0, z: 26.0, label: "Lobby gate" }
];

export const FOREST_ROAD_SEGMENTS = [
    FOREST_ROAD_SOUTH,
    FOREST_ROAD_LEFT,
    FOREST_ROAD_RIGHT,
    FOREST_ROAD_NORTH
];

export const FOREST_ROUTE = [
    ...FOREST_ROAD_SOUTH,
    ...FOREST_ROAD_LEFT.slice(1),
    ...FOREST_ROAD_NORTH.slice(1)
];

export const FOREST_TREES = [
    // Two Elder trees enclosed by the shrub ring inside the left/right fork.
    { x: -3.0, z: 1.0, scale: 1.1, rotation: 0.25, navRadius: 1.5 },
    { x: 3.0, z: 1.0, scale: 1.0, rotation: 1.65, navRadius: 1.4 },

    { x: -11.0, z: -20.0, scale: 1.0, rotation: 0.3, navRadius: 1.2 },
    { x: 9.0, z: -20.0, scale: 1.0, rotation: 1.2, navRadius: 1.2 },
    { x: -12.0, z: -12.0, scale: 0.95, rotation: 1.7, navRadius: 1.15 },
    { x: 10.0, z: -12.0, scale: 1.0, rotation: 0.6, navRadius: 1.2 },
    { x: -5.0, z: -15.0, scale: 0.9, rotation: 1.1, navRadius: 1.1 },
    { x: 5.0, z: -15.0, scale: 0.9, rotation: 0.4, navRadius: 1.1 },
    { x: -13.0, z: -3.0, scale: 1.05, rotation: 1.4, navRadius: 1.25 },
    { x: 12.0, z: -3.0, scale: 1.0, rotation: 0.2, navRadius: 1.2 },
    { x: -4.0, z: -7.0, scale: 0.95, rotation: 1.3, navRadius: 1.15 },
    { x: 4.0, z: -7.0, scale: 0.95, rotation: 0.9, navRadius: 1.15 },
    { x: -12.0, z: 10.0, scale: 1.0, rotation: 0.5, navRadius: 1.2 },
    { x: 12.0, z: 10.0, scale: 0.95, rotation: 1.6, navRadius: 1.15 },
    { x: -5.0, z: 14.0, scale: 0.95, rotation: 0.8, navRadius: 1.15 },
    { x: 5.0, z: 14.0, scale: 1.0, rotation: 1.1, navRadius: 1.2 },
    { x: -10.0, z: 20.0, scale: 1.05, rotation: 0.3, navRadius: 1.25 },
    { x: 9.0, z: 21.0, scale: 1.0, rotation: 1.5, navRadius: 1.2 }
];

// Elder trees are distributed along every polygon edge, slightly inside the boundary.
const BOUNDARY_TREE_SPACING = 7.5;
const BOUNDARY_TREE_INSET = 1.25;
const boundaryTrees = [];

for (let edgeIndex = 0; edgeIndex < FOREST_POLYGON.length; edgeIndex++) {
    const a = FOREST_POLYGON[edgeIndex];
    const b = FOREST_POLYGON[(edgeIndex + 1) % FOREST_POLYGON.length];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    const count = Math.max(1, Math.round(length / BOUNDARY_TREE_SPACING));
    const inwardX = -dz / length * BOUNDARY_TREE_INSET;
    const inwardZ = dx / length * BOUNDARY_TREE_INSET;

    for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        boundaryTrees.push({
            x: a.x + dx * t + inwardX,
            z: a.z + dz * t + inwardZ,
            scale: 0.95 + (i % 3) * 0.06,
            rotation: (edgeIndex * 0.73 + i * 1.17) % (Math.PI * 2)
        });
    }
}

export const FOREST_BOUNDARY_TREES = boundaryTrees;

export const FOREST_STONES = [
    { x: -12.0, z: -6.0, scale: 0.8, rotation: 0.2, navRadius: 0.7 },
    { x: 11.0, z: -6.0, scale: 0.7, rotation: 1.2, navRadius: 0.6 },
    { x: -11.0, z: 5.0, scale: 0.75, rotation: 0.5, navRadius: 0.65 },
    { x: 10.0, z: 5.0, scale: 0.65, rotation: 1.0, navRadius: 0.55 },
    { x: -8.0, z: 24.0, scale: 0.7, rotation: 0.6, navRadius: 0.6 },
    { x: 8.0, z: 25.0, scale: 0.75, rotation: 1.4, navRadius: 0.65 }
];

export const FOREST_BOULDERS = [
    { x: -5.0, z: -3.0, scale: 0.75, rotation: 0.3, navRadius: 0.9 },
    { x: 5.0, z: -3.0, scale: 0.7, rotation: 1.2, navRadius: 0.85 },
    { x: -11.0, z: 14.0, scale: 0.8, rotation: 0.7, navRadius: 0.95 },
    { x: 10.0, z: 15.0, scale: 0.75, rotation: 1.5, navRadius: 0.9 }
];

export const FOREST_STUMPS = [
    { x: -10.0, z: -8.0, scale: 0.85, rotation: 0.4, navRadius: 0.8 },
    { x: 9.0, z: -8.0, scale: 0.8, rotation: 1.1, navRadius: 0.75 },
    { x: -8.0, z: 17.0, scale: 0.75, rotation: 0.2, navRadius: 0.7 },
    { x: 8.0, z: 18.0, scale: 0.8, rotation: 0.7, navRadius: 0.75 }
];

export const FOREST_DETAIL_PROPS = [
    { asset: "emeraldFern", x: -7.5, z: -12.0, scale: 1.0, rotation: 0.2 },
    { asset: "emeraldFern", x: -4.0, z: -7.0, scale: 0.85, rotation: 1.1 },
    { asset: "emeraldFern", x: -9.5, z: 2.0, scale: 0.95, rotation: 0.7 },
    { asset: "emeraldFern", x: -7.0, z: 7.0, scale: 0.8, rotation: 1.8 },
    { asset: "emeraldFern", x: -1.0, z: 12.0, scale: 1.05, rotation: 0.4 },
    { asset: "emeraldFern", x: 5.0, z: 4.0, scale: 0.9, rotation: 1.3 },
    { asset: "emeraldFern", x: 8.0, z: -4.0, scale: 0.85, rotation: 0.5 },
    { asset: "emeraldFern", x: 5.0, z: -12.0, scale: 1.0, rotation: 1.6 },

    { asset: "woodlandShrub", x: -13.5, z: -17.0, scale: 0.9, rotation: 0.3 },
    { asset: "woodlandShrub", x: 12.0, z: -17.0, scale: 0.85, rotation: 1.4 },
    { asset: "woodlandShrub", x: -13.0, z: -7.0, scale: 1.0, rotation: 0.8 },
    { asset: "woodlandShrub", x: 12.0, z: -7.0, scale: 0.9, rotation: 1.1 },
    { asset: "woodlandShrub", x: -13.0, z: 7.0, scale: 0.8, rotation: 0.2 },
    { asset: "woodlandShrub", x: 12.0, z: 7.0, scale: 1.0, rotation: 1.7 },
    { asset: "woodlandShrub", x: -11.0, z: 20.0, scale: 0.9, rotation: 0.4 },
    { asset: "woodlandShrub", x: 10.0, z: 21.0, scale: 0.85, rotation: 1.6 },

    { asset: "scarletToadstools", x: -6.0, z: -13.0, scale: 1.0, rotation: 0.4 },
    { asset: "scarletToadstools", x: 5.0, z: -13.0, scale: 0.85, rotation: 1.2 },
    { asset: "scarletToadstools", x: -6.0, z: -2.0, scale: 0.95, rotation: 0.8 },
    { asset: "scarletToadstools", x: 6.0, z: -1.0, scale: 0.8, rotation: 1.5 },
    { asset: "scarletToadstools", x: -10.0, z: 9.0, scale: 1.0, rotation: 0.2 },
    { asset: "scarletToadstools", x: 9.0, z: 6.0, scale: 0.75, rotation: 1.0 },
    { asset: "scarletToadstools", x: -2.0, z: 14.0, scale: 0.9, rotation: 0.6 },
    { asset: "scarletToadstools", x: 4.0, z: 20.0, scale: 0.85, rotation: 1.4 },

    { asset: "amethystToadstool", x: -5.0, z: 1.0, scale: 1.0, rotation: 0.7 },
    { asset: "amethystToadstool", x: 5.0, z: 2.0, scale: 0.9, rotation: 1.1 },
    { asset: "amethystToadstool", x: 2.0, z: 17.0, scale: 0.8, rotation: 0.3 },

    { asset: "verdantGrassCrown", x: -10.0, z: -22.0, scale: 1.0, rotation: 0.4 },
    { asset: "verdantGrassCrown", x: 7.0, z: -23.0, scale: 0.9, rotation: 1.2 },
    { asset: "verdantGrassCrown", x: -11.0, z: -13.0, scale: 0.8, rotation: 0.1 },
    { asset: "verdantGrassCrown", x: 10.0, z: -13.0, scale: 1.0, rotation: 1.5 },
    { asset: "verdantGrassCrown", x: -7.0, z: -5.0, scale: 0.85, rotation: 0.8 },
    { asset: "verdantGrassCrown", x: 7.0, z: -5.0, scale: 0.95, rotation: 0.5 },
    { asset: "verdantGrassCrown", x: -11.0, z: 4.0, scale: 0.8, rotation: 1.7 },
    { asset: "verdantGrassCrown", x: 11.0, z: 4.0, scale: 1.0, rotation: 0.2 },
    { asset: "verdantGrassCrown", x: -9.0, z: 13.0, scale: 0.9, rotation: 1.0 },
    { asset: "verdantGrassCrown", x: 8.0, z: 12.0, scale: 0.85, rotation: 0.6 },
    { asset: "verdantGrassCrown", x: -5.0, z: 21.0, scale: 1.0, rotation: 1.3 },
    { asset: "verdantGrassCrown", x: 4.0, z: 23.0, scale: 0.8, rotation: 0.9 }
];

export const FOREST_LOGS = [
    {
        x: -12.0,
        z: -10.0,
        scale: 1.0,
        rotation: 0.0,
        length: 2.4,
        radius: 0.34,
        navRadius: 1.2
    },
    {
        x: 9.0,
        z: -9.0,
        scale: 0.8,
        rotation: 1.2,
        length: 2.4,
        radius: 0.28,
        navRadius: 1.0
    },
    {
        x: -5.0,
        z: 16.0,
        scale: 0.9,
        rotation: -0.5,
        length: 2.4,
        radius: 0.3,
        navRadius: 1.0
    }
];
