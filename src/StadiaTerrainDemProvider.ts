import { IPlaceExtensionSettings } from "places-shared/settings";
import { ITerrainDemProvider } from "places-shared/services";
import { TerrainDemSpec } from "places-shared/map";

export class StadiaTerrainDemProvider implements ITerrainDemProvider {
  constructor(private readonly extensionSettings: IPlaceExtensionSettings) {}

  getDemSource(): TerrainDemSpec | null {
    const key = this.extensionSettings.apiKey;
    if (!key) return null;
    return {
      tiles: [`https://tiles.stadiamaps.com/data/terrarium/{z}/{x}/{y}.png?api_key=${key}`],
      encoding: 'terrarium',
      tileSize: 256,
      maxzoom: 12,
    };
  }
}
