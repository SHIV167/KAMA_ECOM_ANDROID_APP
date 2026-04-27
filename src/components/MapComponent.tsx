import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE, Region } from 'react-native-maps';
import { fetchSettings } from '../lib/settings';

interface MapComponentProps {
  initialRegion?: Region;
  markers?: Array<{
    id: string;
    latitude: number;
    longitude: number;
    title?: string;
    description?: string;
  }>;
  onMarkerPress?: (marker: any) => void;
  style?: any;
}

const { width, height } = Dimensions.get('window');

const DEFAULT_REGION: Region = {
  latitude: 28.6139, // Delhi coordinates
  longitude: 77.2090,
  latitudeDelta: 0.0922,
  longitudeDelta: 0.0421,
};

export default function MapComponent({
  initialRegion = DEFAULT_REGION,
  markers = [],
  onMarkerPress,
  style,
}: MapComponentProps) {
  const [mapApiKey, setMapApiKey] = useState<string>('');
  const [region, setRegion] = useState<Region>(initialRegion);

  useEffect(() => {
    const loadMapSettings = async () => {
      try {
        const settings = await fetchSettings();
        if (settings.googleMapsApiKey) {
          setMapApiKey(settings.googleMapsApiKey);
          console.log('[Map] Google Maps API key loaded from settings');
        }
      } catch (error) {
        console.error('[Map] Failed to load settings:', error);
      }
    };

    loadMapSettings();
  }, []);

  const handleRegionChange = (newRegion: Region) => {
    setRegion(newRegion);
  };

  return (
    <View style={[styles.container, style]}>
      {mapApiKey ? (
        <MapView
          provider={PROVIDER_GOOGLE}
          style={styles.map}
          initialRegion={initialRegion}
          region={region}
          onRegionChangeComplete={handleRegionChange}
          showsUserLocation={true}
          showsMyLocationButton={true}
          showsCompass={true}
          showsScale={true}
          showsTraffic={false}
          showsBuildings={false}
          zoomEnabled={true}
          rotateEnabled={true}
          scrollEnabled={true}
          pitchEnabled={true}
          toolbarEnabled={false}
        >
          {markers.map((marker) => (
            <Marker
              key={marker.id}
              coordinate={{
                latitude: marker.latitude,
                longitude: marker.longitude,
              }}
              title={marker.title}
              description={marker.description}
              onPress={() => onMarkerPress?.(marker)}
            />
          ))}
        </MapView>
      ) : (
        <View style={styles.loadingContainer}>
          <View style={styles.placeholder} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  map: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#e0e0e0',
  },
  placeholder: {
    width: width * 0.9,
    height: height * 0.6,
    backgroundColor: '#d0d0d0',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

// Example usage for store locator
export const StoreLocatorMap = () => {
  const storeLocations = [
    {
      id: '1',
      latitude: 28.6139,
      longitude: 77.2090,
      title: 'Main Store',
      description: 'Primary retail location',
    },
    {
      id: '2',
      latitude: 28.6353,
      longitude: 77.2240,
      title: 'Branch Store',
      description: 'Secondary retail location',
    },
  ];

  return (
    <MapComponent
      markers={storeLocations}
      onMarkerPress={(marker) => {
        console.log('Store selected:', marker);
      }}
    />
  );
};
