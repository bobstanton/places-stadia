import { styleIds, type BasemapStyle, type TerrainDemSpec } from 'places-shared/map';
export * from './StadiaRouteOverlayService';
export * from './StadiaTilesets';

export const STADIA_STYLES: ReadonlyArray<BasemapStyle> = [
  { value: 'osm-bright', name: 'OSM Bright' },
  { value: 'alidade-smooth', name: 'Alidade Smooth' },
  { value: 'alidade-smooth-dark', name: 'Alidade Smooth Dark' },
  { value: 'outdoors', name: 'Outdoors' },
  { value: 'stamen-toner', name: 'Stamen Toner' },
  { value: 'stamen-terrain', name: 'Stamen Terrain' },
  { value: 'stamen-watercolor', name: 'Stamen Watercolor' },
  { value: 'alidade-satellite', name: 'Alidade Satellite' },
];

export function stadiaStyleUrl(styleId: string, apiKey?: string): string | undefined {
  if (!styleIds(STADIA_STYLES).includes(styleId)) return undefined;
  const base = `https://tiles.stadiamaps.com/styles/${styleId.replace(/-/g, '_')}.json`;

  return apiKey ? `${base}?api_key=${apiKey}` : base;
}

export function stadiaDemSource(apiKey: string): TerrainDemSpec | null {
  if (!apiKey) return null;

  return {
    tiles: [`https://tiles.stadiamaps.com/data/terrarium/{z}/{x}/{y}.png?api_key=${apiKey}`],
    encoding: 'terrarium',
    tileSize: 256,
    maxzoom: 12,
  };
}
