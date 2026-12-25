import { GeospatialApi } from "@stadiamaps/api";
import { Meters, meters } from "places-shared/units";
import { Coordinate } from "places-shared/geo";
import { IPlaceExtensionSettings } from "places-shared/settings";
import { ElevationServiceBase, describeProviderThrownError } from "places-shared/services";
import { stadiaConfiguration } from "./StadiaConfiguration";

export class StadiaElevationService extends ElevationServiceBase {
  private readonly geospatialApi: GeospatialApi;

  constructor(extensionSettings: IPlaceExtensionSettings) {
    super(extensionSettings);
    this.geospatialApi = new GeospatialApi(stadiaConfiguration(extensionSettings));
  }

  protected async getElevationForPoints(coordinates: Coordinate[]): Promise<Meters[]> {
    if (coordinates.length === 0) {
      return [];
    }

    let response;

    try {
      response = await this.geospatialApi.elevation({
        heightRequest: {
          shape: coordinates.map(coordinate => ({ lat: coordinate.latitude, lon: coordinate.longitude })),
        },
      });
    } catch (error) {
      throw new Error(await describeProviderThrownError({ provider: "Stadia Maps", operation: "elevation", error }), { cause: error });
    }

    const heights = response.height;

    if (!Array.isArray(heights) || heights.length !== coordinates.length) {
      throw new Error("Unexpected response format from Stadia Maps elevation API");
    }

    return heights.map(height => {
      if (typeof height !== "number") {
        throw new Error("Unexpected response item from Stadia Maps elevation API");
      }

      return meters(height);
    });
  }

  getProviderName(): string {
    return "stadia";
  }

  protected override getProviderDisplayName(): string {
    return "Stadia Maps";
  }
}
