import { App, Plugin } from "obsidian";
import { IPlaceExtensionSettings, IPlacesExtensionHostSettings } from "places-shared/settings";
import { IPlacePluginExtension, IPlacePluginExtensionExports, registerPlaceExtensionLifecycle, settingsOnlyExports, PLACES_EXTENSION_API_VERSION, type ExtensionSettingsGroup } from "places-shared/obsidian/services";
import { configureRequestLogging } from "places-shared/utils";
import { apiKeySettingItem, countrySettingItem, settingsPageStatus, styleDropdownItem } from "places-shared/obsidian/ui";
import { buildImageAlignment } from "places-shared/obsidian/maplibre";
import { StadiaApiService } from "./StadiaApiService";
import { PROVIDER_ICON } from "./provider-icon";
import { StadiaMapBlockProcessor } from "./StadiaMapBlockProcessor";
import { StadiaElevationService } from "./StadiaElevationService";
import { StadiaRouteOverlayService } from "./StadiaRouteOverlayService";
import { StadiaSnapService } from "./StadiaSnapService";
import { StadiaTrackMatchService } from "./StadiaTrackMatchService";
import { StadiaTerrainDemProvider } from "./StadiaTerrainDemProvider";
import "maplibre-gl/dist/maplibre-gl.css";
import "places-shared/error-styles.css";
import "places-shared/maplibre-styles.css";
import { STADIA_STYLES, stadiaStyleUrl } from "./StadiaStyles";
import { createStadiaOverlayPresets } from "places-stadia/core";

const DEFAULT_SETTINGS: IPlaceExtensionSettings = {
  country: "us",
  defaultStyle: "osm-bright"
};

export default class StadiaPlugin extends Plugin implements IPlacePluginExtension {
  readonly settingsDefaults = DEFAULT_SETTINGS;
  override onload() {
    registerPlaceExtensionLifecycle(this, PROVIDER_ICON);
  }

  getPlaceExports(app: App, extensionSettings: IPlaceExtensionSettings, mainSettings: IPlacesExtensionHostSettings): IPlacePluginExtensionExports {
    configureRequestLogging(mainSettings.developerMode);

    if (!extensionSettings.apiKey) {
      return settingsOnlyExports(this.settingsGroup(extensionSettings));
    }

    const mapBlockProcessor = new StadiaMapBlockProcessor(app, extensionSettings, mainSettings.units, mainSettings.developerMode);
    const placesService = new StadiaApiService(extensionSettings);
    const elevationService = new StadiaElevationService(extensionSettings);
    const routeOverlayService = new StadiaRouteOverlayService(extensionSettings);

    const getStyleUrl = (style?: string): string => {
      const styleId = style ?? extensionSettings.defaultStyle;
      const url = stadiaStyleUrl(styleId, extensionSettings.apiKey);

      if (!url) throw new Error(`Unknown Stadia map style "${styleId}". Choose a supported style in the block or in Places settings.`);

      return url;
    };

    return {
      apiVersion: PLACES_EXTENSION_API_VERSION,
      providers: [
        {
          name: "stadia",
          mapDefaults: { style: extensionSettings.defaultStyle },
          styles: STADIA_STYLES.map(s => s.value),
          features: {
            poiDiscovery: true,
            vector: true,
            tileCache: true
          },
          map: mapBlockProcessor,
          imageAlignment: buildImageAlignment(app, 'Stadia', getStyleUrl),
          geocoding: {
            service: placesService,
            icon: PROVIDER_ICON
          },
          elevation: elevationService,
          routeOverlay: routeOverlayService,
          snap: new StadiaSnapService(extensionSettings),
          trackMatch: new StadiaTrackMatchService(extensionSettings),
          terrain: new StadiaTerrainDemProvider(extensionSettings)
        }
      ],
      overlayPresets: createStadiaOverlayPresets(() => extensionSettings.apiKey),
      settingsGroup: this.settingsGroup(extensionSettings)
    };
  }

  private settingsGroup(settings: IPlaceExtensionSettings): ExtensionSettingsGroup {
    return {
      heading: "Stadia Maps",
      ...settingsPageStatus(() => Boolean(settings.apiKey?.trim())),
      reloadOn: ["apiKey", "defaultStyle", "country"],
      items: [
        apiKeySettingItem("Stadia Maps"),
        countrySettingItem({ codeLength: '2-3' }),
        styleDropdownItem({
          styles: STADIA_STYLES,
          fallbackStyle: "osm-bright"
        }),
      ],
    };
  }
}
