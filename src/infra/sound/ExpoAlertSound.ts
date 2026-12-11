import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Vibration } from 'react-native';

import type { AlertSound } from '@/domain/ports';

// Toque curto gerado para a AVIA (dois tons e uma pausa); em loop vira o alerta contínuo.
const CHIME = require('../../../assets/sounds/new-order.wav');

const VIBRATION = [0, 500, 700];

/**
 * Alerta de pedido novo (RN 13): toca mesmo com o aparelho no silencioso e vibra em loop
 * até a fila não ter mais pedido esperando aceite. Com o app fechado, quem avisa é o push.
 */
export class ExpoAlertSound implements AlertSound {
  private player: AudioPlayer | null = null;

  async start(): Promise<void> {
    if (this.player) return;
    await setAudioModeAsync({ playsInSilentMode: true });
    const player = createAudioPlayer(CHIME);
    player.loop = true;
    player.volume = 1;
    player.play();
    this.player = player;
    Vibration.vibrate(VIBRATION, true);
  }

  async stop(): Promise<void> {
    Vibration.cancel();
    const player = this.player;
    this.player = null;
    if (!player) return;
    player.pause();
    player.remove();
  }
}
