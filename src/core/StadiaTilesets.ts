import { featureDetails, vectorTilePresets, rasterTilePreset, type OverlayPreset } from 'places-shared/overlay';

const ATTRIBUTION = '© <a href="https://stadiamaps.com/">Stadia Maps</a>';

export function createStadiaOverlayPresets(getApiKey: () => string | undefined): OverlayPreset[] {
  const url = (path: string) => {
    const key = getApiKey()?.trim();

    if (!key) throw new Error('Stadia Maps tilesets need the API key in Settings > Places > Stadia Maps.');

    return `https://tiles.stadiamaps.com/${path}?api_key=${encodeURIComponent(key)}`;
  };

  return [{
    id: 'landcover-stadia',
    description: 'Global land cover classes',
    provider: 'stadia',
    attribution: ATTRIBUTION,
    tileJson: () => url('data/global_landcover_v1.json'),
    layers: [{ sourceLayer: 'global_landcover', layerType: 'fill', style: { fillColor: '#2e7d32', fillOpacity: 0.25 } }],
  }, rasterTilePreset({
    id: 'imagery-stadia', provider: 'stadia', description: 'Satellite and aerial imagery without labels',
    tileJson: () => url('data/imagery.json'),
    tileSize: 512,
    attribution: `${ATTRIBUTION} © CNES, Distribution Airbus DS, © Airbus DS, © PlanetObserver (Contains Copernicus Data)`,
  }), ...vectorTilePresets({
    provider: 'stadia', attribution: ATTRIBUTION + ' · OpenMapTiles · OpenStreetMap',
    tileJson: () => url('data/openmaptiles.json'),
  }, [
    { id: 'pois-stadia', description: 'Points of interest', layers: [{ sourceLayer: 'poi', layerType: 'circle', ...featureDetails('Point of interest'), hoverStyle: { circleRadius: 7 }, style: { color: '#7a3ca3', circleRadius: 4, strokeColor: '#fff', strokeWidth: 1 } }] },
    { id: 'parks-stadia', description: 'Parks and protected areas', layers: [{ ...featureDetails('Park'), sourceLayer: 'park', layerType: 'fill', style: { fillColor: '#399555', fillOpacity: 0.38 } }] },
    { id: 'peaks-stadia', description: 'Mountain peaks', layers: [{ sourceLayer: 'mountain_peak', layerType: 'symbol', filter: ['==', 'class', 'peak'], ...featureDetails('Peak', 'ele'), hoverStyle: { textSize: 15 }, symbolPlacement: 'point', textField: 'name', style: { textColor: '#433738', textHaloColor: '#fff', textHaloWidth: 1.5, textSize: 12 } }] }
  ]), ...['terrain-background', 'terrain-lines', 'terrain-labels', 'toner-background', 'toner-lines', 'toner-labels'].map(name => rasterTilePreset({
    id: name + '-stadia', provider: 'stadia', description: 'Stamen ' + name.replace('-', ' '),
    url: () => url('tiles/stamen_' + name.replace('-', '_') + '/{z}/{x}/{y}.png'),
    tileJson: () => url('data/stamen_' + name.replace('-', '_') + '.json'),
    tileSize: 256,
    attribution: `${ATTRIBUTION} © <a href="https://stamen.com/">Stamen Design</a> © <a href="https://openmaptiles.org/">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>`,
  })), rasterTilePreset({
    id: 'shaded-relief-stadia', provider: 'stadia', description: 'Natural Earth shaded relief at world and regional scales',
    url: () => url('data/ne_shaded_relief/{z}/{x}/{y}.png'),
    tileSize: 256, maxZoom: 6, attribution: ATTRIBUTION + ' · Natural Earth',
  }), {
    id: 'bathymetry-stadia', provider: 'stadia', description: 'Ocean depth from Natural Earth',
    attribution: ATTRIBUTION + ' · Natural Earth', tileZoom: { maxZoom: 8 },
    tiles: () => [url('data/ne_bathymetry/{z}/{x}/{y}.pbf')],
    layers: [0, 200, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000].map(depth => ({
      ...featureDetails('Ocean depth', 'depth'), sourceLayer: 'bathymetry', layerType: 'fill', filter: ['==', 'depth', depth],
      style: { fillColor: '#06467a', fillOpacity: 0.12 },
    })),
  }];
}
