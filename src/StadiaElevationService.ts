import { loggedRequestUrl as requestUrl } from "places-shared/utils";
import { Meters, meters } from "places-shared/units";
import { Coordinate } from "places-shared/geo";
import { IPlaceExtensionSettings } from "places-shared/settings";
import { ElevationServiceBase, formatProviderApiError } from "places-shared/services";

export class StadiaElevationService extends ElevationServiceBase {
  constructor(extensionSettings: IPlaceExtensionSettings) {
    super(extensionSettings);
  }

  protected async getElevationForPoints(coordinates: Coordinate[]): Promise<Meters[]> {
    if (coordinates.length === 0) {
      return [];
    }

    const requestBody = {
      shape: coordinates.map(coord => ({ lat: coord.latitude, lon: coord.longitude }))
    };

    const url = `https://api.stadiamaps.com/elevation/v1?api_key=${this.extensionSettings.apiKey}`;

    const response = await requestUrl({
      url,
      method: 'POST',
      contentType: 'application/json',
      body: JSON.stringify(requestBody)
    });

    if (response.status >= 400) {
      throw new Error(formatProviderApiError({
        provider: "Stadia Maps",
        operation: "elevation",
        status: response.status,
        json: response.json,
        text: response.text
      }));
    }

    const data: unknown = response.json;

    if (!Array.isArray(data)) {
      throw new Error("Unexpected response format from Stadia Maps elevation API");
    }

    return data.map((point: unknown) => {
      if (typeof point !== 'object' || point === null || !('elevation' in point) || typeof point.elevation !== 'number') {
        throw new Error("Unexpected response item from Stadia Maps elevation API");
      }
      return meters(point.elevation);
    });
  }

  getProviderName(): string {
    return "stadia";
  }

  protected getProviderDisplayName(): string {
    return "Stadia Maps";
  }
}
