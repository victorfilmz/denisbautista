export interface DemoVotante {
  id: string;
  cedula: string;
  nombre_completo: string;
  whatsapp: string;
  colegio: string;
  recinto: string;
  dirigente: string;
  regidor: string;
  necesita_transporte: boolean;
  direccion_recogida: string;
  estado_verificacion: 'pendiente' | 'verificado' | 'dudoso';
  ya_voto: boolean;
  estado_transporte: 'no_aplica' | 'pendiente' | 'recogido' | 'en_recinto';
}

export interface DemoDataset {
  fuerzaReal: number;
  duplicadosFiltrados: number;
  yaVotaron: number;
  verificados: number;
  dudosos: number;
  votantes: DemoVotante[];
  colegios: Array<{ colegio: string; recinto: string; total: number; yaVotaron: number }>;
  ranking: Array<{
    id: string;
    full_name: string;
    role: string;
    meta: number;
    registrados: number;
    confiabilidad: number;
    is_active: boolean;
  }>;
  actas: { totalActas: number; votosPropios: number; totalVotos: number };
  candidatos: Array<{
    cargo: 'alcaldesa' | 'regidor';
    nombre: string;
    zona: string;
    telefono: string;
    eslogan: string;
    propuestas: string[];
  }>;
}

const NOMBRES = [
  'María', 'José', 'Ana', 'Carlos', 'Rosa', 'Luis', 'Carmen', 'Juan', 'Yudelka', 'Miguel',
  'Ramón', 'Lucía', 'Pedro', 'Altagracia', 'Rafael', 'Kenia', 'Francisco', 'Marisol', 'Julio', 'Nelly',
];
const APELLIDOS = [
  'Rodríguez', 'Pérez', 'Martínez', 'García', 'Hernández', 'López', 'Gómez', 'Díaz', 'Sánchez', 'Ramírez',
  'Cruz', 'Castillo', 'Vargas', 'Reyes', 'Morales', 'Jiménez', 'Mendoza', 'Peña', 'Santos', 'Mejía',
];
const RECINTOS = [
  { nombre: 'Escuela Primaria Juan Pablo Duarte', colegios: ['0142', '0143', '0144', '0145'] },
  { nombre: 'Liceo Secundario Salomé Ureña', colegios: ['0201', '0202', '0203'] },
  { nombre: 'Politécnico San Vicente de Paúl', colegios: ['0310', '0311', '0312'] },
  { nombre: 'Escuela Básica República de Colombia', colegios: ['0405', '0406', '0407'] },
  { nombre: 'Centro Educativo Eugenio María de Hostos', colegios: ['0512', '0513', '0514'] },
  { nombre: 'Club Deportivo y Cultural Los Mina', colegios: ['0601', '0602'] },
];
const REGIDORES = [
  'Lic. Roberto Santana',
  'Dra. Johanna Méndez',
  'Ing. Kelvin Rosario',
  'Lic. Paola Núñez',
  'Prof. Héctor Valdez',
  'Lic. Evelyn Cabrera',
];

export function generateDemo1500(): DemoDataset {
  const votantes: DemoVotante[] = [];
  const colegiosMap = new Map<string, { colegio: string; recinto: string; total: number; yaVotaron: number }>();

  for (let i = 0; i < 1500; i++) {
    const n1 = NOMBRES[i % NOMBRES.length];
    const a1 = APELLIDOS[(i * 3) % APELLIDOS.length];
    const a2 = APELLIDOS[(i * 7 + 5) % APELLIDOS.length];
    const rec = RECINTOS[i % RECINTOS.length];
    // Hacer que el colegio 0145 sea intencionalmente débil (<20) para mostrar la alerta
    let col = rec.colegios[i % rec.colegios.length];
    if (col === '0145' && i > 200) col = '0142';

    const regidor = REGIDORES[i % REGIDORES.length];
    const dirigente = `Dirigente ${(i % 30) + 1}`;
    const cedNum = String(1000000 + i * 37).padStart(7, '0');
    const cedula = `001-${cedNum}-${i % 10}`;
    const whatsapp = `809-${String(200 + (i % 700))}-${String(1000 + ((i * 13) % 8999))}`;
    const necesita_transporte = i % 14 === 0;
    const ya_voto = i % 3 !== 0; // ~66% ya votó en simulación de tarde
    const estado_verificacion: DemoVotante['estado_verificacion'] =
      i % 10 === 0 ? (i % 50 === 0 ? 'dudoso' : 'verificado') : 'pendiente';

    const v: DemoVotante = {
      id: `v-${i + 1}`,
      cedula,
      nombre_completo: `${n1} ${a1} ${a2}`,
      whatsapp,
      colegio: col,
      recinto: rec.nombre,
      dirigente,
      regidor,
      necesita_transporte,
      direccion_recogida: necesita_transporte ? `Calle Principal #${(i % 90) + 10}, Sector Norte` : '',
      estado_verificacion,
      ya_voto,
      estado_transporte: necesita_transporte
        ? i % 28 === 0
          ? 'en_recinto'
          : i % 42 === 0
            ? 'recogido'
            : 'pendiente'
        : 'no_aplica',
    };
    votantes.push(v);

    const key = `${col}__${rec.nombre}`;
    const cur = colegiosMap.get(key) ?? { colegio: col, recinto: rec.nombre, total: 0, yaVotaron: 0 };
    cur.total += 1;
    if (ya_voto) cur.yaVotaron += 1;
    colegiosMap.set(key, cur);
  }

  const ranking = REGIDORES.map((name, idx) => ({
    id: `reg-${idx + 1}`,
    full_name: name,
    role: 'regidor',
    meta: 280,
    registrados: 270 - idx * 14,
    confiabilidad: idx === 4 ? 62 : 94 - idx * 3,
    is_active: true,
  }));

  return {
    fuerzaReal: 1500,
    duplicadosFiltrados: 142,
    yaVotaron: votantes.filter((v) => v.ya_voto).length,
    verificados: votantes.filter((v) => v.estado_verificacion === 'verificado').length,
    dudosos: votantes.filter((v) => v.estado_verificacion === 'dudoso').length,
    votantes,
    colegios: Array.from(colegiosMap.values()).sort((a, b) => a.total - b.total),
    ranking,
    actas: { totalActas: 18, votosPropios: 1184, totalVotos: 1920 },
    candidatos: [
      {
        cargo: 'alcaldesa',
        nombre: 'Denis Bautista (Alcaldesa PRM)',
        zona: 'Municipio Completo',
        telefono: '',
        eslogan: 'Más obras, más orden y tecnología al servicio de la gente',
        propuestas: [
          'Iluminación LED 100% y cámaras de seguridad en todos los sectores.',
          'Programa de bacheo permanente y drenaje pluvial en zonas vulnerables.',
          'Centros tecnológicos gratuitos y primer empleo para la juventud.',
          'Recogida de basura con rutas GPS en tiempo real.',
        ],
      },
      {
        cargo: 'regidor',
        nombre: 'Lic. Roberto Santana',
        zona: 'Circunscripción 1',
        telefono: '809-555-3101',
        eslogan: 'Tu voz firme en el Concejo de Regidores',
        propuestas: [
          'Presupuesto participativo transparente para juntas de vecinos.',
          'Remodelación de canchas deportivas y parques barriales.',
        ],
      },
      {
        cargo: 'regidor',
        nombre: 'Dra. Johanna Méndez',
        zona: 'Circunscripción 2',
        telefono: '809-555-3102',
        eslogan: 'Salud preventiva y apoyo real a la mujer emprendedora',
        propuestas: [
          'Operativos médicos municipales mensuales en cada sector.',
          'Microcréditos y ferias municipales para madres emprendedoras.',
        ],
      },
    ],
  };
}
