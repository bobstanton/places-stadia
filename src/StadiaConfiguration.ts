import { stadiaRateLimits } from "places-valhalla/core";
import { Configuration } from "@stadiamaps/api";
import { IPlaceExtensionSettings } from "places-shared/settings";
import { createRequestUrlFetch, executeRateLimited } from "places-shared/services";

export const STADIA_BASE_PATH = "https://api.stadiamaps.com";

function operationOf(url: string): string {
  return new URL(url).pathname.split("/").filter(Boolean)[0] ?? "stadia";
}

const stadiaFetch = createRequestUrlFetch((url, send) => executeRateLimited(stadiaRateLimits, operationOf(url), send));

export function stadiaConfiguration(extensionSettings: IPlaceExtensionSettings): Configuration {
  return new Configuration({
    apiKey: extensionSettings.apiKey,
    basePath: STADIA_BASE_PATH,
    fetchApi: stadiaFetch,
  });
}
