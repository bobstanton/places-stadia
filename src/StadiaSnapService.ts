import { isOneOf } from 'places-shared/utils';
import { MapMatchCostingModel, RoutingApi, type TraceAttributeFilterOptions } from "@stadiamaps/api";
import { IPlaceExtensionSettings } from "places-shared/settings";
import { stadiaConfiguration } from "./StadiaConfiguration";
import { ISnapService, SnapRequest, SnapResult, describeProviderThrownError, type SnapOptionSupport, mapTravelMode, shouldSendTimestamps } from "places-shared/services";

import { VALHALLA_COSTINGS, VALHALLA_TRACE_EDGE_ATTRIBUTES, buildAttributeFilter, toSnapResult } from 'places-valhalla/core';
export const STADIA_COSTINGS = VALHALLA_COSTINGS;

const STADIA_SNAP_SUPPORT: SnapOptionSupport = { costing: true, costingOptions: true, timestamps: true, shapeMatch: true, wayDetails: true };

export class StadiaSnapService implements ISnapService {
  private routingApi: RoutingApi;

  constructor(extensionSettings: IPlaceExtensionSettings) {
    this.routingApi = new RoutingApi(stadiaConfiguration(extensionSettings));
  }

  getProviderName(): string {
    return "stadia";
  }

  getOptionSupport(): SnapOptionSupport {
    return STADIA_SNAP_SUPPORT;
  }

  async snapPoints(request: SnapRequest): Promise<SnapResult> {
    // The SDK is camelCase over the same Valhalla body; only the key casing
    // differs from the shared builder's values.
    const costing = request.costing ?? mapTravelMode(request.mode, STADIA_COSTINGS);
    if (!isOneOf(Object.values(MapMatchCostingModel), costing)) throw new Error(`Unsupported Stadia Maps costing model: ${costing}`);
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
          costing,
          shapeMatch: request.shapeMatch ?? "map_snap",
          ...(request.costingOptions && Object.keys(request.costingOptions).length > 0
            ? { costingOptions: { [costing]: request.costingOptions } }
            : {}),
          // `filters` is declared on the SDK's request model; `traceOptions` is
          // not, and the generated client drops undeclared fields on serialization.
          ...(buildAttributeFilter(request.wayDetails ? VALHALLA_TRACE_EDGE_ATTRIBUTES : undefined) as { filters?: TraceAttributeFilterOptions }),
        },
      });
    } catch (error) {
      throw new Error(await describeProviderThrownError({ provider: "Stadia Maps", operation: "snap", requestSummary: `${request.mode}, ${request.points.length} points`, error }), { cause: error });
    }

    return toSnapResult({
      provider: "Stadia Maps",
      request,
      matched: response.matchedPoints,
      encodedShape: response.shape,
      edges: response.edges ?? undefined,
    });
  }
}
