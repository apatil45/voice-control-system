# Address Search Setup Guide

## Overview
The AddressSearch component provides worldwide address autocomplete functionality using **Mapbox Geocoding API** (recommended).

**Features:**
- ✅ High accuracy (70%+ rooftop accuracy in major US cities)
- ✅ FREE tier: 100,000 requests/month
- ✅ USA-only results
- ✅ Real-time autocomplete

## Setup Instructions

### Mapbox Setup (Recommended)

1. **Sign up for Mapbox** (Free account)
   - Go to [Mapbox.com](https://www.mapbox.com/)
   - Click "Sign up" and create a free account
   - No credit card required for free tier

2. **Get your Access Token**
   - After signing up, go to your [Account page](https://account.mapbox.com/)
   - Navigate to "Access tokens" section
   - Copy your **Default public token** (starts with `pk.`)

3. **Configure Environment Variable**
   
   Create a `.env` file in the `voice-control-frontend` directory:
   
   ```env
   VITE_MAPBOX_API_KEY=pk.your_token_here
   ```
   
   **Important**: 
   - Add `.env` to `.gitignore` to keep your API key secure
   - Restart your dev server after adding the key

4. **Test the Component**
   
   The component will automatically use Mapbox once the API key is configured.

### Free Tier Limits

- **100,000 requests/month** (free)
- After limit: $0.50 per 1,000 requests
- Perfect for development and small-medium production apps

### Alternative Providers

#### Option 2: OpenStreetMap Nominatim (FREE - No API key)

1. Sign up at [Mapbox](https://www.mapbox.com/)
2. Get your access token from the dashboard
3. Add to `.env`:

```env
VITE_MAPBOX_API_KEY=your_mapbox_token_here
```

**Free tier:** 100,000 requests/month

### Option 3: Google Places API (PAID)

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the following APIs:
   - **Places API** (for autocomplete)
   - **Geocoding API** (for address details)
4. Create credentials (API Key)
5. Restrict the API key to only the enabled APIs for security
6. Add to `.env`:

```env
VITE_GOOGLE_PLACES_API_KEY=your_api_key_here
```

**Pricing:**
- $200/month credit (covers ~70,000 autocomplete requests)
- After credit: $2.83 per 1,000 autocomplete requests

**Important**: Add `.env` to `.gitignore` to keep your API keys secure!

### 3. Usage

Import and use the AddressSearch component:

```tsx
import AddressSearch from './components/AddressSearch';
import type { AddressSuggestion } from './services/addressSearch';

function MyComponent() {
  const handleAddressSelect = (address: AddressSuggestion) => {
    console.log('Selected address:', address);
    // Use the address data
  };

  return (
    <AddressSearch
      onAddressSelect={handleAddressSelect}
      placeholder="Search for an address in USA..."
    />
  );
}
```

## Features

- ✅ **USA-only results**: Automatically filters to show only US addresses
- ✅ **Real-time autocomplete**: Debounced search with 300ms delay
- ✅ **Keyboard navigation**: Arrow keys, Enter, Escape support
- ✅ **Error handling**: Graceful fallback if API is unavailable
- ✅ **Mock data**: Works in development without API key (limited results)

## API Response Format

The component returns `AddressSuggestion` objects with:
- `id`: Unique place ID
- `formattedAddress`: Full formatted address string
- `streetNumber`, `streetName`, `city`, `state`, `zipCode`: Parsed components
- `country`: Always "US"
- `latitude`, `longitude`: Coordinates (if available)

## Provider Priority

The service automatically selects a provider in this order:
1. **Mapbox** ⭐ (if `VITE_MAPBOX_API_KEY` is set) - **Recommended**
2. **Nominatim** (FREE fallback - no API key needed)
3. **Google Places** (if `VITE_GOOGLE_PLACES_API_KEY` is set - paid option)

## Cost Comparison

| Provider | Cost | Free Tier | Accuracy | Best For |
|----------|------|-----------|----------|----------|
| **Mapbox** ⭐ | FREE | 100K/month | 70-85% | **Production apps** |
| **Nominatim** | FREE | Unlimited* | 60-70% | Development, testing |
| **Google Places** | Paid | $200 credit/month | 95%+ | High accuracy needs |

*Nominatim has 1 request/second rate limit

## Recommendations

- **Production**: Use **Mapbox** (recommended - good accuracy, free tier)
- **Development/Testing**: Use Mapbox or Nominatim (both free)
- **High Traffic/Accuracy**: Use Google Places (paid, highest accuracy)

