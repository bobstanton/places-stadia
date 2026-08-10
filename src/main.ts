import { App, Plugin } from "obsidian";
import { IPlaceExtensionSettings, IPlacesExtensionHostSettings } from "places-shared/settings";
import { IPlacePluginExtension, IPlacePluginExtensionExports, registerPlaceExtensionLifecycle, settingsOnlyExports, PLACES_EXTENSION_API_VERSION, type ExtensionSettingsGroup } from "places-shared/services";
import { Utilities , configureRequestLogging } from "places-shared/utils";
import { apiKeySettingItem, countrySettingItem, styleDropdownItem } from "places-shared/ui";
import { buildImageAlignment } from "places-maplibre-base";
import { StadiaApiService } from "./StadiaApiService";
import { PROVIDER_ICON } from "./provider-icon";
import { StadiaMapBlockProcessor } from "./StadiaMapBlockProcessor";
import { StadiaElevationService } from "./StadiaElevationService";
import { StadiaRouteOverlayService } from "./StadiaRouteOverlayService";
import { StadiaSnapService } from "./StadiaSnapService";
import { StadiaTrackMatchService } from "./StadiaTrackMatchService";
import { StadiaTerrainDemProvider } from "./StadiaTerrainDemProvider";
import "maplibre-gl/dist/maplibre-gl.css";
import "places-maplibre-base/styles.css";

const DEFAULT_SETTINGS: IPlaceExtensionSettings = {
  defaultStyle: "osm-bright"
};

const STADIA_STYLES: Array<{ value: string; name: string }> = [
  { value: "osm-bright", name: "OSM Bright" },
  { value: "alidade-smooth", name: "Alidade Smooth" },
  { value: "alidade-smooth-dark", name: "Alidade Smooth Dark" },
  { value: "outdoors", name: "Outdoors" },
  { value: "stamen-toner", name: "Stamen Toner" },
  { value: "stamen-terrain", name: "Stamen Terrain" },
  { value: "stamen-watercolor", name: "Stamen Watercolor" },
  { value: "alidade-satellite", name: "Alidade Satellite" },
];

export default class StadiaPlugin extends Plugin implements IPlacePluginExtension {

  onload() {
    registerPlaceExtensionLifecycle(this);
  }

  getPlaceExports(app: App, extensionSettings: IPlaceExtensionSettings, mainSettings: IPlacesExtensionHostSettings): IPlacePluginExtensionExports {
    configureRequestLogging(mainSettings.developerMode);
    Utilities.applyDefaults(extensionSettings, DEFAULT_SETTINGS);

    if (!extensionSettings.apiKey) {
      return settingsOnlyExports(this.settingsGroup());
    }

    const mapBlockProcessor = new StadiaMapBlockProcessor(app, extensionSettings, mainSettings.units, mainSettings.developerMode);
    const placesService = new StadiaApiService(extensionSettings);
    const elevationService = new StadiaElevationService(extensionSettings);
    const routeOverlayService = new StadiaRouteOverlayService(extensionSettings);

    // Style names use hyphens but Stadia API requires underscores in URLs
    const styleMap: Record<string, string> = {
      'osm-bright': 'osm_bright',
      'alidade-smooth': 'alidade_smooth',
      'alidade-smooth-dark': 'alidade_smooth_dark',
      'outdoors': 'outdoors',
      'stamen-toner': 'stamen_toner',
      'stamen-terrain': 'stamen_terrain',
      'stamen-watercolor': 'stamen_watercolor',
      'alidade-satellite': 'alidade_satellite'
    };
    const getStyleUrl = (style?: string): string => {
      const styleId = style || extensionSettings.defaultStyle;
      const urlStyleName = styleMap[styleId] || styleId.replace(/-/g, '_');
      return `https://tiles.stadiamaps.com/styles/${urlStyleName}.json?api_key=${extensionSettings.apiKey}`;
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
      settingsGroup: this.settingsGroup()
    };
  }

  private settingsGroup(): ExtensionSettingsGroup {
    return {
      heading: "Stadia Maps",
      items: [
        apiKeySettingItem("Stadia Maps"),
        countrySettingItem(),
        styleDropdownItem({
          desc: "Default vector map style for Stadia Maps",
          styles: STADIA_STYLES,
          fallbackStyle: "osm-bright"
        }),
      ],
    };
  }
}
