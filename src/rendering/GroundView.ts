import { Container, Graphics } from 'pixi.js';
import { TILE_ROAD, type City } from '@/world/City';
import { DEFAULT_ISO, gridToScreen } from '@/world/Isometric';
import { PALETTE, mix, shade } from './palette';

const HW = DEFAULT_ISO.tileWidth / 2;
const HH = DEFAULT_ISO.tileHeight / 2;

/** Static ground: lots, roads, sidewalks. Drawn once into a single Graphics. */
export class GroundView extends Container {
  constructor(city: City) {
    super();
    const g = new Graphics();
    for (let y = 0; y < city.height; y++) {
      for (let x = 0; x < city.width; x++) {
        const i = city.idx(x, y);
        const p = gridToScreen({ x, y });
        const district = city.districts[city.districtAt[i]];
        let color: number;
        if (city.tiles[i] === TILE_ROAD) {
          color = PALETTE.road;
        } else if (isNextToRoad(city, x, y)) {
          color = PALETTE.sidewalk;
        } else {
          // Subtle checker variation + district tint for readability.
          const base = mix(PALETTE.lot, district.tint, 0.45);
          color = (x + y) % 2 === 0 ? base : shade(base, 0.93);
        }
        g.poly([p.x, p.y, p.x + HW, p.y + HH, p.x, p.y + HH * 2, p.x - HW, p.y + HH]).fill(color);
      }
    }
    // Road center markings.
    for (let y = 0; y < city.height; y++) {
      for (let x = 0; x < city.width; x++) {
        if (city.tiles[city.idx(x, y)] !== TILE_ROAD) continue;
        const horizontalRoad = isRoad(city, x - 1, y) || isRoad(city, x + 1, y);
        const verticalRoad = isRoad(city, x, y - 1) || isRoad(city, x, y + 1);
        if (horizontalRoad && verticalRoad) continue; // intersection
        const c = gridToScreen({ x: x + 0.5, y: y + 0.5 });
        if (horizontalRoad) g.moveTo(c.x - HW * 0.3, c.y - HH * 0.3).lineTo(c.x + HW * 0.3, c.y + HH * 0.3);
        else g.moveTo(c.x + HW * 0.3, c.y - HH * 0.3).lineTo(c.x - HW * 0.3, c.y + HH * 0.3);
      }
    }
    g.stroke({ width: 2, color: PALETTE.roadMark, alpha: 0.6 });
    this.addChild(g);
  }
}

function isRoad(city: City, x: number, y: number): boolean {
  return city.inBounds(x, y) && city.tiles[city.idx(x, y)] === TILE_ROAD;
}

function isNextToRoad(city: City, x: number, y: number): boolean {
  return isRoad(city, x + 1, y) || isRoad(city, x - 1, y) || isRoad(city, x, y + 1) || isRoad(city, x, y - 1);
}
