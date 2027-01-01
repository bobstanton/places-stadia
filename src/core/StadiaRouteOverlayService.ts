import { haversineDistance } from "places-shared/geo";
import { type DirectionsOverlayRequest, assertProviderApiKey, ProviderRateLimitTracker, executeRateLimited } from "places-shared/services";
import { ValhallaClient, ValhallaRouteOverlayService } from "places-valhalla/core";
import { trimBaseUrl, type ProviderSettings, type RouteHttpClient } from "places-shared/services";

export const DEFAULT_STADIA_BASE_URL = "https://api.stadiamaps.com";

export const stadiaRateLimits = new ProviderRateLimitTracker(0, "stadia");

export class StadiaClient extends ValhallaClient {
  constructor(settings: ProviderSettings, http: RouteHttpClient) {
    super(settings, request => executeRateLimited(
      stadiaRateLimits,
      new URL(request.url).pathname.split('/').filter(Boolean)[0] ?? 'stadia',
      () => http(request),
    ), async () => {});
  }

  protected override operationUrl(operation: string): string {
    const key = this.settings.apiKey;

    assertProviderApiKey(key, 'Stadia Maps');

    return `${this.getBaseUrl()}/${operation === "sources_to_targets" ? "matrix" : operation}/v1?api_key=${encodeURIComponent(key)}`;
  }

  protected override getBaseUrl(): string {
    return trimBaseUrl(this.settings.baseUrl, DEFAULT_STADIA_BASE_URL);
  }
}

export class StadiaRouteOverlayService extends ValhallaRouteOverlayService {
  constructor(settings: ProviderSettings, http: RouteHttpClient) {
    super(settings, http, new StadiaClient(settings, http));
  }

  override async getDirectionsOverlay(request: DirectionsOverlayRequest) {
    if (request.matrix) {
      const limit = request.mode === "drive" ? 400 : 200;
      const points = request.routes[0] ?? [];
      if (points.length > 11) throw new Error("A matrix supports up to 10 destinations.");
      for (const a of points) for (const b of points) {
        if (haversineDistance(a.latitude, a.longitude, b.latitude, b.longitude) > limit) throw new Error(`Stadia matrix locations must be within ${limit} km of each other.`);
      }
    }
    return super.getDirectionsOverlay(request);
  }

  override getProviderName(): string {
    return "stadia";
  }
}
