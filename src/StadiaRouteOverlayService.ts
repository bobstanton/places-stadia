import { StadiaRouteOverlayService as CoreStadiaRouteOverlayService } from 'places-valhalla/core';
import { loggedRouteHttpClient } from "places-shared/services";
import type { IPlaceExtensionSettings } from "places-shared/settings";

export class StadiaRouteOverlayService extends CoreStadiaRouteOverlayService {
  constructor(settings: IPlaceExtensionSettings) {
    super(settings, loggedRouteHttpClient);
  }
}
