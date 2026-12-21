import React, { useState } from 'react';
import {
  Smartphone, PlusCircle, Edit3, X, CheckCircle2, Send
} from 'lucide-react';
import { supabase } from '../lib/supabase';

export default function RecargasModulo({
  operadoras,
  paquetes,
  moneda = 'C$',
  onRefresh,
}) {
  const [filtroOp, setFiltroOp] = useState('TODAS');
  const [procesando, setProcesando] = useState(false);

  // Modal cargar saldo
  const [modalCarga, setModalCarga] = useState(false);
  const [cargaForm, setCargaForm] = useState({
    operadora_id: '',
    monto_pagado: '',
    saldo_acreditado: '',
  });

  // Modal vender saldo libre
  const [modalLibre, setModalLibre] = useState(false);
  const [libreForm, setLibreForm] = useState({
    operadora_id: '',
    monto_saldo: '',
    precio_cobrado: '',
  });

  // Modal crear/editar paquete
  const [modalPaquete, setModalPaquete] = useState(false);
  const [paqForm, setPaqForm] = useState({
    id: null,
    operadora_id: '',
    nombre: '',
    costo_saldo: '',
    precio_venta: '',
  });

  const [mensajeOk, setMensajeOk] = useState('');

  const paquetesFiltrados =
    filtroOp === 'TODAS'
      ? paquetes
      : paquetes.filter((p) => p.recargas_operadoras?.nombre === filtroOp);

  // 1. Cargar saldo (compra a la operadora)
  function abrirCarga(op) {
    setCargaForm({
      operadora_id: op.id,
      monto_pagado: '',
      saldo_acreditado: '',
    });
    setModalCarga(true);
  }

  async function guardarCargaSaldo(e) {
    e.preventDefault();
    if (!supabase) return;
    const pagado = Number(cargaForm.monto_pagado);
    const acreditado = Number(cargaForm.saldo_acreditado);
    if (!pagado || !acreditado) return;

    setProcesando(true);
    const op = operadoras.find((o) => o.id === cargaForm.operadora_id);

    await supabase.from('recargas_compras').insert([
      {
        operadora_id: cargaForm.operadora_id,
        monto_pagado: pagado,
        saldo_acreditado: acreditado,
      },
    ]);

    const nuevoSaldo = +(Number(op.saldo_actual) + acreditado).toFixed(2);
    await supabase
      .from('recargas_operadoras')
      .update({ saldo_actual: nuevoSaldo, updated_at: new Date().toISOString() })
      .eq('id', op.id);

    setProcesando(false);
    setModalCarga(false);
    mostrarAviso(`Saldo cargado a ${op.nombre}: +${moneda}${acreditado.toFixed(2)}`);
    onRefresh();
  }

  // 2. Vender saldo libre
  function abrirVentaLibre(op) {
    setLibreForm({
      operadora_id: op.id,
      monto_saldo: '',
      precio_cobrado: '',
    });
    setModalLibre(true);
  }

  async function venderSaldoLibre(e) {
    e.preventDefault();
    if (!supabase) return;
    const saldo = Number(libreForm.monto_saldo);
    const cobro = Number(libreForm.precio_cobrado || libreForm.monto_saldo);
    const op = operadoras.find((o) => o.id === libreForm.operadora_id);
    if (!op || saldo <= 0) return;

    if (saldo > Number(op.saldo_actual)) {
      alert(`Saldo insuficiente en ${op.nombre}. Disponible: ${moneda}${Number(op.saldo_actual).toFixed(2)}`);
      return;
    }

    setProcesando(true);

    // Descontar saldo de la operadora
    const nuevoSaldo = +(Number(op.saldo_actual) - saldo).toFixed(2);
    await supabase
      .from('recargas_operadoras')
      .update({ saldo_actual: nuevoSaldo, updated_at: new Date().toISOString() })
      .eq('id', op.id);

    // Registrar en ventas
    const { data: venta } = await supabase
      .from('ventas')
      .insert([{ tipo_pago: 'CONTADO', total: cobro, estado: 'PAGADA' }])
      .select()
      .single();

    if (venta) {
      await supabase.from('ventas_detalle').insert([
        {
          venta_id: venta.id,
          descripcion: `Recarga libre ${op.nombre} (${moneda}${saldo})`,
          cantidad: 1,
          precio_unitario: cobro,
          subtotal: cobro,
        },
      ]);
    }

    setProcesando(false);
    setModalLibre(false);
    mostrarAviso(`Recarga ${op.nombre} vendida: ${moneda}${cobro.toFixed(2)}`);
    onRefresh();
  }

  // 3. Vender paquete
  async function venderPaquete(pq) {
    if (!supabase) return;
    const op = operadoras.find((o) => o.id === pq.operadora_id);
    if (!op) return;

    const costo = Number(pq.costo_saldo);
    const ventaPrecio = Number(pq.precio_venta);

    if (costo > Number(op.saldo_actual)) {
      alert(`Saldo insuficiente en ${op.nombre}. Disponible: ${moneda}${Number(op.saldo_actual).toFixed(2)}`);
      return;
    }

    if (!window.confirm(`¿Vender "${pq.nombre}" en ${moneda}${ventaPrecio.toFixed(2)}?`)) {
      return;
    }

    setProcesando(true);

    const nuevoSaldo = +(Number(op.saldo_actual) - costo).toFixed(2);
    await supabase
      .from('recargas_operadoras')
      .update({ saldo_actual: nuevoSaldo, updated_at: new Date().toISOString() })
      .eq('id', op.id);

    const { data: venta } = await supabase
      .from('ventas')
      .insert([{ tipo_pago: 'CONTADO', total: ventaPrecio, estado: 'PAGADA' }])
      .select()
      .single();

    if (venta) {
      await supabase.from('ventas_detalle').insert([
        {
          venta_id: venta.id,
          paquete_recarga_id: pq.id,
          descripcion: `${op.nombre} - ${pq.nombre}`,
          cantidad: 1,
          precio_unitario: ventaPrecio,
          subtotal: ventaPrecio,
        },
      ]);
    }

    setProcesando(false);
    mostrarAviso(`Paquete vendido: ${pq.nombre}`);
    onRefresh();
  }

  // 4. Crear o editar paquete
  function abrirEditarPaquete(pq = null) {
    if (pq) {
      setPaqForm({
        id: pq.id,
        operadora_id: pq.operadora_id,
        nombre: pq.nombre,
        costo_saldo: pq.costo_saldo,
        precio_venta: pq.precio_venta,
      });
    } else {
      setPaqForm({
        id: null,
        operadora_id: operadoras[0]?.id || '',
        nombre: '',
        costo_saldo: '',
        precio_venta: '',
      });
    }
    setModalPaquete(true);
  }

  async function guardarPaquete(e) {
    e.preventDefault();
    if (!supabase || !paqForm.nombre.trim()) return;
    setProcesando(true);

    const payload = {
      operadora_id: paqForm.operadora_id,
      nombre: paqForm.nombre.trim(),
      costo_saldo: Number(paqForm.costo_saldo) || 0,
      precio_venta: Number(paqForm.precio_venta) || 0,
      activo: true,
    };

    const { error } = paqForm.id
      ? await supabase.from('recargas_paquetes').update(payload).eq('id', paqForm.id)
      : await supabase.from('recargas_paquetes').insert([payload]);

    setProcesando(false);
    if (error) {
      alert('Error al guardar paquete: ' + error.message);
      return;
    }
    setModalPaquete(false);
    onRefresh();
  }

  function mostrarAviso(txt) {
    setMensajeOk(txt);
    setTimeout(() => setMensajeOk(''), 3000);
  }

  return (
    <div className="space-y-3">
      {mensajeOk && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 size={16} />
          {mensajeOk}
        </div>
      )}

      {/* Tarjetas de saldo por operadora */}
      <div className="grid grid-cols-2 gap-2.5">
        {operadoras.map((op) => {
          const esClaro = op.nombre.toLowerCase().includes('claro');
          return (
            <div
              key={op.id}
              className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm space-y-2"
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-xs font-bold uppercase px-2 py-0.5 rounded-full ${
                    esClaro
                      ? 'bg-red-50 text-red-700'
                      : 'bg-blue-50 text-blue-700'
                  }`}
                >
                  {op.nombre}
                </span>
                <Smartphone size={15} className="text-slate-400" />
              </div>

              <p className="text-xl font-bold text-slate-800">
                {moneda}{Number(op.saldo_actual).toFixed(2)}
              </p>

              <div className="flex gap-1.5">
                <button
                  onClick={() => abrirCarga(op)}
                  className="flex-1 bg-slate-800 text-white py-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 active:bg-slate-900"
                >
                  <PlusCircle size={13} />
                  Cargar
                </button>
                <button
                  onClick={() => abrirVentaLibre(op)}
                  className="flex-1 bg-emerald-600 text-white py-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 active:bg-emerald-700"
                >
                  <Send size={12} />
                  Libre
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filtros y botón nuevo paquete */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <div className="flex gap-1.5">
          {['TODAS', 'Claro', 'Tigo'].map((op) => (
            <button
              key={op}
              onClick={() => setFiltroOp(op)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                filtroOp === op
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              {op === 'TODAS' ? 'Todas' : op}
            </button>
          ))}
        </div>
        <button
          onClick={() => abrirEditarPaquete(null)}
          className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200"
        >
          + Paquete
        </button>
      </div>

      {/* Lista de paquetes */}
      <div className="space-y-2">
        {paquetesFiltrados.map((pq) => {
          const opNombre = pq.recargas_operadoras?.nombre || '';
          const esClaro = opNombre.toLowerCase().includes('claro');
          return (
            <div
              key={pq.id}
              className="bg-white p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2 shadow-sm"
            >
              <div className="min-w-0 flex-1">
                <span
                  className={`text-[10px] font-bold uppercase ${
                    esClaro ? 'text-red-600' : 'text-blue-600'
                  }`}
                >
                  {opNombre}
                </span>
                <p className="text-sm font-semibold truncate">{pq.nombre}</p>
                <p className="text-xs text-slate-400">
                  Descuenta saldo: {moneda}{Number(pq.costo_saldo).toFixed(2)}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => abrirEditarPaquete(pq)}
                  className="p-2 bg-slate-100 text-slate-600 rounded-lg"
                  title="Editar precio"
                >
                  <Edit3 size={15} />
                </button>
                <button
                  disabled={procesando}
                  onClick={() => venderPaquete(pq)}
                  className="bg-emerald-600 text-white px-3 py-2 rounded-xl text-xs font-bold active:bg-emerald-700 disabled:opacity-50"
                >
                  {moneda}{Number(pq.precio_venta).toFixed(2)}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal: Cargar Saldo (Pagado vs Acreditado) */}
      {modalCarga && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={guardarCargaSaldo}
            className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b">
              <h2 className="font-bold text-base">Cargar Saldo</h2>
              <button type="button" onClick={() => setModalCarga(false)}>
                <X size={20} />
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">
                Monto pagado ({moneda})
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={cargaForm.monto_pagado}
                onChange={(e) =>
                  setCargaForm({ ...cargaForm, monto_pagado: e.target.value })
                }
                placeholder="Ej. 1000"
                className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">
                Saldo acreditado por operadora ({moneda})
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={cargaForm.saldo_acreditado}
                onChange={(e) =>
                  setCargaForm({ ...cargaForm, saldo_acreditado: e.target.value })
                }
                placeholder="Ej. 1060"
                className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
              />
            </div>

            {Number(cargaForm.saldo_acreditado) > Number(cargaForm.monto_pagado) && (
              <p className="text-xs text-emerald-700 font-semibold bg-emerald-50 p-2 rounded-lg">
                Ganancia extra en saldo: {moneda}
                {(Number(cargaForm.saldo_acreditado) - Number(cargaForm.monto_pagado)).toFixed(2)}
              </p>
            )}

            <button
              type="submit"
              disabled={procesando}
              className="w-full bg-slate-800 text-white py-3 rounded-xl font-bold text-sm"
            >
              {procesando ? 'Guardando...' : 'Confirmar Carga'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Vender Saldo Libre */}
      {modalLibre && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={venderSaldoLibre}
            className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b">
              <h2 className="font-bold text-base">Vender Saldo Libre</h2>
              <button type="button" onClick={() => setModalLibre(false)}>
                <X size={20} />
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">
                Saldo a enviar ({moneda})
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={libreForm.monto_saldo}
                onChange={(e) =>
                  setLibreForm({
                    ...libreForm,
                    monto_saldo: e.target.value,
                    precio_cobrado: e.target.value,
                  })
                }
                placeholder="Ej. 20"
                className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">
                Precio cobrado al cliente ({moneda})
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={libreForm.precio_cobrado}
                onChange={(e) =>
                  setLibreForm({ ...libreForm, precio_cobrado: e.target.value })
                }
                placeholder="Ej. 20"
                className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={procesando}
              className="w-full bg-emerald-600 text-white py-3 rounded-xl font-bold text-sm"
            >
              {procesando ? 'Registrando...' : 'Vender Recarga'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Crear / Editar Paquete */}
      {modalPaquete && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={guardarPaquete}
            className="bg-white w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b">
              <h2 className="font-bold text-base">
                {paqForm.id ? 'Editar Paquete' : 'Nuevo Paquete'}
              </h2>
              <button type="button" onClick={() => setModalPaquete(false)}>
                <X size={20} />
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Operadora</label>
              <select
                value={paqForm.operadora_id}
                onChange={(e) => setPaqForm({ ...paqForm, operadora_id: e.target.value })}
                className="w-full mt-1 border rounded-xl px-3 py-2 text-sm bg-white"
              >
                {operadoras.map((op) => (
                  <option key={op.id} value={op.id}>{op.nombre}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Nombre del paquete</label>
              <input
                required
                value={paqForm.nombre}
                onChange={(e) => setPaqForm({ ...paqForm, nombre: e.target.value })}
                placeholder="Ej. TODO 1 - 4 días"
                className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Costo saldo ({moneda})
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={paqForm.costo_saldo}
                  onChange={(e) => setPaqForm({ ...paqForm, costo_saldo: e.target.value })}
                  className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Precio venta ({moneda})
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={paqForm.precio_venta}
                  onChange={(e) => setPaqForm({ ...paqForm, precio_venta: e.target.value })}
                  className="w-full mt-1 border rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={procesando}
              className="w-full bg-emerald-600 text-white py-3 rounded-xl font-bold text-sm"
            >
              {procesando ? 'Guardando...' : 'Guardar Paquete'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
