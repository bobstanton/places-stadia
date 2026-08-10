import { Configuration, type MapMatchCostingModel, RoutingApi, type TraceAttributeFilterOptions } from "@stadiamaps/api";
import { IPlaceExtensionSettings } from "places-shared/settings";
import { ISnapService, SnapRequest, SnapResult, describeProviderThrownError, buildAttributeFilter, describeUnsupportedSnapOptions, mapTravelMode, shouldSendTimestamps, toSnapResult } from "places-shared/services";

export const STADIA_COSTINGS = { walk: "pedestrian", bike: "bicycle", drive: "auto" } as const;

// Stadia runs Valhalla and accepts everything except Mapbox's own two options.
const STADIA_SNAP_SUPPORT = { costing: true, costingOptions: true, timestamps: true, shapeMatch: true, attributes: true } as const;

export class StadiaSnapService implements ISnapService {
  private routingApi: RoutingApi;

  constructor(extensionSettings: IPlaceExtensionSettings) {
    this.routingApi = new RoutingApi(new Configuration({
      apiKey: extensionSettings.apiKey,
      basePath: "https://api.stadiamaps.com",
    }));
  }

  getProviderName(): string {
    return "stadia";
  }

  describeUnsupportedRequest(request: SnapRequest): string[] {
    return describeUnsupportedSnapOptions("Stadia Maps", request, STADIA_SNAP_SUPPORT);
  }

  async snapPoints(request: SnapRequest): Promise<SnapResult> {
    // The SDK is camelCase over the same Valhalla body; only the key casing
    // differs from the shared builder's values.
    const costing = request.costing ?? mapTravelMode(request.mode, STADIA_COSTINGS);
    const sendTimes = shouldSendTimestamps(request);
    let response;
    try {
      response = await this.routingApi.traceAttributes({
        traceAttributesRequest: {
          shape: request.points.map((point) => ({
            lat: point.latitude,
            lon: point.longitude,
            ...(request.radiusMeters !== undefined ? { radius: request.radiusMeters } : {}),
            ...(sendTimes && point.time ? { time: Math.round(point.time.getTime() / 1000) } : {}),
          })),
          costing: costing as MapMatchCostingModel,
          shapeMatch: request.shapeMatch ?? "map_snap",
          ...(request.costingOptions && Object.keys(request.costingOptions).length > 0
            ? { costingOptions: { [costing]: request.costingOptions } }
            : {}),
          // `filters` is declared on the SDK's request model; `traceOptions` is
          // not, and the generated client drops undeclared fields on serialization.
          ...(buildAttributeFilter(request.attributes) as { filters?: TraceAttributeFilterOptions }),
        },
      });
    } catch (error) {
      throw new Error(await describeProviderThrownError({ provider: "Stadia Maps", operation: "snap", requestSummary: `${request.mode}, ${request.points.length} points`, error }));
    }

    return toSnapResult({
      provider: "Stadia Maps",
      request,
      matched: response.matchedPoints,
      encodedShape: response.shape,
      edges: response.edges,
    });
  }
}
