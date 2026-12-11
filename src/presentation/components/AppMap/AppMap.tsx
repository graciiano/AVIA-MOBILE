import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme, useThemedStyles } from '../../theme';
import { AppText } from '../AppText/AppText';
import { makeStyles } from './AppMap.styles';

type MapboxModule = typeof import('@rnmapbox/maps');

/** O módulo nativo não existe no Expo Go nem nos testes: aí o mapa vira um aviso. */
function loadMapbox(): MapboxModule | null {
  if (!process.env.EXPO_PUBLIC_MAPBOX_TOKEN) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('@rnmapbox/maps') as MapboxModule;
  } catch {
    return null;
  }
}

export type AppMapProps = {
  /** [longitude, latitude], a ordem da Mapbox. */
  center: [number, number];
  zoom?: number;
  children?: ReactNode;
  /** Centro do mapa quando a pessoa para de arrastar ([longitude, latitude]). */
  onCameraIdle?: (center: [number, number]) => void;
  /** Pontos fixos no mapa (ex.: entregador e destino). */
  markers?: MapMarker[];
};

export type MapMarker = {
  id: string;
  /** [longitude, latitude]. */
  coordinate: [number, number];
  label: string;
  tone?: 'primary' | 'secondary';
};

/** Mapa da Mapbox com o estilo claro ou escuro do tema. */
export function AppMap({ center, zoom = 14, children, onCameraIdle, markers = [] }: AppMapProps) {
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const Mapbox = loadMapbox();

  if (!Mapbox) {
    return (
      <View style={styles.fallback} accessibilityRole="image">
        <AppText variant="bodyMd" color="onSurfaceVariant">
          Mapa indisponível nesta versão do app.
        </AppText>
        {markers.map((marker) => (
          <AppText key={marker.id} variant="labelMd" color="onSurfaceVariant">
            {marker.label}
          </AppText>
        ))}
      </View>
    );
  }

  const { MapView, Camera, MarkerView, StyleURL } = Mapbox;
  return (
    <MapView
      style={styles.map}
      styleURL={theme.scheme === 'dark' ? StyleURL.Dark : StyleURL.Street}
      scaleBarEnabled={false}
      attributionEnabled
      logoEnabled
      onMapIdle={(state) => onCameraIdle?.(state.properties.center as [number, number])}
    >
      <Camera centerCoordinate={center} zoomLevel={zoom} animationDuration={600} />
      {markers.map((marker) => (
        <MarkerView key={marker.id} coordinate={marker.coordinate} allowOverlap>
          <View
            accessibilityLabel={marker.label}
            style={[styles.marker, marker.tone === 'secondary' && styles.markerSecondary]}
          />
        </MarkerView>
      ))}
      {children}
    </MapView>
  );
}
