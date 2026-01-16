/**
 * Address search service for worldwide addresses.
 * Supports multiple providers: OpenStreetMap (FREE), Mapbox (free tier), Google Places (paid).
 */

export interface AddressSuggestion {
  id: string;
  formattedAddress: string;
  streetNumber?: string;
  streetName?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  country: string;
  latitude?: number;
  longitude?: number;
}

type ProviderType = 'mapbox' | 'nominatim' | 'google' | 'mock';

/**
 * Get the provider to use based on available API keys
 * Priority: Mapbox (recommended) > Nominatim (free fallback) > Google (paid)
 */
function getProvider(): ProviderType {
  const MAPBOX_API_KEY = import.meta.env.VITE_MAPBOX_API_KEY;
  const GOOGLE_PLACES_API_KEY = import.meta.env.VITE_GOOGLE_PLACES_API_KEY;
  
  // Mapbox is the recommended provider (good accuracy, free tier)
  if (MAPBOX_API_KEY) return 'mapbox';
  // Fallback to free Nominatim if no API keys
  if (!GOOGLE_PLACES_API_KEY) return 'nominatim';
  // Google as last resort (paid)
  return 'google';
}

/**
 * Search for addresses worldwide using the configured provider
 * 
 * @param query - Search query string
 * @returns Promise with array of address suggestions
 */
export async function searchUSAAddresses(
  query: string
): Promise<AddressSuggestion[]> {
  if (!query || query.trim().length < 2) {
    return [];
  }

  const provider = getProvider();

  try {
    switch (provider) {
      case 'nominatim':
        return await searchNominatim(query);
      case 'mapbox':
        return await searchMapbox(query);
      case 'google':
        return await searchGooglePlaces(query);
      default:
        return getMockUSAAddresses(query);
    }
  } catch (error) {
    console.error('[AddressSearch] Error with provider:', provider, error);
    // Fallback to mock data
    return getMockUSAAddresses(query);
  }
}

/**
 * Search using OpenStreetMap Nominatim (FREE, no API key required)
 * Rate limit: 1 request per second
 */
async function searchNominatim(query: string): Promise<AddressSuggestion[]> {
  try {
    // Add delay to respect rate limit (1 req/sec)
    await new Promise(resolve => setTimeout(resolve, 1100));
    
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('q', query);
    url.searchParams.set('format', 'json');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('limit', '10');
    url.searchParams.set('dedupe', '1');

    const response = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'VoiceControlApp/1.0', // Required by Nominatim
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    
    return data.map((item: any, index: number) => ({
      id: `nominatim-${item.place_id || index}`,
      formattedAddress: item.display_name,
      streetNumber: item.address?.house_number,
      streetName: item.address?.road,
      city: item.address?.city || item.address?.town || item.address?.village,
      state: item.address?.state,
      zipCode: item.address?.postcode,
      country: item.address?.country_code?.toUpperCase() || item.address?.country || '',
      latitude: parseFloat(item.lat),
      longitude: parseFloat(item.lon),
    }));
  } catch (error) {
    console.error('[AddressSearch] Nominatim error:', error);
    return [];
  }
}

/**
 * Search using Mapbox Geocoding API (Recommended - FREE tier: 100,000 requests/month)
 * Provides high accuracy with 70%+ rooftop accuracy in major cities worldwide
 */
async function searchMapbox(query: string): Promise<AddressSuggestion[]> {
  const MAPBOX_API_KEY = import.meta.env.VITE_MAPBOX_API_KEY;
  
  if (!MAPBOX_API_KEY) {
    throw new Error('Mapbox API key not configured. Please set VITE_MAPBOX_API_KEY in your .env file');
  }

  try {
    const url = new URL('https://api.mapbox.com/geocoding/v5/mapbox.places/' + encodeURIComponent(query) + '.json');
    url.searchParams.set('access_token', MAPBOX_API_KEY);
    url.searchParams.set('types', 'address'); // Only return addresses
    url.searchParams.set('limit', '10');
    url.searchParams.set('autocomplete', 'true'); // Enable autocomplete for better results

    const response = await fetch(url.toString());
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      if (response.status === 401) {
        throw new Error('Invalid Mapbox API key. Please check your VITE_MAPBOX_API_KEY');
      }
      throw new Error(`Mapbox API error: ${response.status} - ${errorData.message || 'Unknown error'}`);
    }

    const data = await response.json();
    
    if (!data.features || data.features.length === 0) {
      return [];
    }
    
    return data.features.map((feature: any, index: number) => {
      const context = feature.context || [];
      const street = feature.properties?.address || '';
      const city = context.find((c: any) => c.id?.startsWith('place'))?.text || '';
      const state = context.find((c: any) => c.id?.startsWith('region'))?.text || '';
      const zipCode = context.find((c: any) => c.id?.startsWith('postcode'))?.text || '';
      
      // Extract accuracy information if available
      const accuracy = feature.properties?.accuracy || 'unknown';

      const country = context.find((c: any) => c.id?.startsWith('country'))?.text || 
                      feature.properties?.country_code?.toUpperCase() || '';

      return {
        id: feature.id || `mapbox-${index}`,
        formattedAddress: feature.place_name,
        streetNumber: feature.properties?.address_number,
        streetName: street,
        city,
        state,
        zipCode,
        country,
        latitude: feature.center[1],
        longitude: feature.center[0],
      };
    });
  } catch (error) {
    console.error('[AddressSearch] Mapbox error:', error);
    throw error;
  }
}

/**
 * Search using Google Places API (PAID - $200/month credit available)
 */
async function searchGooglePlaces(query: string): Promise<AddressSuggestion[]> {
  const GOOGLE_PLACES_API_KEY = import.meta.env.VITE_GOOGLE_PLACES_API_KEY;

  if (!GOOGLE_PLACES_API_KEY) {
    throw new Error('Google Places API key not configured');
  }

  try {
    const url = new URL('https://maps.googleapis.com/maps/api/place/autocomplete/json');
    url.searchParams.set('input', query);
    url.searchParams.set('key', GOOGLE_PLACES_API_KEY);
    url.searchParams.set('types', 'address'); // Only return addresses

    const response = await fetch(url.toString());
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    if (data.status === 'ZERO_RESULTS') {
      return [];
    }

    if (data.status !== 'OK' && data.status !== 'REQUEST_DENIED') {
      console.warn('[AddressSearch] API error:', data.status, data.error_message);
      return getMockUSAAddresses(query);
    }

    // Get place details for each suggestion to get full address
    const suggestions: AddressSuggestion[] = [];
    
    for (const prediction of data.predictions || []) {
      try {
        const details = await getPlaceDetails(prediction.place_id, GOOGLE_PLACES_API_KEY);
        if (details && details.address_components) {
          const address = parseAddressComponents(details.address_components, details.formatted_address);
          suggestions.push({
            id: prediction.place_id,
            formattedAddress: details.formatted_address || prediction.description,
            streetNumber: address.streetNumber,
            streetName: address.streetName,
            city: address.city,
            state: address.state,
            zipCode: address.zipCode,
            country: address.country || '',
            latitude: details.geometry?.location?.lat,
            longitude: details.geometry?.location?.lng,
          });
        } else {
          // Fallback to prediction description if details fail
          suggestions.push({
            id: prediction.place_id,
            formattedAddress: prediction.description,
            country: '',
          });
        }
      } catch (error) {
        console.warn('[AddressSearch] Error fetching place details:', error);
        // Still add the suggestion with basic info
        suggestions.push({
          id: prediction.place_id,
          formattedAddress: prediction.description,
          country: '',
        });
      }
    }

    return suggestions;
  } catch (error) {
    console.error('[AddressSearch] Error searching addresses:', error);
    return getMockUSAAddresses(query);
  }
}

/**
 * Get detailed place information from Google Places API
 */
async function getPlaceDetails(placeId: string, apiKey: string) {
  const url = new URL('https://maps.googleapis.com/maps/api/place/details/json');
  url.searchParams.set('place_id', placeId);
  url.searchParams.set('key', apiKey);
  url.searchParams.set('fields', 'formatted_address,address_components,geometry');

  const response = await fetch(url.toString());
  const data = await response.json();
  
  if (data.status === 'OK' && data.result) {
    return data.result;
  }
  
  return null;
}

/**
 * Parse Google address components into structured format
 */
function parseAddressComponents(
  components: Array<{ long_name: string; short_name: string; types: string[] }>,
  formattedAddress: string
) {
  const address: {
    streetNumber?: string;
    streetName?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
  } = {};

  for (const component of components) {
    if (component.types.includes('street_number')) {
      address.streetNumber = component.long_name;
    } else if (component.types.includes('route')) {
      address.streetName = component.long_name;
    } else if (component.types.includes('locality')) {
      address.city = component.long_name;
    } else if (component.types.includes('administrative_area_level_1')) {
      address.state = component.short_name; // Use state code (e.g., "CA")
    } else if (component.types.includes('postal_code')) {
      address.zipCode = component.long_name;
    } else if (component.types.includes('country')) {
      address.country = component.short_name; // "US"
    }
  }

  return address;
}

/**
 * Mock addresses for development/testing when API key is not available
 */
function getMockUSAAddresses(query: string): AddressSuggestion[] {
  const mockAddresses: AddressSuggestion[] = [
    {
      id: 'mock-1',
      formattedAddress: '123 Main Street, New York, NY 10001, USA',
      streetNumber: '123',
      streetName: 'Main Street',
      city: 'New York',
      state: 'NY',
      zipCode: '10001',
      country: 'US',
    },
    {
      id: 'mock-2',
      formattedAddress: '456 Oak Avenue, Los Angeles, CA 90001, USA',
      streetNumber: '456',
      streetName: 'Oak Avenue',
      city: 'Los Angeles',
      state: 'CA',
      zipCode: '90001',
      country: 'US',
    },
    {
      id: 'mock-3',
      formattedAddress: '789 Pine Road, Chicago, IL 60601, USA',
      streetNumber: '789',
      streetName: 'Pine Road',
      city: 'Chicago',
      state: 'IL',
      zipCode: '60601',
      country: 'US',
    },
    {
      id: 'mock-4',
      formattedAddress: '10 Downing Street, London, SW1A 2AA, United Kingdom',
      streetNumber: '10',
      streetName: 'Downing Street',
      city: 'London',
      zipCode: 'SW1A 2AA',
      country: 'GB',
    },
    {
      id: 'mock-5',
      formattedAddress: 'Champs-Élysées, 75008 Paris, France',
      streetName: 'Champs-Élysées',
      city: 'Paris',
      zipCode: '75008',
      country: 'FR',
    },
  ];

  // Filter mock addresses based on query
  const lowerQuery = query.toLowerCase();
  return mockAddresses.filter(
    (addr) =>
      addr.formattedAddress.toLowerCase().includes(lowerQuery) ||
      addr.city?.toLowerCase().includes(lowerQuery) ||
      addr.state?.toLowerCase().includes(lowerQuery) ||
      addr.country?.toLowerCase().includes(lowerQuery)
  );
}

