import { Coordinate } from "places-shared/geo";
import { IPlaceExtensionSettings } from "places-shared/settings";
import { ITrackMatchService, TrackMatchOptions, TrackMatchResult, aggregateTraceEdges, downsampleTrackForTrace, valhallaErrorFromBody, VALHALLA_TRACE_EDGE_ATTRIBUTES } from "places-shared/services";
import { km } from "places-shared/units";
import { logger } from "places-shared/utils";
import { Configuration, ResponseError, RoutingApi, TraceAttributeKey } from "@stadiamaps/api";

export class StadiaTrackMatchService implements ITrackMatchService {
  readonly providerId = "stadia";
  readonly displayName = "Stadia Maps";

  private routingApi: RoutingApi;

  constructor(private extensionSettings: IPlaceExtensionSettings) {
    const config = new Configuration({
      apiKey: extensionSettings.apiKey,
      basePath: "https://api.stadiamaps.com"
    });
    this.routingApi = new RoutingApi(config);
  }

  isAvailable(): boolean {
    return Boolean(this.extensionSettings.apiKey);
  }

  async matchTrack(coordinates: Coordinate[], options?: TrackMatchOptions): Promise<TrackMatchResult> {
    if (coordinates.length < 2) {
      return { ways: [], totalLengthKm: km(0), provider: this.providerId };
    }

    const shape = downsampleTrackForTrace(coordinates).map(coord => ({ lat: coord.latitude, lon: coord.longitude }));

    let response;
    try {
      response = await this.routingApi.traceAttributes({
        traceAttributesRequest: {
          shape,
          costing: options?.costing ?? "pedestrian",
          shapeMatch: "map_snap",
          units: "km",
          filters: {
            action: "include",
            attributes: VALHALLA_TRACE_EDGE_ATTRIBUTES as TraceAttributeKey[],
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
      length: edge.length,
      use: edge.use,
      surface: edge.surface,
      road_class: edge.roadClass,
      begin_shape_index: edge.beginShapeIndex,
    }));
    logger.scope("Stadia").debug(`trace_attributes matched ${edges.length} edges from ${shape.length} shape points`);
    return aggregateTraceEdges(edges, this.providerId, shape.length);
  }
}
