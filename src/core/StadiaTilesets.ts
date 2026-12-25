import { rasterTilePreset, type OverlayPreset } from 'places-shared/overlay';

const ATTRIBUTION = '© <a href="https://stadiamaps.com/">Stadia Maps</a>';

export function createStadiaOverlayPresets(getApiKey: () => string | undefined): OverlayPreset[] {
  const url = (path: string) => {
    const key = getApiKey()?.trim();

    if (!key) throw new Error('Stadia Maps tilesets need the API key in Settings > Places > Stadia Maps.');

    return `https://tiles.stadiamaps.com/${path}?api_key=${encodeURIComponent(key)}`;
  };

  return [{
    id: 'stadia-landcover',
    description: 'Global land cover classes',
    provider: 'stadia',
    attribution: ATTRIBUTION,
    tiles: () => [url('data/global_landcover_v1/{z}/{x}/{y}.pbf')],
    layers: [{ sourceLayer: 'global_landcover', layerType: 'fill', style: { fillColor: '#2e7d32', fillOpacity: 0.25 } }],
  }, rasterTilePreset({
    id: 'stadia-imagery', provider: 'stadia', description: 'Satellite and aerial imagery without labels',
    url: () => url('data/imagery/{z}/{x}/{y}.jpg'),
    tileSize: 512, maxZoom: 18,
    attribution: `${ATTRIBUTION} © CNES, Distribution Airbus DS, © Airbus DS, © PlanetObserver (Contains Copernicus Data)`,
  }), rasterTilePreset({
    id: 'stadia-terrain-background', provider: 'stadia', description: 'Stamen terrain shading and vegetation without roads or labels',
    url: () => url('tiles/stamen_terrain_background/{z}/{x}/{y}.png'),
    tileSize: 256, maxZoom: 20,
    attribution: `${ATTRIBUTION} © <a href="https://stamen.com/">Stamen Design</a> © <a href="https://openmaptiles.org/">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>`,
  }), rasterTilePreset({
    id: 'stadia-shaded-relief', provider: 'stadia', description: 'Natural Earth shaded relief at world and regional scales',
    url: () => url('data/ne_shaded_relief/{z}/{x}/{y}.png'),
    tileSize: 256, maxZoom: 6, attribution: ATTRIBUTION + ' · Natural Earth',
  }), {
    id: 'stadia-bathymetry', provider: 'stadia', description: 'Ocean depth from Natural Earth',
    attribution: ATTRIBUTION + ' · Natural Earth', tileZoom: { maxZoom: 8 },
    tiles: () => [url('data/ne_bathymetry/{z}/{x}/{y}.pbf')],
    layers: [0, 200, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000].map(depth => ({
      sourceLayer: 'bathymetry', layerType: 'fill', filter: ['==', 'depth', depth],
      style: { fillColor: '#06467a', fillOpacity: 0.12 },
    })),
  }];
}
