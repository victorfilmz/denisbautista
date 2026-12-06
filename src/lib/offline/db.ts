import Dexie, { type Table } from 'dexie';

export interface OfflineVotante {
  id?: number;
  cedula: string;
  nombre_completo: string;
  whatsapp: string;
  codigo_colegio: string;
  nombre_recinto: string;
  necesita_transporte: boolean;
  direccion_recogida: string;
  lat: number;
  lng: number;
  createdAt: string;
  synced: number; // 0 = pendiente, 1 = sincronizado
  lastError?: string;
}

class ElectoralOfflineDB extends Dexie {
  offlineVotantes!: Table<OfflineVotante, number>;

  constructor() {
    super('ElectoralOfflineDB');
    this.version(1).stores({
      offlineVotantes: '++id, cedula, synced, createdAt',
    });
  }
}

export const offlineDb = new ElectoralOfflineDB();

export async function enqueueOfflineVotante(
  payload: Omit<OfflineVotante, 'id' | 'createdAt' | 'synced'>
) {
  return offlineDb.offlineVotantes.add({
    ...payload,
    createdAt: new Date().toISOString(),
    synced: 0,
  });
}

export async function syncPendingVotantes(): Promise<{ synced: number; failed: number }> {
  const pending = await offlineDb.offlineVotantes.where('synced').equals(0).toArray();
  let synced = 0;
  let failed = 0;

  for (const item of pending) {
    try {
      const res = await fetch('/api/votantes/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cedula: item.cedula,
          nombre_completo: item.nombre_completo,
          whatsapp: item.whatsapp,
          codigo_colegio: item.codigo_colegio,
          nombre_recinto: item.nombre_recinto,
          necesita_transporte: item.necesita_transporte,
          direccion_recogida: item.direccion_recogida,
          lat: item.lat,
          lng: item.lng,
        }),
      });

      if (res.ok && item.id !== undefined) {
        await offlineDb.offlineVotantes.update(item.id, { synced: 1, lastError: undefined });
        synced++;
      } else if (item.id !== undefined) {
        const err = await res.json().catch(() => ({}));
        await offlineDb.offlineVotantes.update(item.id, {
          lastError: err.error ?? 'Error al sincronizar',
        });
        failed++;
      }
    } catch {
      failed++;
    }
  }

  return { synced, failed };
}
