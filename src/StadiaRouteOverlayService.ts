import type * as GeoJSON from "geojson";
import { decode as decodePolyline } from "@googlemaps/polyline-codec";
import { Configuration, DistanceUnit, RoutingApi } from "@stadiamaps/api";
import { type IPlaceExtensionSettings } from "places-shared/settings";
import { type DirectionsOverlayRequest, type IsochroneOverlayRequest, type RouteOverlayCapabilities, type RouteOverlayService, appendDirectionsRouteFeatures, assertProviderApiKey, buildDirectionsRouteFeature, formatIsochroneFeatureName, decorateIsochroneFeatureProperties, describeProviderThrownError, buildRouteLegMetrics, formatRouteDistance, getIsochroneStyleColors, mapTravelMode } from "places-shared/services";
import { STADIA_COSTINGS } from "./StadiaSnapService";

export class StadiaRouteOverlayService implements RouteOverlayService {
  private routingApi: RoutingApi;

  constructor(private extensionSettings: IPlaceExtensionSettings) {
    this.routingApi = new RoutingApi(new Configuration({
      apiKey: extensionSettings.apiKey,
      basePath: "https://api.stadiamaps.com",
    }));
  }

  getProviderName(): string {
    return "stadia";
  }

  getCapabilities(): RouteOverlayCapabilities {
    return {
      routeOptimization: true,
      distanceIsochrones: true,
      polygonIsochrones: true,
    };
  }

  async getDirectionsOverlay(request: DirectionsOverlayRequest): Promise<GeoJSON.FeatureCollection> {
    assertProviderApiKey(this.extensionSettings.apiKey, "Stadia Maps");
    const features: GeoJSON.Feature[] = [];

    for (let index = 0; index < request.routes.length; index++) {
      const route = request.routes[index];
      if (route.length < 2) continue;

      const routeRequest = {
          id: `route-${index + 1}`,
          locations: route.map((point) => ({ lat: point.latitude, lon: point.longitude })),
          costing: mapTravelMode(request.mode, STADIA_COSTINGS),
          directionsType: "none" as const,
          units: DistanceUnit.Km,
        };

      const result = await this.callStadiaApi(
        request.optimize ? "Stadia optimized route" : "Stadia route",
        () => request.optimize
          ? this.routingApi.optimizedRoute({ optimizedRouteRequest: routeRequest })
          : this.routingApi.route({ routeRequest }),
        `${request.mode}, ${route.length} waypoint${route.length === 1 ? "" : "s"}`,
      );

      const trip = (result as { trip?: { locations?: Array<{ originalIndex?: number }>; legs?: Array<{ shape?: string; summary?: { length?: number; time?: number } }>; summary?: { length?: number; time?: number } } }).trip;
      const coordinates: number[][] = [];
      for (const leg of trip?.legs ?? []) {
        if (!leg.shape) continue;
        const decoded = decodePolyline(leg.shape, 6);
        coordinates.push(...decoded.map(([lat, lng]) => [lng, lat]));
      }
      if (coordinates.length === 0) continue;

      const distanceMeters = Number(trip?.summary?.length ?? 0) * 1000;
      const durationSeconds = Number(trip?.summary?.time ?? 0);
      const orderedRoute = request.optimize ? getStadiaOptimizedRoute(route, trip?.locations) : route;
      const legs = buildRouteLegMetrics(orderedRoute, (trip?.legs ?? []).map(leg => ({
        distanceMeters: Number(leg.summary?.length ?? 0) * 1000,
        durationSeconds: Number(leg.summary?.time ?? 0),
      })));
      await appendDirectionsRouteFeatures(features, buildDirectionsRouteFeature({
        request,
        provider: "stadia",
        routeIndex: index,
        route: orderedRoute,
        geometry: { type: "LineString", coordinates },
        optimized: request.optimize === true,
        distanceMeters,
        durationSeconds,
        legs,
      }), request);
    }

    return { type: "FeatureCollection", features };
  }

  async getIsochroneOverlay(request: IsochroneOverlayRequest): Promise<GeoJSON.FeatureCollection> {
    assertProviderApiKey(this.extensionSettings.apiKey, "Stadia Maps");
    const features: GeoJSON.Feature[] = [];

    for (const center of request.centers) {
      const colors = getIsochroneStyleColors(request.ranges.length, request.style);
      const result = await this.callStadiaApi("Stadia isochrone", () => this.routingApi.isochrone({
        isochroneRequest: {
          id: "isochrone",
          locations: [{ lat: center.latitude, lon: center.longitude }],
          costing: mapTravelMode(request.mode, STADIA_COSTINGS),
          polygons: request.polygons,
          contours: request.ranges.map((range, index) => ({
            [request.rangeType === "time" ? "time" : "distance"]: request.rangeType === "time" ? range : range / 1000,
            color: colors[index].replace(/^#/, ""),
          })),
        },
      }), `${request.mode}, ${request.rangeType} ranges ${request.ranges.join(", ")}`);

      for (const feature of (result as GeoJSON.FeatureCollection).features ?? []) {
        // Valhalla isochrone features carry the requested value in `contour`
        // (minutes or km per `metric`) and echo the requested `color`.
        const contour = Number(feature.properties?.contour);
        const color = `#${String(feature.properties?.color ?? colors[0]).replace(/^#/, "")}`;
        features.push({
          ...feature,
          properties: decorateIsochroneFeatureProperties({
            ...(feature.properties ?? {}),
            name: formatIsochroneFeatureName(request.name ?? center.name, request.mode, request.rangeType === "time" ? `${contour} min` : formatRouteDistance(contour * 1000)),
            provider: "stadia",
            metric: request.rangeType,
            contour,
          }, color, request.style),
        });
      }
    }

    return { type: "FeatureCollection", features };
  }


  private async callStadiaApi<T>(operation: string, request: () => Promise<T>, requestSummary?: string): Promise<T> {
    try {
      return await request();
    } catch (error) {
      throw new Error(await describeProviderThrownError({ provider: "Stadia Maps", operation: operation.replace(/^Stadia\s+/i, ""), requestSummary, error }));
    }
  }
}

function getStadiaOptimizedRoute(route: DirectionsOverlayRequest["routes"][number], locations: Array<{ originalIndex?: number }> | undefined): DirectionsOverlayRequest["routes"][number] {
  if (!locations || locations.length === 0) {
    return route;
  }

  return locations
    .map((location, order) => route[location.originalIndex ?? order])
    .filter((point): point is DirectionsOverlayRequest["routes"][number][number] => point !== undefined);
}

