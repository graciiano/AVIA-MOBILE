import { File } from 'expo-file-system';

import type { PhotoCache } from '@/domain/ports';

/** Apaga a foto do cache do app depois do envio (documentos do entregador, RN 15). */
export class FilePhotoCache implements PhotoCache {
  async discard(uri: string): Promise<void> {
    try {
      const file = new File(uri);
      if (file.exists) file.delete();
    } catch {
      // Já apagada ou fora do cache: nada a fazer.
    }
  }
}
