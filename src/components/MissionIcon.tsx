import React from 'react';
import {
  BedDouble,
  Coffee,
  Droplets,
  Flame,
  Heart,
  Leaf,
  Monitor,
  Package,
  Shirt,
  ShoppingBag,
  Sofa,
  Sparkles,
  Utensils,
  Wrench,
} from 'lucide-react';
import { MissionIconKey } from '../types/mission';

export const MISSION_ICON_OPTIONS: Array<{ key: MissionIconKey; label: string }> = [
  { key: 'sparkles', label: 'Clean' },
  { key: 'utensils', label: 'Kitchen' },
  { key: 'coffee', label: 'Coffee' },
  { key: 'monitor', label: 'Office' },
  { key: 'shirt', label: 'Laundry' },
  { key: 'droplets', label: 'Bath' },
  { key: 'sofa', label: 'Lounge' },
  { key: 'bed', label: 'Bedroom' },
  { key: 'leaf', label: 'Garden' },
  { key: 'wrench', label: 'Fix' },
  { key: 'shopping', label: 'Shop' },
  { key: 'package', label: 'Parcel' },
  { key: 'flame', label: 'Urgent' },
  { key: 'heart', label: 'Love' },
];

export const MissionIcon: React.FC<{
  icon: MissionIconKey;
  size?: number;
  className?: string;
  strokeWidth?: number;
}> = ({ icon, size = 16, className = '', strokeWidth = 2.2 }) => {
  const props = { size, className, strokeWidth };
  switch (icon) {
    case 'utensils':
      return <Utensils {...props} />;
    case 'monitor':
      return <Monitor {...props} />;
    case 'shirt':
      return <Shirt {...props} />;
    case 'droplets':
      return <Droplets {...props} />;
    case 'sofa':
      return <Sofa {...props} />;
    case 'bed':
      return <BedDouble {...props} />;
    case 'wrench':
      return <Wrench {...props} />;
    case 'leaf':
      return <Leaf {...props} />;
    case 'shopping':
      return <ShoppingBag {...props} />;
    case 'coffee':
      return <Coffee {...props} />;
    case 'package':
      return <Package {...props} />;
    case 'flame':
      return <Flame {...props} />;
    case 'heart':
      return <Heart {...props} />;
    case 'sparkles':
    default:
      return <Sparkles {...props} />;
  }
};
