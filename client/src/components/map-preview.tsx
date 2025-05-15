import { useEffect, useState } from "react";
import { Map } from "lucide-react";

interface MapPreviewProps {
  address: string;
}

export function MapPreview({ address }: MapPreviewProps) {
  const [mapUrl, setMapUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Only attempt to load map if we have a substantial address
    if (address && address.length > 10) {
      setLoading(true);
      
      // Debounce the map loading to prevent too many requests while typing
      const handler = setTimeout(() => {
        // Encode the address for the URL
        const encodedAddress = encodeURIComponent(address);
        
        // Create Google Maps Static API URL or other map provider
        // In a real app, you would use your API key here
        // For demo purposes, we're just showing a Google Maps link
        setMapUrl(`https://maps.google.com/maps?q=${encodedAddress}&t=&z=13&ie=UTF8&iwloc=&output=embed`);
        setLoading(false);
      }, 1000);
      
      return () => {
        clearTimeout(handler);
      };
    } else {
      setMapUrl(null);
    }
  }, [address]);

  return (
    <div className="mt-2 h-40 bg-gray-200 rounded-md flex items-center justify-center border border-gray-300 overflow-hidden">
      {loading ? (
        <div className="text-center">
          <svg className="animate-spin h-6 w-6 text-primary mx-auto mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <p className="text-sm text-gray-500">Loading map...</p>
        </div>
      ) : mapUrl ? (
        <iframe
          width="100%"
          height="100%"
          frameBorder="0"
          scrolling="no"
          marginHeight={0}
          marginWidth={0}
          src={mapUrl}
          title="Map"
        ></iframe>
      ) : (
        <div className="text-center">
          <Map className="h-8 w-8 text-gray-400 mx-auto mb-2" />
          <p className="text-sm text-gray-500">Enter an address to see the map</p>
        </div>
      )}
    </div>
  );
}
