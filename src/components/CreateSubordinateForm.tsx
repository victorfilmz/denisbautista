'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserPlus, Loader2, CheckCircle2 } from 'lucide-react';

interface Props {
  allowedRoles: Array<{ value: 'coordinador' | 'dirigente'; label: string }>;
}

export function CreateSubordinateForm({ allowedRoles }: Props) {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [cedula, setCedula] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [role, setRole] = useState(allowedRoles[0].value);
  const [meta, setMeta] = useState(25);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          cedula,
          phone,
          pin,
          role,
          meta_votantes: Number(meta),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Error al crear usuario');
      setMsg(`Creado: ${fullName} (${role}) con acceso por Cédula + PIN.`);
      setFullName('');
      setCedula('');
      setPhone('');
      setPin('');
      router.refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
      <h2 className="text-base font-bold flex items-center gap-2">
        <UserPlus className="h-4 w-4 text-sky-400" /> Agregar Miembro a tu Equipo
      </h2>
      {msg && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 text-xs text-emerald-200 flex items-center gap-1.5">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {msg}
        </div>
      )}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input
          required
          placeholder="Nombre completo"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
        />
        <input
          required
          placeholder="Cédula (001-1234567-8)"
          value={cedula}
          onChange={(e) => setCedula(e.target.value)}
          className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm font-mono"
        />
        {allowedRoles.length > 1 && (
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as 'coordinador' | 'dirigente')}
            className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
          >
            {allowedRoles.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        )}
        <input
          placeholder="Teléfono (opcional)"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
        />
        <input
          required
          maxLength={6}
          placeholder="PIN de 6 dígitos"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm font-mono"
        />
        <input
          type="number"
          min={1}
          placeholder="Meta de votantes"
          value={meta}
          onChange={(e) => setMeta(Number(e.target.value))}
          className="rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={loading}
          className="sm:col-span-2 rounded-xl bg-[#0052A5] hover:bg-[#0066CC] py-2.5 text-sm font-bold flex items-center justify-center gap-2"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />} Crear Acceso (Cédula + PIN)
        </button>
      </form>
    </div>
  );
}
