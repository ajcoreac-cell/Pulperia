import React, { useState } from 'react';
import {
  Plus, Edit3, X, Truck, Calendar, Clock, MessageCircle
} from 'lucide-react';
import { supabase } from '../lib/supabase';

const DIAS_SEMANA = [
  'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'
];

const INITIAL_FORM = {
  id: null,
  nombre: '',
  contacto: '',
  telefono: '',
  horario: '',
  dias_pedido: [],
  dias_entrega: [],
  notas: '',
};

export default function ProveedoresModulo({ proveedores, onRefresh }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [guardando, setGuardando] = useState(false);

  const hoyRaw = new Date().toLocaleDateString('es-NI', { weekday: 'long' });
  const hoyCap = hoyRaw.charAt(0).toUpperCase() + hoyRaw.slice(1);

  const pasanHoyPedido = proveedores.filter((p) =>
    (p.dias_pedido || []).includes(hoyCap)
  );
  const pasanHoyEntrega = proveedores.filter((p) =>
    (p.dias_entrega || []).includes(hoyCap)
  );

  function abrirNuevo() {
    setForm(INITIAL_FORM);
    setModalOpen(true);
  }

  function abrirEditar(prov) {
    setForm({
      id: prov.id,
      nombre: prov.nombre || '',
      contacto: prov.contacto || '',
      telefono: prov.telefono || '',
      horario: prov.horario || '',
      dias_pedido: prov.dias_pedido || [],
      dias_entrega: prov.dias_entrega || [],
      notas: prov.notas || '',
    });
    setModalOpen(true);
  }

  function toggleDia(campo, dia) {
    setForm((prev) => {
      const lista = prev[campo];
      const nueva = lista.includes(dia)
        ? lista.filter((d) => d !== dia)
        : [...lista, dia];
      return { ...prev, [campo]: nueva };
    });
  }

  async function guardarProveedor(e) {
    e.preventDefault();
    if (!supabase || !form.nombre.trim()) return;
    setGuardando(true);

    const payload = {
      nombre: form.nombre.trim(),
      contacto: form.contacto.trim() || null,
      telefono: form.telefono.trim() || null,
      horario: form.horario.trim() || null,
      dias_pedido: form.dias_pedido,
      dias_entrega: form.dias_entrega,
      notas: form.notas.trim() || null,
    };

    const { error } = form.id
      ? await supabase.from('proveedores').update(payload).eq('id', form.id)
      : await supabase.from('proveedores').insert([payload]);

    setGuardando(false);
    if (error) {
      alert('Error al guardar proveedor: ' + error.message);
      return;
    }
    setModalOpen(false);
    onRefresh();
  }

  function contactarWhatsApp(prov) {
    const tel = (prov.telefono || '').replace(/\D/g, '');
    if (!tel) return;
    const msg = `Hola ${prov.contacto || prov.nombre}, le escribo para coordinar el pedido de la pulpería.`;
    window.open(`https://wa.me/${tel}?text=${encodeURIComponent(msg)}`, '_blank');
  }

  return (
    <div className="space-y-3">
      <button
        onClick={abrirNuevo}
        className="w-full bg-emerald-600 text-white py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-1.5 shadow-sm active:bg-emerald-700"
      >
        <Plus size={18} />
        Nuevo Proveedor
      </button>

      {/* Resumen de hoy */}
      <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl space-y-1.5 text-xs text-emerald-900">
        <p className="font-bold flex items-center gap-1.5">
          <Calendar size={15} />
          Agenda de hoy ({hoyCap})
        </p>
        <p>
          <b>Levantan pedido:</b>{' '}
          {pasanHoyPedido.length > 0
            ? pasanHoyPedido.map((p) => p.nombre).join(', ')
            : 'Ninguno'}
        </p>
        <p>
          <b>Entregan pedido:</b>{' '}
          {pasanHoyEntrega.length > 0
            ? pasanHoyEntrega.map((p) => p.nombre).join(', ')
            : 'Ninguno'}
        </p>
      </div>

      {/* Lista de proveedores */}
      <div className="space-y-2">
        {proveedores.map((prov) => (
          <div
            key={prov.id}
            className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-bold text-sm flex items-center gap-1.5">
                  <Truck size={15} className="text-emerald-700" />
                  {prov.nombre}
                </p>
                {prov.contacto && (
                  <p className="text-xs text-slate-500">Contacto: {prov.contacto}</p>
                )}
              </div>
              <div className="flex gap-1.5">
                {prov.telefono && (
                  <button
                    onClick={() => contactarWhatsApp(prov)}
                    className="p-1.5 bg-green-50 text-green-700 rounded-lg"
                    title="WhatsApp"
                  >
                    <MessageCircle size={16} />
                  </button>
                )}
                <button
                  onClick={() => abrirEditar(prov)}
                  className="p-1.5 bg-slate-100 text-slate-600 rounded-lg"
                  title="Editar"
                >
                  <Edit3 size={16} />
                </button>
              </div>
            </div>

            <div className="text-xs text-slate-600 space-y-0.5">
              <p>
                <b>Pedido:</b> {(prov.dias_pedido || []).join(', ') || 'Sin definir'}
              </p>
              <p>
                <b>Entrega:</b> {(prov.dias_entrega || []).join(', ') || 'Sin definir'}
              </p>
              {prov.horario && (
                <p className="flex items-center gap-1 text-slate-500">
                  <Clock size={12} /> {prov.horario}
                </p>
              )}
              {prov.notas && <p className="text-slate-400 italic">{prov.notas}</p>}
            </div>
          </div>
        ))}

        {proveedores.length === 0 && (
          <div className="text-center py-8 text-slate-400 text-sm">
            No tienes proveedores registrados aún.
          </div>
        )}
      </div>

      {/* Modal: Crear / Editar Proveedor */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={guardarProveedor}
            className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl max-h-[90vh] overflow-y-auto p-4 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b">
              <h2 className="font-bold text-base">
                {form.id ? 'Editar Proveedor' : 'Nuevo Proveedor'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Empresa / Nombre *</label>
              <input
                required
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                placeholder="Ej. Coca-Cola, Panadería San José"
                className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-semibold text-slate-600">Contacto / Vendedor</label>
                <input
                  value={form.contacto}
                  onChange={(e) => setForm({ ...form, contacto: e.target.value })}
                  className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Teléfono / WhatsApp</label>
                <input
                  value={form.telefono}
                  onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                  placeholder="50588888888"
                  className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Horario habitual</label>
              <input
                value={form.horario}
                onChange={(e) => setForm({ ...form, horario: e.target.value })}
                placeholder="Ej. 8:00 AM - 11:00 AM"
                className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">
                Días que levanta pedido
              </label>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {DIAS_SEMANA.map((dia) => {
                  const activo = form.dias_pedido.includes(dia);
                  return (
                    <button
                      key={dia}
                      type="button"
                      onClick={() => toggleDia('dias_pedido', dia)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
                        activo
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {dia.slice(0, 3)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">
                Días que entrega el pedido
              </label>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {DIAS_SEMANA.map((dia) => {
                  const activo = form.dias_entrega.includes(dia);
                  return (
                    <button
                      key={dia}
                      type="button"
                      onClick={() => toggleDia('dias_entrega', dia)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${
                        activo
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {dia.slice(0, 3)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Notas</label>
              <input
                value={form.notas}
                onChange={(e) => setForm({ ...form, notas: e.target.value })}
                placeholder="Ej. Paga de contado / pide mínimo 3 cajas"
                className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={guardando}
              className="w-full bg-emerald-600 text-white py-3 rounded-xl font-bold text-sm"
            >
              {guardando ? 'Guardando...' : 'Guardar Proveedor'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
