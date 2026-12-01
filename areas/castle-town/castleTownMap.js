export const CASTLE_TOWN_ZONE = "area-2-castle-town";

export const CASTLE_TOWN_POLYGON = [
    { x: -5.0, z: 38.0 },
    { x: 5.0, z: 38.0 },
    { x: 5.0, z: 16.0 },
    { x: 11.0, z: 16.0 },
    { x: 11.0, z: 4.0 },
    { x: 5.0, z: 4.0 },
    { x: 5.0, z: -12.0 },
    { x: 15.0, z: -12.0 },
    { x: 15.0, z: -34.0 },
    { x: -15.0, z: -34.0 },
    { x: -15.0, z: -12.0 },
    { x: -5.0, z: -12.0 }
];

export const CASTLE_TOWN_FLOOR_ZONES = [
    { type: "street", minX: -5, maxX: 5, minZ: -12, maxZ: 38 },
    { type: "street", minX: 5, maxX: 11, minZ: 4, maxZ: 16 },
    { type: "plaza", minX: -15, maxX: 15, minZ: -34, maxZ: -12 }
];

export const PLAYER_SPAWN = { x: 0, z: 35 };

export const CASTLE_TOWN_LANDMARKS = [
    { x: 0, z: 35, label: "Town entrance" },
    { x: 8, z: 10, label: "Abandoned market" },
    { x: 0, z: -12, label: "Castle square" },
    { x: 0, z: -32, label: "Castle gate" }
];

const FRONT_GAP = 0.45;

const HOUSE_ROWS = [
    {
        name: "street-west",
        start: { x: -5, z: 37.5 },
        tangent: { x: 0, z: -1 },
        normal: { x: 1, z: 0 },
        houses: [
            { w: 8, d: 6, floors: 2 },
            { w: 6, d: 6, floors: 2, lamp: true },
            { w: 4, d: 6, floors: 1 },
            { w: 8, d: 8, floors: 2 },
            { w: 6, d: 8, floors: 2, lamp: true },
            { w: 4, d: 8, floors: 1 },
            { w: 6, d: 6, floors: 2 }
        ]
    },
    {
        name: "street-east-north",
        start: { x: 5, z: 37.5 },
        tangent: { x: 0, z: -1 },
        normal: { x: -1, z: 0 },
        houses: [
            { w: 6, d: 6, floors: 2 },
            { w: 8, d: 8, floors: 2, lamp: true },
            { w: 6, d: 8, floors: 2 }
        ]
    },
    {
        name: "street-east-south",
        start: { x: 5, z: 3.7 },
        tangent: { x: 0, z: -1 },
        normal: { x: -1, z: 0 },
        houses: [
            { w: 8, d: 8, floors: 2, lamp: true }
        ]
    },
    {
        name: "market-east",
        start: { x: 11, z: 15.7 },
        tangent: { x: 0, z: -1 },
        normal: { x: -1, z: 0 },
        houses: [
            { w: 6, d: 6, floors: 1 },
            { w: 4, d: 6, floors: 2, lamp: true }
        ]
    },
    {
        name: "square-south-west",
        start: { x: -15, z: -12 },
        tangent: { x: 1, z: 0 },
        normal: { x: 0, z: -1 },
        houses: [
            { w: 4, d: 6, floors: 2 },
            { w: 6, d: 6, floors: 2 }
        ]
    },
    {
        name: "square-south-east",
        start: { x: 5.35, z: -12 },
        tangent: { x: 1, z: 0 },
        normal: { x: 0, z: -1 },
        houses: [
            { w: 4, d: 6, floors: 2 },
            { w: 6, d: 6, floors: 2 }
        ]
    },
    {
        name: "square-west",
        start: { x: -15, z: -12.3 },
        tangent: { x: 0, z: -1 },
        normal: { x: 1, z: 0 },
        houses: [
            { w: 8, d: 8, floors: 2, lamp: true },
            { w: 6, d: 6, floors: 2 },
            { w: 6, d: 8, floors: 1 }
        ]
    },
    {
        name: "square-east",
        start: { x: 15, z: -12.3 },
        tangent: { x: 0, z: -1 },
        normal: { x: -1, z: 0 },
        houses: [
            { w: 6, d: 6, floors: 1 },
            { w: 8, d: 8, floors: 2, lamp: true },
            { w: 6, d: 6, floors: 2 }
        ]
    }
];

function buildHouses() {
    const houses = [];
    let seed = 0;

    for (const row of HOUSE_ROWS) {
        let cursor = 0;
        const rotation = Math.atan2(row.normal.x, row.normal.z);

        for (const house of row.houses) {
            const along = cursor + house.w / 2;
            const back = FRONT_GAP + house.d / 2;
            houses.push({
                ...house,
                row: row.name,
                seed: seed++,
                x: row.start.x + row.tangent.x * along - row.normal.x * back,
                z: row.start.z + row.tangent.z * along - row.normal.z * back,
                rotation
            });
            cursor += house.w;
        }
    }

    return houses;
}

export const CASTLE_TOWN_HOUSES = buildHouses();

export const CASTLE = {
    wallZ: -34.6,
    wallMinX: -24,
    wallMaxX: 24,
    moduleScale: 2,
    rows: 2,
    gateHalfWidth: 2,
    towers: [
        { x: -7.5, z: -36.4 },
        { x: 7.5, z: -36.4 }
    ],
    towerSize: 4,
    towerRows: 3
};

export const CASTLE_TOWN_FENCES = [
    { x: 6.5, z: 16.3, rotation: 0 },
    { x: 9.5, z: 16.3, rotation: 0 },
    { x: 6.5, z: 3.7, rotation: 0, broken: true },
    { x: 9.5, z: 3.7, rotation: 0 },
    { x: -3.6, z: 38.3, rotation: 0 },
    { x: 3.6, z: 38.3, rotation: 0 }
];

export const CASTLE_TOWN_PROPS = [
    { type: "wagon", x: 8.2, z: 11.5, rotation: 0.35, collider: { w: 2.0, d: 4.0, h: 1.6, offsetZ: -1.1 } },
    { type: "crate", x: 9.8, z: 6.2, rotation: 0.2, collider: { w: 1.1, d: 1.1, h: 1.1 } },
    { type: "crate", x: 9.6, z: 7.5, rotation: -0.4, scale: 0.8, collider: { w: 0.9, d: 0.9, h: 0.9 } },
    { type: "crate", x: 9.9, z: 6.3, y: 1.06, rotation: 0.6, scale: 0.7 },
    { type: "crate", x: -4.0, z: 24.0, rotation: 0.3, collider: { w: 1.1, d: 1.1, h: 1.1 } },
    { type: "crate", x: 3.9, z: 9.0, rotation: -0.2, scale: 0.9, collider: { w: 1.0, d: 1.0, h: 1.0 } },
    { type: "crate", x: -3.8, z: -2.0, rotation: 0.9, scale: 0.85, collider: { w: 1.0, d: 1.0, h: 1.0 } },
    { type: "crate", x: 12.5, z: -15.0, rotation: 0.1, collider: { w: 1.1, d: 1.1, h: 1.1 } },
    { type: "crate", x: 13.6, z: -15.4, rotation: 0.7, scale: 0.75, collider: { w: 0.9, d: 0.9, h: 0.9 } },
    { type: "crate", x: -13.2, z: -27.5, rotation: -0.3, collider: { w: 1.1, d: 1.1, h: 1.1 } },
    { type: "wagon", x: -11.5, z: -17.5, rotation: -1.1, collider: { w: 2.0, d: 4.0, h: 1.6, offsetZ: -1.1 } }
];

export const CASTLE_TOWN_RUBBLE = [
    { x: -2.6, z: 30.0 }, { x: 3.2, z: 21.5 }, { x: -3.4, z: 14.0 },
    { x: 2.4, z: 2.5 }, { x: -1.8, z: -7.0 }, { x: 6.8, z: 13.8 },
    { x: -9.0, z: -22.0 }, { x: 10.5, z: -27.5 }, { x: 2.0, z: -30.5 },
    { x: -5.5, z: -31.0 }, { x: 12.0, z: -20.0 }, { x: -12.5, z: -31.5 }
];
