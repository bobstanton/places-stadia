import { Place } from "places-shared/place";
import { Coordinate, PlacesBoundingBox } from "places-shared/geo";
import { km } from "places-shared/units";
import { IPlaceExtensionSettings } from "places-shared/settings";
import { stadiaConfiguration } from "./StadiaConfiguration";
import { IPlacesService, lookupPlaceWithNearOrInQuery } from "places-shared/services";
import { logger, parseCountryCodes } from "places-shared/utils";
import { GeocodingApi, FeaturePropertiesV2, FeaturePropertiesV2Properties } from "@stadiamaps/api";

export class StadiaApiService implements IPlacesService {
  private geocodingApi: GeocodingApi;
  extensionSettings: IPlaceExtensionSettings;

  constructor(extensionSettings: IPlaceExtensionSettings) {
    this.extensionSettings = extensionSettings;

    const config = stadiaConfiguration(extensionSettings);

    this.geocodingApi = new GeocodingApi(config);
  }

  private countryOptions(): { boundaryCountry?: string[] } {
    const boundaryCountry = parseCountryCodes(this.extensionSettings.country, 'upper');

    return boundaryCountry.length ? { boundaryCountry } : {};
  }

  async lookupPlace(query: string): Promise<Place[]> {
    return lookupPlaceWithNearOrInQuery(query, {
      search: (searchText, proximity) => this.executeSearch(searchText, proximity),
      geocodeLocation: async (location) => {
        const bounds = await this.geocodeLocationBounds(location);

        return bounds ? { bounds } : null;
      },
      searchInBounds: (searchText, bounds) => this.lookupPlaceInBounds(searchText, bounds),
      filterBoundedResults: true
    });
  }

  async lookupPlaceInBounds(query: string, bounds: PlacesBoundingBox): Promise<Place[]> {
    if (!query || query.trim().length === 0) {
      return [];
    }

    try {
      logger.scope('Places').debug('[Stadia] lookupPlaceInBounds with boundaryRect:', {
        minLat: bounds.minLat, minLon: bounds.minLng,
        maxLat: bounds.maxLat, maxLon: bounds.maxLng
      });

      const response = await this.geocodingApi.searchV2({
        text: query.trim(),
        size: 10,
        lang: "en",
        layers: ['poi', 'address'],
        ...this.countryOptions(),
        boundaryRectMinLat: bounds.minLat,
        boundaryRectMinLon: bounds.minLng,
        boundaryRectMaxLat: bounds.maxLat,
        boundaryRectMaxLon: bounds.maxLng
      });

      if (!Array.isArray(response.features)) {
        return [];
      }

      return response.features.map((feature) => this.convertToPlace(feature)).filter((p): p is Place => p !== null);
    } catch (error) {
      logger.scope('Places').error('[Stadia] lookupPlaceInBounds error:', error);

      throw error;
    }
  }

  private async geocodeLocationBounds(location: string): Promise<PlacesBoundingBox | null> {
    const response = await this.geocodingApi.searchV2({
      text: location,
      size: 1,
      lang: "en",
      // No layers filter: location searches match states and cities.
      ...this.countryOptions()
    });

    if (!response.features || response.features.length === 0) {
      return null;
    }

    const feature = response.features[0];
    const bbox = feature.bbox;

    if (Array.isArray(bbox) && bbox.length >= 4) {
      const [minLng, minLat, maxLng, maxLat] = bbox;

      return new PlacesBoundingBox(minLat, minLng, maxLat, maxLng);
    }

    const coords = feature.geometry?.coordinates;

    if (!coords || coords.length < 2) {
      return null;
    }

    return PlacesBoundingBox.aroundPoint({ longitude: coords[0], latitude: coords[1] }, km(2));
  }

  private async executeSearch(searchText: string, proximityBias?: Coordinate): Promise<Place[]> {
    const response = await this.geocodingApi.searchV2({
      text: searchText,
      size: 10,
      lang: "en",
      layers: ['poi', 'address'],
      ...this.countryOptions(),
      ...(proximityBias && { focusPointLat: proximityBias.latitude, focusPointLon: proximityBias.longitude })
    });

    if (!Array.isArray(response.features)) {
      return [];
    }

    return response.features.map((feature) => this.convertToPlace(feature)).filter((p): p is Place => p !== null);
  }

  private convertToPlace(feature: FeaturePropertiesV2): Place | null {
    const coords = feature.geometry?.coordinates;
    const props = feature.properties;

    if (!coords || coords.length < 2 || !props) {
      return null;
    }

    // Stadia uses [longitude, latitude]
    const [longitude, latitude] = coords;

    return {
      name: props.name || "",
      latitude: latitude,
      longitude: longitude,
      address: this.formatAddress(props),
      city: this.extractCity(props),
      state: this.extractState(props),
      postalCode: props.addressComponents?.postalCode || "",
      country: this.extractCountry(props),
      website: "",
      tags: this.extractTags(props),
      source: "stadia",
      attribution: "© Stadia Maps © OpenStreetMap"
    };
  }

  private formatAddress(props: FeaturePropertiesV2Properties): string {
    if (props.formattedAddressLines && Array.isArray(props.formattedAddressLines)) {
      const addressLines = props.formattedAddressLines
        .filter((line) => line && line.trim() !== props.name)
        .map((line) => line.trim());

      return addressLines.join(", ");
    }

    if (props.formattedAddressLine) {
      let address = props.formattedAddressLine;

      if (props.name && address.startsWith(props.name)) {
        address = address.substring(props.name.length);
        address = address.replace(/^[,\s]+/, '');
      }

      return address;
    }

    const parts: string[] = [];

    const addressComponents = props.addressComponents;

    if (addressComponents?.number && addressComponents?.street) {
      const number = typeof addressComponents.number === 'string' ? addressComponents.number : String(addressComponents.number);
      const street = typeof addressComponents.street === 'string' ? addressComponents.street : String(addressComponents.street);

      parts.push(`${number} ${street}`);
    } else if (addressComponents?.street) {
      const street = typeof addressComponents.street === 'string' ? addressComponents.street : String(addressComponents.street);

      parts.push(street);
    }

    if (props.coarseLocation) {
      parts.push(props.coarseLocation);
    }

    return parts.join(", ");
  }

  private extractCity(props: FeaturePropertiesV2Properties): string {
    if (props.coarseLocation) {
      const parts = props.coarseLocation.split(", ");

      return parts[0] || "";
    }

    return "";
  }

  private extractState(props: FeaturePropertiesV2Properties): string {
    if (props.coarseLocation) {
      const parts = props.coarseLocation.split(", ");

      return parts[1] || "";
    }

    return "";
  }

  private extractCountry(props: FeaturePropertiesV2Properties): string {
    if (props.coarseLocation) {
      const parts = props.coarseLocation.split(", ");

      return parts[parts.length - 1] || "";
    }

    return props.context?.whosonfirst?.country?.name || "";
  }

  private extractTags(props: FeaturePropertiesV2Properties): string[] {
    const tags: string[] = [];

    if (props.layer) {
      tags.push(props.layer);
    }

    if (props.sources && Array.isArray(props.sources)) {
      props.sources.forEach((source) => {
        if (source.source) {
          tags.push(source.source);
        }
      });
    }

    const osm = props.addendum?.osm;

    if (osm) {
      const osmTags: Record<string, unknown> = { ...osm };

      if (osm.brand) {
        tags.push(osm.brand);
      }

      for (const key of ['cuisine', 'amenity', 'shop']) {
        const value = osmTags[key];

        if (typeof value === 'string' && value) tags.push(value);
      }
    }

    return tags
      .filter(tag => tag && typeof tag === 'string' && tag.toLowerCase() !== 'poi')
      .map(tag => tag.replace(/_/g, '-'));
  }

  async lookupPlaceByCoordinates(coordinate: Coordinate): Promise<Place[]> {
    try {
      const response = await this.geocodingApi.reverseV2({
        pointLat: coordinate.latitude,
        pointLon: coordinate.longitude,
        size: 10,
        layers: ['poi', 'address']
      });

      if (!response.features || response.features.length === 0) {
        return [];
      }

      return response.features.map((feature) => this.convertToPlace(feature)).filter((p): p is Place => p !== null);
    } catch (error) {
      logger.scope('Places').error('[Stadia] reverse geocoding failed:', error);

      throw error;
    }
  }
}
