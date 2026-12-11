import type { ComponentProps } from 'react';
import type Ionicons from '@expo/vector-icons/Ionicons';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Ícone pelo apelido do endereço (Figma: casa, prédio, pino). */
export function addressIcon(label: string | null): IconName {
  const value = label?.toLowerCase() ?? '';
  if (value === 'casa') return 'home-outline';
  if (value === 'trabalho') return 'business-outline';
  return 'location-outline';
}
