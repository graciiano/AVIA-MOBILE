import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

import type { GeoPosition, LocationPermission, LocationTracker } from '@/domain/ports';

export const COURIER_LOCATION_TASK = 'avia-courier-location';

type Sink = (position: GeoPosition) => Promise<void>;
let sink: Sink | null = null;

/** Para onde vão as posições (a composição liga ao `PUT /couriers/me/location`). */
export function setLocationSink(next: Sink | null) {
  sink = next;
}

/**
 * A tarefa precisa existir no escopo global, antes de o app montar: o sistema pode acordar o
 * JavaScript só para entregar posições com o app em segundo plano.
 */
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(
  COURIER_LOCATION_TASK,
  async ({ data, error }) => {
    if (error || !data?.locations?.length || !sink) return;
    const last = data.locations[data.locations.length - 1];
    await sink({ latitude: last.coords.latitude, longitude: last.coords.longitude }).catch(
      () => undefined,
    );
  },
);

/**
 * `expo-location` em segundo plano: a cada ~10 s ou 30 m (RN 10), com notificação fixa no
 * Android ("Você está online"), que o sistema exige para o serviço em primeiro plano.
 */
export class ExpoLocationTracker implements LocationTracker {
  async permission(): Promise<LocationPermission> {
    const foreground = await Location.getForegroundPermissionsAsync();
    if (!foreground.granted) return 'denied';
    const background = await Location.getBackgroundPermissionsAsync();
    return background.granted ? 'granted' : 'foregroundOnly';
  }

  async requestPermission(): Promise<LocationPermission> {
    const foreground = await Location.requestForegroundPermissionsAsync();
    if (!foreground.granted) return 'denied';
    const background = await Location.requestBackgroundPermissionsAsync();
    return background.granted ? 'granted' : 'foregroundOnly';
  }

  isTracking(): Promise<boolean> {
    return Location.hasStartedLocationUpdatesAsync(COURIER_LOCATION_TASK).catch(() => false);
  }

  servicesEnabled(): Promise<boolean> {
    return Location.hasServicesEnabledAsync().catch(() => true);
  }

  async start(): Promise<void> {
    await Location.startLocationUpdatesAsync(COURIER_LOCATION_TASK, {
      accuracy: Location.Accuracy.High,
      timeInterval: 10_000,
      distanceInterval: 30,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      activityType: Location.ActivityType.AutomotiveNavigation,
      foregroundService: {
        notificationTitle: 'Você está online',
        notificationBody: 'A AVIA está usando sua localização para oferecer corridas.',
        killServiceOnDestroy: false,
      },
    });
  }

  async stop(): Promise<void> {
    if (await this.isTracking()) await Location.stopLocationUpdatesAsync(COURIER_LOCATION_TASK);
  }
}
