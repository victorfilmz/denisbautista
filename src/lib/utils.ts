import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { UserRole } from '@/types/database';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function normalizeCedula(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 11) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 10)}-${digits.slice(10)}`;
  }
  return raw.trim();
}

export function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function getDashboardPathForRole(role: UserRole): string {
  switch (role) {
    case 'superadmin':
      return '/superadmin';
    case 'alcaldesa':
      return '/alcaldesa';
    case 'regidor':
      return '/regidor';
    case 'coordinador':
      return '/coordinador';
    case 'dirigente':
      return '/dirigente';
    case 'call_center':
      return '/call-center';
    case 'chofer':
      return '/chofer';
    case 'delegado':
      return '/delegado';
  }
}

export function getRoleLabel(role: UserRole): string {
  const labels: Record<UserRole, string> = {
    superadmin: 'Superadministrador SaaS',
    alcaldesa: 'Candidato(a) a Alcalde',
    regidor: 'Candidato(a) a Regidor',
    coordinador: 'Coordinador de Zona',
    dirigente: 'Dirigente / Multiplicador',
    call_center: 'Operador Call Center',
    chofer: 'Chofer Día D',
    delegado: 'Delegado de Mesa',
  };
  return labels[role];
}
