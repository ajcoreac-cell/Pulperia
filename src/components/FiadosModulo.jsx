import React, { useState } from 'react';
import {
  Plus, Edit3, X, MessageCircle, DollarSign
} from 'lucide-react';
import { supabase } from '../lib/supabase';

const INITIAL_FORM = {
  id: null,
  nombre: '',
  telefono: '',
  limite_credito: 0,
  saldo_pendiente: 0,
  fecha_pago_sugerida: '',
  notas: '',
};

export default function FiadosModulo({ clientes, config, onRefresh }) {
  const moneda = config.moneda || 'C$';
  const [soloConSaldo, setSoloConSaldo] = useState(false);

  const [modalCliente, setModalCliente] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);

  const [modalAbono, setModalAbono] = useState(false);
  const [clienteAbono, setClienteAbono] = useState(null);
  const [montoAbono, setMontoAbono] = useState('');
  const [notaAbono, setNotaAbono] = useState('');

  const [guardando, setGuardando] = useState(false);

  const totalPorCobrar = clientes.reduce(
    (acc, c) => acc + Number(c.saldo_pendiente || 0),
    0
  );

  const listaFiltrada = soloConSaldo
    ? clientes.filter((c) => Number(c.saldo_pendiente) > 0)
    : clientes;

  function abrirNuevo() {
    setForm(INITIAL_FORM);
    setModalCliente(true);
  }

  function abrirEditar(cli) {
    setForm({
      id: cli.id,
      nombre: cli.nombre || '',
      telefono: cli.telefono || '',
      limite_credito: cli.limite_credito || 0,
      saldo_pendiente: cli.saldo_pendiente || 0,
      fecha_pago_sugerida: cli.fecha_pago_sugerida || '',
      notas: cli.notas || '',
    });
    setModalCliente(true);
  }

  async function guardarCliente(e) {
    e.preventDefault();
    if (!supabase || !form.nombre.trim()) return;
    setGuardando(true);

    const payload = {
      nombre: form.nombre.trim(),
      telefono: form.telefono.trim() || null,
      limite_credito: Number(form.limite_credito) || 0,
      saldo_pendiente: Number(form.saldo_pendiente) || 0,
      fecha_pago_sugerida: form.fecha_pago_sugerida || null,
      notas: form.notas.trim() || null,
    };

    const { error } = form.id
      ? await supabase.from('clientes').update(payload).eq('id', form.id)
      : await supabase.from('clientes').insert([payload]);

    setGuardando(false);
    if (error) {
      alert('Error al guardar cliente: ' + error.message);
      return;
    }
    setModalCliente(false);
    onRefresh();
  }

  function abrirAbono(cli) {
    setClienteAbono(cli);
    setMontoAbono('');
    setNotaAbono('');
    setModalAbono(true);
  }

  async function registrarAbono(e) {
    e.preventDefault();
    if (!supabase || !clienteAbono) return;
    const monto = Number(montoAbono);
    if (!monto || monto <= 0) return;

    setGuardando(true);

    await supabase.from('abonos_clientes').insert([
      {
        cliente_id: clienteAbono.id,
        monto,
        notas: notaAbono.trim() || null,
      },
    ]);

    const nuevoSaldo = Math.max(
      0,
      +(Number(clienteAbono.saldo_pendiente) - monto).toFixed(2)
    );

    await supabase
      .from('clientes')
      .update({ saldo_pendiente: nuevoSaldo })
      .eq('id', clienteAbono.id);

    setGuardando(false);
    setModalAbono(false);
    onRefresh();
  }

  function enviarWhatsApp(cli) {
    const tel = (cli.telefono || '').replace(/\D/g, '');
    if (!tel) return;
    const fechaTxt = cli.fecha_pago_sugerida
      ? ` con fecha de pago ${cli.fecha_pago_sugerida}`
      : '';
    const msg = `Hola ${cli.nombre}, le saluda ${config.nombre_negocio}. Le recordamos su saldo pendiente de ${moneda}${Number(cli.saldo_pendiente).toFixed(2)}${fechaTxt}. ¡Gracias por su preferencia!`;
    window.open(`https://wa.me/${tel}?text=${encodeURIComponent(msg)}`, '_blank');
  }

  return (
    <div className="space-y-3">
      {/* Resumen de cartera */}
      <div className="bg-amber-50 border border-amber-200 p-3 rounded-xl flex items-center justify-between">
        <div>
          <p className="text-xs text-amber-800 font-medium">Total por cobrar</p>
          <p className="text-xl font-bold text-amber-900">
            {moneda}{totalPorCobrar.toFixed(2)}
          </p>
        </div>
        <button
          onClick={abrirNuevo}
          className="bg-emerald-600 text-white px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1"
        >
          <Plus size={15} />
          Cliente
        </button>
      </div>

      {/* Filtro */}
      <div className="flex gap-2">
        <button
          onClick={() => setSoloConSaldo(false)}
          className={`flex-1 py-1.5 rounded-xl text-xs font-semibold border ${
            !soloConSaldo
              ? 'bg-emerald-600 text-white border-emerald-600'
              : 'bg-white text-slate-600 border-slate-200'
          }`}
        >
          Todos ({clientes.length})
        </button>
        <button
          onClick={() => setSoloConSaldo(true)}
          className={`flex-1 py-1.5 rounded-xl text-xs font-semibold border ${
            soloConSaldo
              ? 'bg-amber-500 text-white border-amber-500'
              : 'bg-white text-slate-600 border-slate-200'
          }`}
        >
          Con saldo ({clientes.filter((c) => Number(c.saldo_pendiente) > 0).length})
        </button>
      </div>

      {/* Lista de clientes */}
      <div className="space-y-2">
        {listaFiltrada.map((cli) => {
          const debe = Number(cli.saldo_pendiente) > 0;
          return (
            <div
              key={cli.id}
              className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm space-y-2"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-bold text-sm">{cli.nombre}</p>
                  <p
                    className={`text-xs font-bold ${
                      debe ? 'text-red-600' : 'text-emerald-700'
                    }`}
                  >
                    Saldo: {moneda}{Number(cli.saldo_pendiente).toFixed(2)}
                  </p>
                  {cli.fecha_pago_sugerida && debe && (
                    <p className="text-[11px] text-slate-500">
                      Fecha pago: {cli.fecha_pago_sugerida}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => abrirEditar(cli)}
                  className="p-1.5 bg-slate-100 text-slate-600 rounded-lg"
                >
                  <Edit3 size={15} />
                </button>
              </div>

              {debe && (
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => abrirAbono(cli)}
                    className="flex-1 bg-slate-800 text-white py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1"
                  >
                    <DollarSign size={14} />
                    Registrar Abono
                  </button>
                  {cli.telefono && (
                    <button
                      onClick={() => enviarWhatsApp(cli)}
                      className="flex-1 bg-green-600 text-white py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <MessageCircle size={14} />
                      Recordar
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {listaFiltrada.length === 0 && (
          <div className="text-center py-8 text-slate-400 text-sm">
            No hay clientes en esta vista.
          </div>
        )}
      </div>

      {/* Modal: Crear / Editar Cliente */}
      {modalCliente && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={guardarCliente}
            className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b">
              <h2 className="font-bold text-base">
                {form.id ? 'Editar Cliente' : 'Nuevo Cliente'}
              </h2>
              <button type="button" onClick={() => setModalCliente(false)}>
                <X size={20} />
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Nombre *</label>
              <input
                required
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">
                WhatsApp (con 505)
              </label>
              <input
                value={form.telefono}
                onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                placeholder="50588888888"
                className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Límite crédito ({moneda})
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={form.limite_credito}
                  onChange={(e) => setForm({ ...form, limite_credito: e.target.value })}
                  className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Saldo actual ({moneda})
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={form.saldo_pendiente}
                  onChange={(e) => setForm({ ...form, saldo_pendiente: e.target.value })}
                  className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">
                Fecha próxima de pago
              </label>
              <input
                type="date"
                value={form.fecha_pago_sugerida}
                onChange={(e) =>
                  setForm({ ...form, fecha_pago_sugerida: e.target.value })
                }
                className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={guardando}
              className="w-full bg-emerald-600 text-white py-3 rounded-xl font-bold text-sm"
            >
              {guardando ? 'Guardando...' : 'Guardar Cliente'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Registrar Abono */}
      {modalAbono && clienteAbono && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={registrarAbono}
            className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b">
              <h2 className="font-bold text-base">Abono de {clienteAbono.nombre}</h2>
              <button type="button" onClick={() => setModalAbono(false)}>
                <X size={20} />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Saldo pendiente actual:{' '}
              <b className="text-red-600">
                {moneda}{Number(clienteAbono.saldo_pendiente).toFixed(2)}
              </b>
            </p>

            <div>
              <label className="text-xs font-semibold text-slate-600">
                Monto del abono ({moneda}) *
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={montoAbono}
                onChange={(e) => setMontoAbono(e.target.value)}
                placeholder={String(clienteAbono.saldo_pendiente)}
                className="w-full mt-1 border rounded-xl px-3 py-2 text-base font-bold"
                autoFocus
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Nota (opcional)</label>
              <input
                value={notaAbono}
                onChange={(e) => setNotaAbono(e.target.value)}
                placeholder="Ej. Pagó en efectivo"
                className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={guardando}
              className="w-full bg-slate-800 text-white py-3 rounded-xl font-bold text-sm"
            >
              {guardando ? 'Registrando...' : 'Confirmar Abono'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
