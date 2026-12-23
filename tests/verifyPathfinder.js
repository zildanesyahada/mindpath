import assert from 'node:assert/strict';
import { Pathfinder2Layer } from '../src/ai/Pathfinder2Layer.js';
import { BUILDING, EXIT_DOOR, ROOM_LAYOUTS } from '../src/config/constants.js';
import { CollisionSystem } from '../src/engine/CollisionSystem.js';

function buildRealisticCollisionSystem() {
  const cs = new CollisionSystem();
  const wt = BUILDING.WALL_THICKNESS;
  const doorW = BUILDING.DOOR_WIDTH;

  for (const floor of [1, 2]) {
    // Dinding luar Utara & Barat/Timur
    cs.addCenteredCollider(floor, 0, BUILDING.MIN_Z, 46, wt, `north-${floor}`);
    cs.addCenteredCollider(floor, BUILDING.MIN_X, -2.5, wt, 15, `west-${floor}`);

    // Sekat kelas C1-C6 & fasad dengan bukaan pintu
    for (const room of ROOM_LAYOUTS) {
      if (room.floor !== floor) continue;
      const { minX, maxX, minZ, maxZ } = room.bounds;
      cs.addCenteredCollider(floor, minX, (minZ + maxZ) / 2, wt, maxZ - minZ, `${room.code}-w`);
      cs.addCenteredCollider(floor, maxX, (minZ + maxZ) / 2, wt, maxZ - minZ, `${room.code}-e`);

      const doorMinX = room.door.x - doorW / 2;
      const doorMaxX = room.door.x + doorW / 2;
      const leftW = doorMinX - minX;
      const rightW = maxX - doorMaxX;
      cs.addCenteredCollider(floor, minX + leftW / 2, maxZ, leftW, wt, `${room.code}-fl`);
      cs.addCenteredCollider(floor, doorMaxX + rightW / 2, maxZ, rightW, wt, `${room.code}-fr`);
    }
  }

  return cs;
}

console.log('=== Verifikasi A* Pathfinding 2-Layer ===\n');

const collisionSystem = buildRealisticCollisionSystem();
const pathfinder = new Pathfinder2Layer(collisionSystem);

console.log('1. Menguji rute satu lantai: Foyer Lt 1 -> C1 (Bengkel Teknik)...');
const pathLt1 = pathfinder.findPath({ x: -19, y: 0, z: 1.5 }, 1, { x: -13, y: 0, z: -1.6 }, 1);
assert.ok(pathLt1.waypoints.length >= 2, 'Rute satu lantai harus memiliki >= 2 titik');
assert.ok(Number.isFinite(pathLt1.distance) && pathLt1.distance > 0, 'Jarak rute harus valid');
assert.ok(pathLt1.waypoints.every((wp) => wp.floor === 1), 'Seluruh waypoint rute C1 harus di Lantai 1');
console.log(`   [OK] Ditemukan ${pathLt1.waypoints.length} waypoint, jarak ~${pathLt1.distance.toFixed(1)}m`);

console.log('2. Menguji rute lintas lantai: Foyer Lt 1 -> C6 (Lt 2) via Tangga U...');
const pathCrossUp = pathfinder.findPath({ x: -19, y: 0, z: 1.5 }, 1, { x: 7, y: 4, z: -1.6 }, 2);
assert.ok(pathCrossUp.waypoints.length > 5, 'Rute lintas lantai harus melewati portal tangga');
assert.equal(pathCrossUp.waypoints[0].floor, 1, 'Waypoint awal harus di Lantai 1');
assert.equal(
  pathCrossUp.waypoints[pathCrossUp.waypoints.length - 1].floor,
  2,
  'Waypoint akhir harus di Lantai 2'
);
assert.ok(
  pathCrossUp.waypoints.some((wp) => wp.y > 0 && wp.y < BUILDING.FLOOR_HEIGHT),
  'Rute lintas lantai harus melewati elevasi tangga (Y antara 0 dan 4)'
);
console.log(`   [OK] Ditemukan ${pathCrossUp.waypoints.length} waypoint lintas lantai, jarak ~${pathCrossUp.distance.toFixed(1)}m`);

console.log('3. Menguji rute turun lantai: C4 (Lt 2) -> Pintu KELUAR (Lt 1)...');
const pathCrossDown = pathfinder.findPath(
  { x: -13, y: 4, z: -1.6 },
  2,
  { x: EXIT_DOOR.x + 1.6, y: 0, z: EXIT_DOOR.z },
  1
);
assert.ok(pathCrossDown.waypoints.length > 5, 'Rute turun ke Pintu KELUAR harus valid');
assert.equal(pathCrossDown.waypoints[0].floor, 2);
assert.equal(pathCrossDown.waypoints[pathCrossDown.waypoints.length - 1].floor, 1);
console.log(`   [OK] Ditemukan ${pathCrossDown.waypoints.length} waypoint turun lantai`);

console.log('4. Menguji pemilihan target otomatis findNearestDestination...');
const nextWhenPartial = pathfinder.findNearestDestination(
  { x: -19, y: 0, z: 1.5 },
  1,
  new Set(['C1', 'C2', 'C3'])
);
assert.ok(nextWhenPartial, 'Harus menemukan ruangan belum selesai di Lantai 2');
assert.equal(nextWhenPartial.target.floor, 2, 'Ruangan tersisa berada di Lantai 2');

const nextWhenAllDone = pathfinder.findNearestDestination(
  { x: 0, y: 4, z: 2.0 },
  2,
  new Set(['C1', 'C2', 'C3', 'C4', 'C5', 'C6'])
);
assert.ok(nextWhenAllDone, 'Harus mengarah ke Pintu KELUAR saat 6/6 ruangan selesai');
assert.equal(nextWhenAllDone.target.code, 'EXIT');
assert.equal(nextWhenAllDone.target.floor, 1);
console.log('   [OK] Target beralih ke Pintu KELUAR saat 6/6 ruangan selesai');

console.log('\n=== SEMUA PENGUJIAN PATHFINDER 2-LAYER LOLOS 100% ===');
