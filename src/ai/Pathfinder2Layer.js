import { BUILDING, EXIT_DOOR, ROOM_LAYOUTS, ZONES } from '../config/constants.js';

const GRID_MIN_X = BUILDING.MIN_X; // -23
const GRID_MAX_X = BUILDING.MAX_X; // +23
const GRID_MIN_Z = BUILDING.MIN_Z; // -10
const GRID_MAX_Z = ZONES.FACILITY_MAX_Z; // +13
const CELL_SIZE = 0.5;

const COLS = Math.round((GRID_MAX_X - GRID_MIN_X) / CELL_SIZE); // 92
const ROWS = Math.round((GRID_MAX_Z - GRID_MIN_Z) / CELL_SIZE); // 46

// Jembatan portal tangga U (Lantai 1 <-> Lantai 2)
const PORTAL_FLOOR_1 = Object.freeze({ x: 14.5, y: 0.0, z: 3.6, floor: 1 });
const PORTAL_FLOOR_2 = Object.freeze({ x: 14.5, y: BUILDING.FLOOR_HEIGHT, z: 0.7, floor: 2 });

const STAIR_WAYPOINTS_UP = Object.freeze([
  { x: 15.6, y: 0.0, z: 3.6, floor: 1 },
  { x: 18.0, y: 1.0, z: 3.6, floor: 1 },
  { x: 20.4, y: 2.0, z: 3.6, floor: 1 },
  { x: 21.4, y: 2.0, z: 2.1, floor: 1 },
  { x: 20.4, y: 2.0, z: 0.7, floor: 2 },
  { x: 18.0, y: 3.0, z: 0.7, floor: 2 },
  { x: 15.6, y: BUILDING.FLOOR_HEIGHT, z: 0.7, floor: 2 }
]);

const DIRS_8 = Object.freeze([
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2]
]);

class MinHeap {
  constructor() {
    this.items = [];
  }

  get size() {
    return this.items.length;
  }

  push(node) {
    this.items.push(node);
    this.bubbleUp(this.items.length - 1);
  }

  pop() {
    const top = this.items[0];
    const last = this.items.pop();
    if (this.items.length > 0 && last) {
      this.items[0] = last;
      this.sinkDown(0);
    }
    return top;
  }

  bubbleUp(idx) {
    let i = idx;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.items[i].f >= this.items[parent].f) break;
      [this.items[i], this.items[parent]] = [this.items[parent], this.items[i]];
      i = parent;
    }
  }

  sinkDown(idx) {
    let i = idx;
    const len = this.items.length;
    while (true) {
      let smallest = i;
      const left = i * 2 + 1;
      const right = i * 2 + 2;
      if (left < len && this.items[left].f < this.items[smallest].f) smallest = left;
      if (right < len && this.items[right].f < this.items[smallest].f) smallest = right;
      if (smallest === i) break;
      [this.items[i], this.items[smallest]] = [this.items[smallest], this.items[i]];
      i = smallest;
    }
  }
}

/**
 * Algoritma A* Pathfinding 2-Lantai (Grid 2-Layer + Portal Tangga U).
 * Modul murni ES Module tanpa dependensi DOM atau Three.js agar dapat diuji di Node.js.
 */
export class Pathfinder2Layer {
  /**
   * @param {import('../engine/CollisionSystem.js').CollisionSystem} collisionSystem
   * @param {number} [agentRadius=0.32]
   */
  constructor(collisionSystem, agentRadius = 0.32) {
    this.collisionSystem = collisionSystem;
    this.agentRadius = agentRadius;
    this.cols = COLS;
    this.rows = ROWS;
    this.cellSize = CELL_SIZE;

    this.gridFloor1 = new Uint8Array(COLS * ROWS);
    this.gridFloor2 = new Uint8Array(COLS * ROWS);
    this.lastColliderSignature = '';
  }

  worldToGrid(x, z) {
    const c = Math.max(0, Math.min(this.cols - 1, Math.floor((x - GRID_MIN_X) / this.cellSize)));
    const r = Math.max(0, Math.min(this.rows - 1, Math.floor((z - GRID_MIN_Z) / this.cellSize)));
    return { c, r };
  }

  gridToWorld(c, r, floor) {
    return {
      x: GRID_MIN_X + (c + 0.5) * this.cellSize,
      y: floor === 2 ? BUILDING.FLOOR_HEIGHT : 0,
      z: GRID_MIN_Z + (r + 0.5) * this.cellSize,
      floor
    };
  }

  isInsideWalkableFootprint(x, z) {
    // Sayap utama (Foyer/Lounge + C1-C6 + Koridor, sebelum ruang tangga X >= 15)
    if (x >= -22.5 && x <= 14.8 && z >= -9.5 && z <= 4.6) {
      return true;
    }
    // Sayap fasilitas selatan
    if (x >= -14.5 && x <= 14.5 && z >= 4.6 && z <= 12.5) {
      return true;
    }
    return false;
  }

  ensureGridUpToDate() {
    const f1 = this.collisionSystem?.collidersFloor1 ?? [];
    const f2 = this.collisionSystem?.collidersFloor2 ?? [];
    const sig = `${f1.length}:${f2.length}`;
    if (sig === this.lastColliderSignature) return;

    this.buildLayerGrid(this.gridFloor1, f1);
    this.buildLayerGrid(this.gridFloor2, f2);
    this.lastColliderSignature = sig;
  }

  buildLayerGrid(targetGrid, colliders) {
    const pad = this.agentRadius;
    for (let r = 0; r < this.rows; r++) {
      const wz = GRID_MIN_Z + (r + 0.5) * this.cellSize;
      for (let c = 0; c < this.cols; c++) {
        const wx = GRID_MIN_X + (c + 0.5) * this.cellSize;
        const idx = r * this.cols + c;

        if (!this.isInsideWalkableFootprint(wx, wz)) {
          targetGrid[idx] = 0;
          continue;
        }

        let blocked = false;
        for (let i = 0; i < colliders.length; i++) {
          const box = colliders[i];
          if (
            wx >= box.minX - pad &&
            wx <= box.maxX + pad &&
            wz >= box.minZ - pad &&
            wz <= box.maxZ + pad
          ) {
            blocked = true;
            break;
          }
        }
        targetGrid[idx] = blocked ? 0 : 1;
      }
    }
  }

  getGridForFloor(floor) {
    this.ensureGridUpToDate();
    return floor === 2 ? this.gridFloor2 : this.gridFloor1;
  }

  isWalkableCell(grid, c, r) {
    if (c < 0 || c >= this.cols || r < 0 || r >= this.rows) return false;
    return grid[r * this.cols + c] === 1;
  }

  findNearestWalkable(grid, startC, startR, maxRadius = 10) {
    if (this.isWalkableCell(grid, startC, startR)) {
      return { c: startC, r: startR };
    }
    let best = null;
    let bestDistSq = Infinity;
    for (let rad = 1; rad <= maxRadius; rad++) {
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          const nc = startC + dc;
          const nr = startR + dr;
          if (!this.isWalkableCell(grid, nc, nr)) continue;
          const dSq = dc * dc + dr * dr;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            best = { c: nc, r: nr };
          }
        }
      }
      if (best) return best;
    }
    return null;
  }

  simplifyWaypoints(points) {
    if (points.length <= 2) return points;
    const result = [points[0]];
    for (let i = 1; i < points.length - 1; i++) {
      const prev = result[result.length - 1];
      const curr = points[i];
      const next = points[i + 1];
      if (curr.floor !== prev.floor || curr.floor !== next.floor) {
        result.push(curr);
        continue;
      }
      const dx1 = Math.sign(curr.x - prev.x);
      const dz1 = Math.sign(curr.z - prev.z);
      const dx2 = Math.sign(next.x - curr.x);
      const dz2 = Math.sign(next.z - curr.z);
      if (dx1 !== dx2 || dz1 !== dz2) {
        result.push(curr);
      }
    }
    result.push(points[points.length - 1]);
    return result;
  }

  findSingleFloorPath(startPos, targetPos, floor) {
    const grid = this.getGridForFloor(floor);
    const startCellRaw = this.worldToGrid(startPos.x, startPos.z);
    const goalCellRaw = this.worldToGrid(targetPos.x, targetPos.z);

    const startCell = this.findNearestWalkable(grid, startCellRaw.c, startCellRaw.r);
    const goalCell = this.findNearestWalkable(grid, goalCellRaw.c, goalCellRaw.r);
    if (!startCell || !goalCell) {
      return { waypoints: [], distance: Infinity, nodesVisited: 0 };
    }

    const total = this.cols * this.rows;
    const gScore = new Float64Array(total).fill(Infinity);
    const cameFrom = new Int32Array(total).fill(-1);
    const closed = new Uint8Array(total);

    const startIdx = startCell.r * this.cols + startCell.c;
    const goalIdx = goalCell.r * this.cols + goalCell.c;

    gScore[startIdx] = 0;
    const open = new MinHeap();
    open.push({
      idx: startIdx,
      c: startCell.c,
      r: startCell.r,
      f: Math.hypot(goalCell.c - startCell.c, goalCell.r - startCell.r)
    });

    let nodesVisited = 0;
    let found = false;

    while (open.size > 0) {
      const current = open.pop();
      if (closed[current.idx]) continue;
      closed[current.idx] = 1;
      nodesVisited++;

      if (current.idx === goalIdx) {
        found = true;
        break;
      }

      for (let i = 0; i < DIRS_8.length; i++) {
        const [dc, dr, stepCost] = DIRS_8[i];
        const nc = current.c + dc;
        const nr = current.r + dr;
        if (!this.isWalkableCell(grid, nc, nr)) continue;

        // Cegah diagonal corner-cutting menembus sudut tembok/meja
        if (dc !== 0 && dr !== 0) {
          if (
            !this.isWalkableCell(grid, current.c + dc, current.r) ||
            !this.isWalkableCell(grid, current.c, current.r + dr)
          ) {
            continue;
          }
        }

        const nIdx = nr * this.cols + nc;
        if (closed[nIdx]) continue;

        const tentativeG = gScore[current.idx] + stepCost;
        if (tentativeG < gScore[nIdx]) {
          cameFrom[nIdx] = current.idx;
          gScore[nIdx] = tentativeG;
          const h = Math.hypot(goalCell.c - nc, goalCell.r - nr);
          open.push({ idx: nIdx, c: nc, r: nr, f: tentativeG + h });
        }
      }
    }

    if (!found) {
      return { waypoints: [], distance: Infinity, nodesVisited };
    }

    const rawPoints = [];
    let trace = goalIdx;
    while (trace !== -1) {
      const tc = trace % this.cols;
      const tr = Math.floor(trace / this.cols);
      rawPoints.push(this.gridToWorld(tc, tr, floor));
      trace = cameFrom[trace];
    }
    rawPoints.reverse();

    const simplified = this.simplifyWaypoints(rawPoints);
    return {
      waypoints: simplified,
      distance: gScore[goalIdx] * this.cellSize,
      nodesVisited
    };
  }

  /**
   * Menghitung rute A* antar titik di Lantai 1 dan/atau Lantai 2 melalui Portal Tangga U.
   * @param {{ x: number, y?: number, z: number }} startPos
   * @param {1 | 2} startFloor
   * @param {{ x: number, y?: number, z: number }} targetPos
   * @param {1 | 2} targetFloor
   * @returns {{ waypoints: Array<{x: number, y: number, z: number, floor: 1 | 2}>, distance: number, nodesVisited: number }}
   */
  findPath(startPos, startFloor, targetPos, targetFloor) {
    if (startFloor === targetFloor) {
      return this.findSingleFloorPath(startPos, targetPos, startFloor);
    }

    const startPortal = startFloor === 1 ? PORTAL_FLOOR_1 : PORTAL_FLOOR_2;
    const endPortal = targetFloor === 2 ? PORTAL_FLOOR_2 : PORTAL_FLOOR_1;

    const leg1 = this.findSingleFloorPath(startPos, startPortal, startFloor);
    const leg2 = this.findSingleFloorPath(endPortal, targetPos, targetFloor);

    if (leg1.waypoints.length === 0 || leg2.waypoints.length === 0) {
      return {
        waypoints: [],
        distance: Infinity,
        nodesVisited: leg1.nodesVisited + leg2.nodesVisited
      };
    }

    const stairBridge =
      startFloor === 1 ? [...STAIR_WAYPOINTS_UP] : [...STAIR_WAYPOINTS_UP].reverse();
    const stairDist = 14.5;

    return {
      waypoints: [...leg1.waypoints, ...stairBridge, ...leg2.waypoints],
      distance: leg1.distance + stairDist + leg2.distance,
      nodesVisited: leg1.nodesVisited + leg2.nodesVisited
    };
  }

  /**
   * Memilih ruangan terdekat yang belum selesai (atau Pintu KELUAR jika 6/6 tuntas)
   * lalu mengembalikan target beserta hasil jalur A*-nya.
   * @param {{ x: number, y?: number, z: number }} playerPos
   * @param {1 | 2} activeFloor
   * @param {Set<string> | string[]} completedRooms
   */
  findNearestDestination(playerPos, activeFloor, completedRooms) {
    const completedSet = completedRooms instanceof Set ? completedRooms : new Set(completedRooms);

    if (completedSet.size >= ROOM_LAYOUTS.length) {
      const exitTarget = {
        type: 'exit',
        code: 'EXIT',
        name: 'Pintu KELUAR (Lihat Hasil SPK)',
        floor: 1,
        pos: { x: EXIT_DOOR.x + 1.6, y: 0, z: EXIT_DOOR.z }
      };
      const path = this.findPath(playerPos, activeFloor, exitTarget.pos, 1);
      return { target: exitTarget, path };
    }

    let bestTarget = null;
    let bestPath = null;

    for (const room of ROOM_LAYOUTS) {
      if (completedSet.has(room.code)) continue;
      const targetPos = {
        x: room.door.x,
        y: room.floor === 2 ? BUILDING.FLOOR_HEIGHT : 0,
        z: -1.6
      };
      const path = this.findPath(playerPos, activeFloor, targetPos, room.floor);
      if (path.waypoints.length > 0 && (!bestPath || path.distance < bestPath.distance)) {
        bestPath = path;
        bestTarget = {
          type: 'room',
          code: room.code,
          name: `${room.code} • ${room.name}`,
          floor: room.floor,
          pos: targetPos
        };
      }
    }

    return bestTarget && bestPath ? { target: bestTarget, path: bestPath } : null;
  }

  /**
   * Mengembalikan titik grid walkable/blocked pada lantai aktif untuk visualisasi Debug Dosen.
   * @param {1 | 2} floor
   */
  getDebugSamples(floor) {
    const grid = this.getGridForFloor(floor);
    const walkable = [];
    const blocked = [];
    const y = (floor === 2 ? BUILDING.FLOOR_HEIGHT : 0) + 0.04;

    for (let r = 0; r < this.rows; r += 2) {
      for (let c = 0; c < this.cols; c += 2) {
        const wx = GRID_MIN_X + (c + 0.5) * this.cellSize;
        const wz = GRID_MIN_Z + (r + 0.5) * this.cellSize;
        if (!this.isInsideWalkableFootprint(wx, wz)) continue;
        if (grid[r * this.cols + c] === 1) {
          walkable.push({ x: wx, y, z: wz });
        } else {
          blocked.push({ x: wx, y, z: wz });
        }
      }
    }
    return { walkable, blocked };
  }
}
