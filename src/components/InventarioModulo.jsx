import React, { useState } from 'react';
import {
  Plus, Search, AlertTriangle, Edit3, ShoppingBag, X, Calendar
} from 'lucide-react';
import { supabase } from '../lib/supabase';

const UNIDADES_AUTO = {
  UNIDAD: 'unidad',
  PESO: 'libra',
  LITRO: 'litro',
  MONTO: 'monto',
};

const INITIAL_FORM = {
  id: null,
  nombre: '',
  tipo_venta: 'UNIDAD',
  unidad_venta: 'unidad',
  unidad_compra: 'unidad',
  factor_conversion: 1,
  costo_compra: '',
  precio_venta: '',
  stock_actual: 0,
  stock_minimo: 5,
  proveedor_id: '',
  maneja_vencimiento: false,
};

export default function InventarioModulo({
  productos,
  proveedores,
  moneda = 'C$',
  onRefresh,
}) {
  const [busqueda, setBusqueda] = useState('');
  const [soloBajo, setSoloBajo] = useState(false);

  // Modales
  const [modalProducto, setModalProducto] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [guardando, setGuardando] = useState(false);

  const [modalCompra, setModalCompra] = useState(false);
  const [compraForm, setCompraForm] = useState({
    producto_id: '',
    proveedor_id: '',
    cantidad_comprada: 1,
    costo_unitario: '',
    fecha_vencimiento: '',
    notas: '',
  });

  const productosFiltrados = productos
    .filter((p) => p.nombre.toLowerCase().includes(busqueda.toLowerCase()))
    .filter((p) =>
      soloBajo ? Number(p.stock_actual) <= Number(p.stock_minimo) : true
    );

  // Abrir formulario para nuevo o editar
  function abrirNuevo() {
    setForm(INITIAL_FORM);
    setModalProducto(true);
  }

  function abrirEditar(prod) {
    setForm({
      id: prod.id,
      nombre: prod.nombre,
      tipo_venta: prod.tipo_venta,
      unidad_venta: UNIDADES_AUTO[prod.tipo_venta] || prod.unidad_venta || 'unidad',
      unidad_compra: prod.unidad_compra || 'unidad',
      factor_conversion: prod.factor_conversion || 1,
      costo_compra: prod.costo_compra,
      precio_venta: prod.precio_venta,
      stock_actual: prod.stock_actual,
      stock_minimo: prod.stock_minimo,
      proveedor_id: prod.proveedor_id || '',
      maneja_vencimiento: Boolean(prod.maneja_vencimiento),
    });
    setModalProducto(true);
  }

  async function guardarProducto(e) {
    e.preventDefault();
    if (!supabase || !form.nombre.trim()) return;
    setGuardando(true);

    const payload = {
      nombre: form.nombre.trim(),
      tipo_venta: form.tipo_venta,
      unidad_venta: UNIDADES_AUTO[form.tipo_venta] || 'unidad',
      unidad_compra: form.unidad_compra.trim() || 'unidad',
      factor_conversion: Number(form.factor_conversion) || 1,
      costo_compra: Number(form.costo_compra) || 0,
      precio_venta: Number(form.precio_venta) || 0,
      stock_actual: Number(form.stock_actual) || 0,
      stock_minimo: Number(form.stock_minimo) || 0,
      proveedor_id: form.proveedor_id || null,
      maneja_vencimiento: form.maneja_vencimiento,
      activo: true,
    };

    const { error } = form.id
      ? await supabase.from('productos').update(payload).eq('id', form.id)
      : await supabase.from('productos').insert([payload]);

    setGuardando(false);
    if (error) {
      alert('Error al guardar producto: ' + error.message);
      return;
    }
    setModalProducto(false);
    onRefresh();
  }

  // Abrir modal de compra rápida para un producto
  function abrirCompra(prod = null) {
    setCompraForm({
      producto_id: prod ? prod.id : productos[0]?.id || '',
      proveedor_id: prod?.proveedor_id || '',
      cantidad_comprada: 1,
      costo_unitario: prod ? prod.costo_compra : '',
      fecha_vencimiento: '',
      notas: '',
    });
    setModalCompra(true);
  }

  const productoCompraSeleccionado = productos.find(
    (p) => p.id === compraForm.producto_id
  );
  const unidadesASumar = productoCompraSeleccionado
    ? (Number(compraForm.cantidad_comprada) || 0) *
      (Number(productoCompraSeleccionado.factor_conversion) || 1)
    : 0;
  const totalCompra =
    (Number(compraForm.cantidad_comprada) || 0) *
    (Number(compraForm.costo_unitario) || 0);

  async function registrarCompra(e) {
    e.preventDefault();
    if (!supabase || !productoCompraSeleccionado) return;
    setGuardando(true);

    // 1. Crear cabecera de compra
    const { data: compra, error: errCompra } = await supabase
      .from('compras')
      .insert([
        {
          proveedor_id: compraForm.proveedor_id || null,
          total: totalCompra,
          notas: compraForm.notas || null,
        },
      ])
      .select()
      .single();

    if (errCompra) {
      setGuardando(false);
      alert('Error al registrar compra: ' + errCompra.message);
      return;
    }

    // 2. Guardar detalle de compra
    await supabase.from('compras_detalle').insert([
      {
        compra_id: compra.id,
        producto_id: productoCompraSeleccionado.id,
        cantidad_comprada: Number(compraForm.cantidad_comprada),
        factor_aplicado: Number(productoCompraSeleccionado.factor_conversion),
        costo_unitario: Number(compraForm.costo_unitario),
        subtotal: totalCompra,
        fecha_vencimiento: compraForm.fecha_vencimiento || null,
      },
    ]);

    // 3. Sumar stock convertido y actualizar último costo de compra
    const nuevoStock =
      Number(productoCompraSeleccionado.stock_actual) + unidadesASumar;

    await supabase
      .from('productos')
      .update({
        stock_actual: nuevoStock,
        costo_compra: Number(compraForm.costo_unitario),
      })
      .eq('id', productoCompraSeleccionado.id);

    setGuardando(false);
    setModalCompra(false);
    onRefresh();
  }

  return (
    <div className="space-y-3">
      {/* Barra de acciones móvil */}
      <div className="flex gap-2">
        <button
          onClick={abrirNuevo}
          className="flex-1 bg-gradient-to-r from-blue-600 to-cyan-500 text-white py-2.5 px-3 rounded-2xl font-bold text-sm flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98] transition"
        >
          <Plus size={18} />
          Nuevo Producto
        </button>
        <button
          onClick={() => abrirCompra()}
          disabled={productos.length === 0}
          className="flex-1 bg-slate-800 text-white py-2.5 px-3 rounded-2xl font-bold text-sm flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-40 active:scale-[0.98] transition"
        >
          <ShoppingBag size={17} />
          Registrar Compra
        </button>
      </div>

      {/* Buscador y filtro */}
      <div className="flex gap-2 items-center">
        <div className="relative flex-1">
          <Search size={17} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar en inventario..."
            className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <button
          onClick={() => setSoloBajo(!soloBajo)}
          className={`px-3 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-1 ${
            soloBajo
              ? 'bg-red-50 border-red-300 text-red-700'
              : 'bg-white border-slate-200 text-slate-600'
          }`}
        >
          <AlertTriangle size={14} />
          Bajos
        </button>
      </div>

      {/* Lista de productos */}
      <div className="space-y-2">
        {productosFiltrados.map((p) => {
          const bajo = Number(p.stock_actual) <= Number(p.stock_minimo);
          return (
            <div
              key={p.id}
              className="bg-white p-3.5 rounded-2xl border border-slate-200 flex items-center justify-between gap-2 shadow-sm"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="font-bold text-sm truncate">{p.nombre}</p>
                  {bajo && (
                    <AlertTriangle size={14} className="text-red-500 shrink-0" />
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  {p.tipo_venta === 'MONTO'
                    ? 'Venta por monto libre'
                    : `Compra: ${p.unidad_compra} (x${p.factor_conversion} ${p.unidad_venta})`}
                </p>
                <p
                  className={`text-xs mt-0.5 ${
                    bajo ? 'text-red-600 font-bold' : 'text-slate-600'
                  }`}
                >
                  Stock: {Number(p.stock_actual)} {p.unidad_venta}{' '}
                  <span className="text-slate-400 font-normal">
                    (mín: {Number(p.stock_minimo)})
                  </span>
                </p>
              </div>

              <div className="flex flex-col items-end gap-1.5 shrink-0">
                <span className="font-extrabold text-sm text-blue-600">
                  {p.tipo_venta === 'MONTO'
                    ? `${moneda} libre`
                    : `${moneda}${Number(p.precio_venta).toFixed(2)}`}
                </span>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => abrirCompra(p)}
                    className="p-1.5 bg-slate-100 text-slate-700 rounded-lg active:bg-slate-200"
                    title="Registrar compra"
                  >
                    <ShoppingBag size={15} />
                  </button>
                  <button
                    onClick={() => abrirEditar(p)}
                    className="p-1.5 bg-blue-50 text-blue-700 rounded-lg active:bg-blue-100"
                    title="Editar"
                  >
                    <Edit3 size={15} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {productosFiltrados.length === 0 && (
          <div className="text-center py-8 text-slate-400 text-sm">
            No se encontraron productos.
          </div>
        )}
      </div>

      {/* Modal: Crear / Editar Producto */}
      {modalProducto && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={guardarProducto}
            className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl max-h-[90vh] overflow-y-auto p-5 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b">
              <h2 className="font-extrabold text-base">
                {form.id ? 'Editar Producto' : 'Nuevo Producto'}
              </h2>
              <button
                type="button"
                onClick={() => setModalProducto(false)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Nombre *</label>
              <input
                required
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                placeholder="Ej. Aceite, Pan simple, Tomate"
                className="w-full mt-1 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Tipo de venta</label>
              <select
                value={form.tipo_venta}
                onChange={(e) => {
                  const nuevoTipo = e.target.value;
                  setForm({
                    ...form,
                    tipo_venta: nuevoTipo,
                    unidad_venta: UNIDADES_AUTO[nuevoTipo] || 'unidad',
                  });
                }}
                className="w-full mt-1 border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="UNIDAD">Por unidad</option>
                <option value="PESO">Por peso (libra)</option>
                <option value="LITRO">Por litro</option>
                <option value="MONTO">Por monto (verduras)</option>
              </select>
            </div>

            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
              <p className="text-xs font-bold text-slate-700">
                Conversión de compra (ej. bolsa 24 → unidad, bidón 20 → litro)
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] text-slate-600">Se compra por</label>
                  <input
                    value={form.unidad_compra}
                    onChange={(e) => setForm({ ...form, unidad_compra: e.target.value })}
                    placeholder="saco, bolsa, bidón"
                    className="w-full mt-0.5 border border-slate-200 rounded-lg px-2.5 py-1.5 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-600">Trae cuántas unidades</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={form.factor_conversion}
                    onChange={(e) => setForm({ ...form, factor_conversion: e.target.value })}
                    className="w-full mt-0.5 border border-slate-200 rounded-lg px-2.5 py-1.5 text-sm bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Costo del {form.unidad_compra || 'saco/bidón'} ({moneda})
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={form.costo_compra}
                  onChange={(e) => setForm({ ...form, costo_compra: e.target.value })}
                  placeholder={`Ej. 1700`}
                  className="w-full mt-1 border border-slate-200 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Precio venta x {UNIDADES_AUTO[form.tipo_venta] || 'unidad'} ({moneda})
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={form.precio_venta}
                  onChange={(e) => setForm({ ...form, precio_venta: e.target.value })}
                  placeholder="Ej. 18"
                  className="w-full mt-1 border border-slate-200 rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Cálculo automático de costo y ganancia por unidad */}
            {Number(form.costo_compra) > 0 && Number(form.factor_conversion) > 0 && (
              <div className="bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl text-xs text-emerald-900 flex items-center justify-between">
                <span>
                  Costo unitario:{' '}
                  <b>
                    {moneda}
                    {(Number(form.costo_compra) / Number(form.factor_conversion)).toFixed(2)}
                  </b>
                </span>
                {Number(form.precio_venta) > 0 && (
                  <span
                    className={
                      Number(form.precio_venta) >=
                      Number(form.costo_compra) / Number(form.factor_conversion)
                        ? 'text-emerald-700 font-bold'
                        : 'text-red-600 font-bold'
                    }
                  >
                    Ganancia: {moneda}
                    {(
                      Number(form.precio_venta) -
                      Number(form.costo_compra) / Number(form.factor_conversion)
                    ).toFixed(2)}
                  </span>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-semibold text-slate-600">Stock actual</label>
                <input
                  type="number"
                  step="0.01"
                  value={form.stock_actual}
                  onChange={(e) => setForm({ ...form, stock_actual: e.target.value })}
                  className="w-full mt-1 border border-slate-200 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Stock mínimo</label>
                <input
                  type="number"
                  step="0.01"
                  value={form.stock_minimo}
                  onChange={(e) => setForm({ ...form, stock_minimo: e.target.value })}
                  className="w-full mt-1 border border-slate-200 rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Proveedor (opcional)</label>
              <select
                value={form.proveedor_id}
                onChange={(e) => setForm({ ...form, proveedor_id: e.target.value })}
                className="w-full mt-1 border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white"
              >
                <option value="">Sin proveedor</option>
                {proveedores.map((pr) => (
                  <option key={pr.id} value={pr.id}>{pr.nombre}</option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-700 pt-1">
              <input
                type="checkbox"
                checked={form.maneja_vencimiento}
                onChange={(e) =>
                  setForm({ ...form, maneja_vencimiento: e.target.checked })
                }
                className="w-4 h-4 rounded accent-blue-600"
              />
              Llevar fecha de vencimiento (opcional)
            </label>

            <button
              type="submit"
              disabled={guardando}
              className="w-full bg-gradient-to-r from-blue-600 to-cyan-500 text-white py-3 rounded-2xl font-bold text-sm shadow active:scale-[0.98] transition disabled:opacity-50"
            >
              {guardando ? 'Guardando...' : 'Guardar Producto'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Registrar Compra */}
      {modalCompra && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={registrarCompra}
            className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b">
              <h2 className="font-extrabold text-base">Registrar Compra</h2>
              <button
                type="button"
                onClick={() => setModalCompra(false)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600">Producto</label>
              <select
                value={compraForm.producto_id}
                onChange={(e) => {
                  const p = productos.find((item) => item.id === e.target.value);
                  setCompraForm({
                    ...compraForm,
                    producto_id: e.target.value,
                    costo_unitario: p ? p.costo_compra : '',
                    proveedor_id: p?.proveedor_id || compraForm.proveedor_id,
                  });
                }}
                className="w-full mt-1 border border-slate-200 rounded-xl px-3 py-2 text-sm bg-white"
              >
                {productos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre} ({p.unidad_compra})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Cantidad ({productoCompraSeleccionado?.unidad_compra || 'u'})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={compraForm.cantidad_comprada}
                  onChange={(e) =>
                    setCompraForm({ ...compraForm, cantidad_comprada: e.target.value })
                  }
                  className="w-full mt-1 border border-slate-200 rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Costo c/u ({moneda})
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={compraForm.costo_unitario}
                  onChange={(e) =>
                    setCompraForm({ ...compraForm, costo_unitario: e.target.value })
                  }
                  className="w-full mt-1 border border-slate-200 rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            {productoCompraSeleccionado?.maneja_vencimiento && (
              <div>
                <label className="text-xs font-semibold text-slate-600 flex items-center gap-1">
                  <Calendar size={14} /> Fecha de vencimiento (opcional)
                </label>
                <input
                  type="date"
                  value={compraForm.fecha_vencimiento}
                  onChange={(e) =>
                    setCompraForm({ ...compraForm, fecha_vencimiento: e.target.value })
                  }
                  className="w-full mt-1 border border-slate-200 rounded-xl px-3 py-2 text-sm"
                />
              </div>
            )}

            <div className="bg-blue-50 border border-blue-200 p-3 rounded-xl text-xs text-blue-900 space-y-1">
              <p>
                Se sumarán <b>{unidadesASumar} {productoCompraSeleccionado?.unidad_venta}</b> al inventario.
              </p>
              <p>
                Total de compra: <b>{moneda}{totalCompra.toFixed(2)}</b>
              </p>
            </div>

            <button
              type="submit"
              disabled={guardando}
              className="w-full bg-slate-800 text-white py-3 rounded-2xl font-bold text-sm shadow active:scale-[0.98] transition disabled:opacity-50"
            >
              {guardando ? 'Registrando...' : 'Confirmar Compra'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
