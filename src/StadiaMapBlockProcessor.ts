import { App } from "obsidian";
import { type UnitsSystem } from "places-shared/units";
import { IPlaceExtensionSettings, type ResolvedMapConfig } from "places-shared/settings";
import { MapLibreProviderBase, setGlRuntime, installMaplibreWorker } from "places-maplibre-base";
import * as maplibregl from "maplibre-gl";
import maplibreWorkerCode from "maplibre-worker-bundle";

const STADIA_STYLE_MAP: Record<string, string> = {
  'osm-bright': 'https://tiles.stadiamaps.com/styles/osm_bright.json',
  'alidade-smooth': 'https://tiles.stadiamaps.com/styles/alidade_smooth.json',
  'alidade-smooth-dark': 'https://tiles.stadiamaps.com/styles/alidade_smooth_dark.json',
  'outdoors': 'https://tiles.stadiamaps.com/styles/outdoors.json',
  'stamen-toner': 'https://tiles.stadiamaps.com/styles/stamen_toner.json',
  'stamen-terrain': 'https://tiles.stadiamaps.com/styles/stamen_terrain.json',
  'stamen-watercolor': 'https://tiles.stadiamaps.com/styles/stamen_watercolor.json',
  'alidade-satellite': 'https://tiles.stadiamaps.com/styles/alidade_satellite.json'
};

export class StadiaMapBlockProcessor extends MapLibreProviderBase {
  constructor(app: App, extensionSettings: IPlaceExtensionSettings, units: UnitsSystem, developerMode = false) {
    super(app, extensionSettings, units, developerMode);
    installMaplibreWorker(maplibregl, maplibreWorkerCode);
    setGlRuntime(maplibregl);
  }

protected getStyleUrl(style: string): string | undefined {
    const selectedStyle = style;
    return STADIA_STYLE_MAP[selectedStyle];
  }

  protected getSupportedStyles(): string[] {
    return Object.keys(STADIA_STYLE_MAP);
  }

  protected getProviderClassName(): string {
    return 'stadia';
  }


  protected override getCacheableResourceUrl(url: string): string {
    return this.addApiKeyToStadiaUrl(url);
  }

  protected getMapOptions(_blockSettings: ResolvedMapConfig): Record<string, unknown> {
    return {
      ...super.getMapOptions(_blockSettings),
      transformRequest: (url: string, _resourceType: unknown) => {
        if (url.startsWith('https://tiles.stadiamaps.com/') && this.extensionSettings.apiKey) {
          return {
            url: this.addApiKeyToStadiaUrl(url)
          };
        }
        return { url };
      }
    };
  }

  private addApiKeyToStadiaUrl(url: string): string {
    if (!url.startsWith('https://tiles.stadiamaps.com/') || !this.extensionSettings.apiKey || url.includes('api_key=')) {
      return url;
    }
    const separator = url.includes('?') ? '&' : '?';
    return `${url}${separator}api_key=${this.extensionSettings.apiKey}`;
  }

}
