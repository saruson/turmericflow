import { Tractor, HardHat, Warehouse, Truck, Handshake, Microscope, type LucideIcon } from 'lucide-react';
import type { Role } from './types';

export const ROLE_ICONS: Record<Role, LucideIcon> = {
  farmer: Tractor,
  worker: HardHat,
  warehouse: Warehouse,
  transporter: Truck,
  buyer: Handshake,
  expert: Microscope,
};

export const DEMO_LABEL_KEY: Record<Role, string> = {
  farmer: 'role.farmer',
  worker: 'role.worker',
  warehouse: 'role.warehouse',
  transporter: 'role.transporter',
  buyer: 'role.buyer',
  expert: 'role.expert',
};
