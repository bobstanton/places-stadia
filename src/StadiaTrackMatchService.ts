import { Coordinate } from "places-shared/geo";
import { IPlaceExtensionSettings } from "places-shared/settings";
import { stadiaConfiguration } from "./StadiaConfiguration";
import { ITrackMatchService, TrackMatchOptions, TrackMatchResult, aggregateTraceEdges } from "places-shared/services";
import { downsampleTrackForTrace, valhallaErrorFromBody, VALHALLA_TRACE_EDGE_ATTRIBUTES } from "places-valhalla/core";
import { km } from "places-shared/units";
import { logger } from "places-shared/utils";
import { ResponseError, RoutingApi } from "@stadiamaps/api";

export class StadiaTrackMatchService implements ITrackMatchService {
  readonly providerId = "stadia";
  readonly displayName = "Stadia Maps";

  private routingApi: RoutingApi;

  constructor(private extensionSettings: IPlaceExtensionSettings) {
    const config = stadiaConfiguration(extensionSettings);

    this.routingApi = new RoutingApi(config);
  }

  isAvailable(): boolean {
    return Boolean(this.extensionSettings.apiKey);
  }

  async matchTrack(coordinates: Coordinate[], options: TrackMatchOptions): Promise<TrackMatchResult> {
    if (coordinates.length < 2) {
      return { ways: [], totalLengthKm: km(0), provider: this.providerId };
    }

    const shape = downsampleTrackForTrace(coordinates).map(coord => ({ lat: coord.latitude, lon: coord.longitude }));

    let response;

    try {
      response = await this.routingApi.traceAttributes({
        traceAttributesRequest: {
          shape,
          costing: options.costing,
          shapeMatch: "map_snap",
          units: "km",
          filters: {
            action: "include",
            attributes: [...VALHALLA_TRACE_EDGE_ATTRIBUTES],
          },
        },
      });
    } catch (error) {
      if (error instanceof ResponseError) {
        throw valhallaErrorFromBody(this.displayName, error.response.status, await error.response.text().catch(() => ""));
      }

      throw error;
    }

    const edges = (response.edges ?? []).map(edge => ({
      names: edge.names,
      lengthKm: edge.length,
      use: edge.use,
      surface: edge.surface,
      roadClass: edge.roadClass,
      beginShapeIndex: edge.beginShapeIndex,
    }));

    logger.scope("Stadia").debug(`trace_attributes matched ${edges.length} edges from ${shape.length} shape points`);

    return aggregateTraceEdges(edges, this.providerId, shape.length);
  }
}
