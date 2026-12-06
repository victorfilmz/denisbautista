export type UserRole =
  | 'superadmin'
  | 'alcaldesa'
  | 'regidor'
  | 'coordinador'
  | 'dirigente'
  | 'call_center'
  | 'chofer'
  | 'delegado';

export type VerificacionEstado = 'pendiente' | 'verificado' | 'dudoso';
export type TransporteEstado = 'no_aplica' | 'pendiente' | 'recogido' | 'en_recinto';
export type MensajeEstado = 'pendiente' | 'enviado' | 'fallido';

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  cedula: string | null;
  phone: string | null;
  email: string | null;
  parent_id: string | null;
  regidor_id: string | null;
  zona_id: string | null;
  meta_votantes: number;
  is_active: boolean;
  active_session_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Votante {
  id: string;
  cedula: string;
  nombre_completo: string;
  whatsapp: string | null;
  colegio_id: string | null;
  recinto_id: string | null;
  codigo_colegio_raw: string | null;
  nombre_recinto_raw: string | null;
  necesita_transporte: boolean;
  direccion_recogida: string | null;
  estado_verificacion: VerificacionEstado;
  ya_voto: boolean;
  hora_voto: string | null;
  estado_transporte: TransporteEstado;
  chofer_asignado_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface RegistroDirigente {
  id: string;
  votante_id: string;
  dirigente_id: string;
  coordinador_id: string | null;
  regidor_id: string | null;
  es_duplicado: boolean;
  created_at: string;
  votante?: Votante;
}

export interface ActaEscrutinio {
  id: string;
  colegio_id: string | null;
  codigo_colegio_raw: string;
  delegado_id: string;
  imagen_path: string;
  votos_propios: number;
  votos_otros: Record<string, number>;
  total_votos: number;
  extraido_por_ia: boolean;
  verificado_por_admin: boolean;
  notas: string | null;
  created_at: string;
}

export interface CedulaScanResult {
  nombre_completo: string;
  cedula: string;
  codigo_colegio: string;
  nombre_recinto: string;
  confianza?: 'alta' | 'media' | 'baja';
}

export interface ActaScanResult {
  codigo_colegio: string;
  votos_propios: number;
  votos_otros: Record<string, number>;
  total_votos: number;
  observaciones?: string;
}

export interface CandidatoPublico {
  id: string;
  profile_id: string | null;
  cargo: 'alcaldesa' | 'regidor';
  nombre_completo: string;
  eslogan: string | null;
  telefono: string | null;
  whatsapp: string | null;
  zona: string | null;
  foto_url: string | null;
  biografia: string | null;
  propuestas: string[];
  orden: number;
  activo: boolean;
}
