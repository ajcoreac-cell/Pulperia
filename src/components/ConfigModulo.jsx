import React, { useState, useEffect } from 'react';
import { Save, CheckCircle2 } from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function ConfigModulo({ config, onRefresh }) {
  const [form, setForm] = useState({
    nombre_negocio: config.nombre_negocio || '',
    telefono: config.telefono || '',
    direccion: config.direccion || '',
    moneda: config.moneda || 'C$',
    mensaje_ticket: config.mensaje_ticket || '',
  });
  const [guardando, setGuardando] = useState(false);
  const [guardadoOk, setGuardadoOk] = useState(false);

  useEffect(() => {
    setForm({
      nombre_negocio: config.nombre_negocio || '',
      telefono: config.telefono || '',
      direccion: config.direccion || '',
      moneda: config.moneda || 'C$',
      mensaje_ticket: config.mensaje_ticket || '',
    });
  }, [config]);

  async function guardarConfig(e) {
    e.preventDefault();
    if (!supabase) return;
    setGuardando(true);

    const payload = {
      nombre_negocio: form.nombre_negocio.trim() || 'Mi Pulpería',
      telefono: form.telefono.trim() || null,
      direccion: form.direccion.trim() || null,
      moneda: form.moneda.trim() || 'C$',
      mensaje_ticket: form.mensaje_ticket.trim() || '¡Gracias por su compra!',
      updated_at: new Date().toISOString(),
    };

    const { error } = config.id
      ? await supabase.from('configuracion').update(payload).eq('id', config.id)
      : await supabase.from('configuracion').insert([payload]);

    setGuardando(false);
    if (error) {
      alert('Error al guardar configuración: ' + error.message);
      return;
    }

    setGuardadoOk(true);
    setTimeout(() => setGuardadoOk(false), 3000);
    onRefresh();
  }

  return (
    <form
      onSubmit={guardarConfig}
      className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3"
    >
      <h2 className="font-bold text-base">Configuración de la Pulpería</h2>

      {guardadoOk && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5">
          <CheckCircle2 size={15} />
          Configuración actualizada correctamente.
        </div>
      )}

      <div>
        <label className="text-xs font-semibold text-slate-600">
          Nombre del negocio *
        </label>
        <input
          required
          value={form.nombre_negocio}
          onChange={(e) => setForm({ ...form, nombre_negocio: e.target.value })}
          className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="text-xs font-semibold text-slate-600">Teléfono</label>
          <input
            value={form.telefono}
            onChange={(e) => setForm({ ...form, telefono: e.target.value })}
            placeholder="50588888888"
            className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600">Moneda</label>
          <input
            value={form.moneda}
            onChange={(e) => setForm({ ...form, moneda: e.target.value })}
            placeholder="C$"
            className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="text-xs font-semibold text-slate-600">Dirección</label>
        <input
          value={form.direccion}
          onChange={(e) => setForm({ ...form, direccion: e.target.value })}
          className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="text-xs font-semibold text-slate-600">
          Mensaje para comprobantes
        </label>
        <input
          value={form.mensaje_ticket}
          onChange={(e) => setForm({ ...form, mensaje_ticket: e.target.value })}
          className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
        />
      </div>

      <button
        type="submit"
        disabled={guardando}
        className="w-full bg-emerald-600 text-white py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 active:bg-emerald-700 disabled:opacity-50"
      >
        <Save size={16} />
        {guardando ? 'Guardando...' : 'Guardar Cambios'}
      </button>

      <p className="text-[11px] text-slate-400 pt-1">
        Cada pulpería conectada a su propio proyecto de Supabase mantiene estos datos 100% independientes.
      </p>
    </form>
  );
}
