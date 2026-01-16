/**
 * Example component demonstrating AddressSearch usage.
 * This can be integrated into your app wherever address search is needed.
 */

import React, { useState } from 'react';
import AddressSearch from './AddressSearch';
import type { AddressSuggestion } from '../services/addressSearch';
import { MapPin, CheckCircle } from 'lucide-react';

export default function AddressSearchExample() {
  const [selectedAddress, setSelectedAddress] = useState<AddressSuggestion | null>(null);

  const handleAddressSelect = (address: AddressSuggestion) => {
    setSelectedAddress(address);
    console.log('Selected address:', address);
    // Here you can send the address to your backend, save it, etc.
  };

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h2 className="text-2xl font-bold text-gray-900 mb-4">Address Search</h2>
      
      <div className="mb-6">
        <AddressSearch
          onAddressSelect={handleAddressSelect}
          placeholder="Search for an address..."
        />
      </div>

      {selectedAddress && (
        <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg">
          <div className="flex items-start">
            <CheckCircle className="h-5 w-5 text-green-600 mr-3 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-green-900 mb-2">Selected Address</h3>
              <div className="space-y-1 text-sm text-green-800">
                <p className="font-medium">{selectedAddress.formattedAddress}</p>
                {selectedAddress.city && selectedAddress.state && (
                  <p className="flex items-center">
                    <MapPin className="h-4 w-4 mr-1" />
                    {selectedAddress.city}, {selectedAddress.state} {selectedAddress.zipCode || ''}
                  </p>
                )}
                {selectedAddress.latitude && selectedAddress.longitude && (
                  <p className="text-xs text-green-700">
                    Coordinates: {selectedAddress.latitude.toFixed(6)}, {selectedAddress.longitude.toFixed(6)}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <p className="text-sm text-blue-800">
          <strong>Note:</strong> This component searches for addresses worldwide using Mapbox Geocoding API. 
          Configure your <code>VITE_MAPBOX_API_KEY</code> in your <code>.env</code> file for best results.
          Free tier: 100,000 requests/month.
        </p>
      </div>
    </div>
  );
}

