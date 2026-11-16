import { IPlaceExtensionSettings } from "places-shared/settings";
import { ITerrainDemProvider } from "places-shared/services";
import { TerrainDemSpec } from "places-shared/map";
import { stadiaDemSource } from "places-stadia/core";

export class StadiaTerrainDemProvider implements ITerrainDemProvider {
  constructor(private readonly extensionSettings: IPlaceExtensionSettings) {}

  getDemSource(): TerrainDemSpec | null {
    return stadiaDemSource(this.extensionSettings.apiKey ?? '');
  }
}
