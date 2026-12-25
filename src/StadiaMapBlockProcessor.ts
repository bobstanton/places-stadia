import { App } from "obsidian";
import { type UnitsSystem } from "places-shared/units";
import { IPlaceExtensionSettings, type ResolvedMapConfig } from "places-shared/settings";
import { MapLibreProviderBase, setGlRuntime, installMaplibreWorker } from "places-shared/obsidian/maplibre";
import * as maplibregl from "maplibre-gl";
import maplibreWorkerCode from "maplibre-worker-bundle";
import { STADIA_STYLES, stadiaStyleUrl } from "./StadiaStyles";

const STADIA_STYLE_IDS = STADIA_STYLES.map((style) => style.value);

export class StadiaMapBlockProcessor extends MapLibreProviderBase {
  constructor(app: App, extensionSettings: IPlaceExtensionSettings, units: UnitsSystem, developerMode = false) {
    super(app, extensionSettings, units, developerMode);
    installMaplibreWorker(maplibregl, maplibreWorkerCode);
    setGlRuntime(maplibregl);
  }

protected getStyleUrl(style: string): string | undefined {
    return stadiaStyleUrl(style);
  }

  protected override getSupportedStyles(): string[] {
    return STADIA_STYLE_IDS;
  }

  protected getProviderClassName(): string {
    return 'stadia';
  }

  protected override getCacheableResourceUrl(url: string): string {
    return this.addApiKeyToStadiaUrl(url);
  }

  protected override getMapOptions(_blockSettings: ResolvedMapConfig): Record<string, unknown> {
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
