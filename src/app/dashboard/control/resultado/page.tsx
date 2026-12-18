"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { ErrorBanner } from "@/components/ErrorBanner";
import type { ControlResultadoRow } from "@/lib/types";
import { RefreshCw, Save } from "lucide-react";

const filterCls =
  "rounded-lg border border-faro-border bg-faro-surface px-2 py-1.5 text-sm text-faro-text";

const SEMAFORO_CLS: Record<string, string> = {
  verde: "bg-green-500/20 text-green-300",
  amarillo: "bg-yellow-500/20 text-yellow-300",
  rojo: "bg-red-500/20 text-red-300",
};

const COLUMNAS = 17;
const PAGE_SIZE = 50;

type Vista = "pendientes" | "historial";
type TipoOperacion = "importacion" | "exportacion";

export default function ResultadoPage({
  tipo = "importacion",
}: {
  tipo?: TipoOperacion;
}) {
  const esExportacion = tipo === "exportacion";
  const estadoTerminal = esExportacion ? "CON_CERTIFICADO_SALIDA" : "CONCLUIDO";
  const [rows, setRows] = useState<ControlResultadoRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({
    fecha_desde: "",
    fecha_hasta: "",
    cliente: "",
    regimen: "",
    canal: "",
    estado: [] as string[],
  });
  const [options, setOptions] = useState<{
    regimenes: string[];
    canales: string[];
    clientes: { nit: string; nombre: string }[];
    estados: string[];
  }>({ regimenes: [], canales: [], clientes: [], estados: [] });
  const [drafts, setDrafts] = useState<Record<number, Partial<ControlResultadoRow>>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [vista, setVista] = useState<Vista>("pendientes");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState({ pendientes: 0, historial: 0 });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.control.resultado({
        ...filters,
        tipo,
        vista,
        page,
        size: PAGE_SIZE,
      });
      setRows(data.data);
      setTotal(data.total);
      setPages(data.pages);
      setCounts(data.counts);
      setDrafts({});
      if (page > data.pages) {
        setPage(data.pages);
        return;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cargar el reporte");
    } finally {
      setLoading(false);
    }
  }, [filters, vista, page, tipo]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  useEffect(() => {
    api.control
      .filtros(tipo)
      .then(setOptions)
      .catch(() => {});
  }, [tipo]);

  const toggleEstado = (estado: string) => {
    setPage(1);
    setFilters((f) => ({
      ...f,
      estado: f.estado.includes(estado)
        ? f.estado.filter((e) => e !== estado)
        : [...f.estado, estado],
    }));
  };

  const estadoValue = (row: ControlResultadoRow) => {
    const draft = drafts[row.id];
    return draft && "estado" in draft ? draft.estado ?? "" : row.estado ?? "";
  };

  const setEstado = (row: ControlResultadoRow, value: string) => {
    setDrafts((prev) => ({ ...prev, [row.id]: { ...prev[row.id], estado: value } }));
  };

  const estadoDirty = (row: ControlResultadoRow) => {
    const draft = drafts[row.id];
    return !!draft && (draft.estado ?? "") !== (row.estado ?? "");
  };

  const estadoOptions = (current: string | null) =>
    Array.from(
      new Set([estadoTerminal, ...options.estados, current || ""].filter(Boolean))
    );

  const estadosFiltro = options.estados.filter((e) => e !== estadoTerminal);

  const saveEstado = async (row: ControlResultadoRow) => {
    const draft = drafts[row.id];
    if (!draft) return;
    setSavingId(row.id);
    setError("");
    setMessage("");
    try {
      const updated = await api.control.operaciones.update(row.id, { estado: draft.estado || null });
      await load();
      setMessage(`Estado de ${row.dim} actualizado a ${updated.estado || "—"}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al guardar el estado");
    } finally {
      setSavingId(null);
    }
  };

  const clienteNit = (row: ControlResultadoRow) => {
    const nombre = row.cliente_nombre || row.razon_social_importador || "—";
    const nit = row.nit_importador || "—";
    return `${nombre} - ${nit}`;
  };

  const grupos = useMemo(() => {
    const map = new Map<
      string,
      { fecha: string; cliente: string; regimen: string; rows: ControlResultadoRow[] }
    >();
    for (const row of rows) {
      const fecha = (esExportacion ? row.fecha_aceptacion : row.fecha_pago) || "—";
      const cliente = row.cliente_nombre || row.razon_social_importador || "—";
      const regimen = row.regimen || "—";
      const key = `${fecha}|${cliente}|${regimen}`;
      const current = map.get(key);
      if (current) current.rows.push(row);
      else map.set(key, { fecha, cliente, regimen, rows: [row] });
    }
    return Array.from(map.values());
  }, [rows, esExportacion]);

  return (
    <div className="min-w-0 w-full">
      <PageHeader
        title={esExportacion ? "Resultados de Exportaciones" : "Resultado"}
        subtitle={
          esExportacion
            ? "Reporte DEX: estado SUMA, estado Integre y agrupación por fecha de aceptación"
            : "Reporte calculado: categoría, plazo de regularización, tributos y estado"
        }
      />

      {error && <ErrorBanner message={error} />}
      {message && (
        <div className="mb-4 rounded-lg bg-green-500/10 border border-green-500/20 p-3 text-sm text-green-400">
          {message}
        </div>
      )}

      <div className="mb-4 inline-flex overflow-hidden rounded-lg border border-faro-border bg-faro-surface">
        {(["pendientes", "historial"] as const).map((v) => (
          <button
            key={v}
            onClick={() => {
              setVista(v);
              setPage(1);
              setDrafts({});
            }}
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              vista === v
                ? "bg-blue-600 text-white"
                : "text-faro-text hover:bg-white/[0.04] hover:text-faro-textlight"
            }`}
          >
            {v === "pendientes" ? "Pendientes" : "Historial"} (
            {v === "pendientes" ? counts.pendientes : counts.historial})
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-xs text-faro-text">
          Desde ({esExportacion ? "aceptación" : "pago"})
          <input
            type="date"
            value={filters.fecha_desde}
            onChange={(e) => {
              setPage(1);
              setFilters((f) => ({ ...f, fecha_desde: e.target.value }));
            }}
            className={filterCls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-faro-text">
          Hasta ({esExportacion ? "aceptación" : "pago"})
          <input
            type="date"
            value={filters.fecha_hasta}
            onChange={(e) => {
              setPage(1);
              setFilters((f) => ({ ...f, fecha_hasta: e.target.value }));
            }}
            className={filterCls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-faro-text">
          Cliente
          <select
            value={filters.cliente}
            onChange={(e) => {
              setPage(1);
              setFilters((f) => ({ ...f, cliente: e.target.value }));
            }}
            className={`${filterCls} min-w-[200px]`}
          >
            <option value="">Todos</option>
            {options.clientes.map((c) => (
              <option key={c.nit} value={c.nombre || c.nit}>
                {c.nombre || c.nit}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-faro-text">
          Régimen
          <select
            value={filters.regimen}
            onChange={(e) => {
              setPage(1);
              setFilters((f) => ({ ...f, regimen: e.target.value }));
            }}
            className={filterCls}
          >
            <option value="">Todos</option>
            {options.regimenes.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-faro-text">
          Canal
          <select
            value={filters.canal}
            onChange={(e) => {
              setPage(1);
              setFilters((f) => ({ ...f, canal: e.target.value }));
            }}
            className={filterCls}
          >
            <option value="">Todos</option>
            {options.canales.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-col gap-1 text-xs text-faro-text">
          Estado
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-faro-border bg-faro-surface px-2 py-1.5">
            {estadosFiltro.map((e) => (
              <label key={e} className="inline-flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={filters.estado.includes(e)}
                  onChange={() => toggleEstado(e)}
                />
                {e}
              </label>
            ))}
            {estadosFiltro.length === 0 && <span className="text-faro-text/50">—</span>}
          </div>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-faro-border bg-faro-surface px-3 py-2 text-sm text-faro-text hover:bg-white/[0.04] disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Actualizar
        </button>
      </div>

      <div className="w-full max-w-full overflow-x-auto rounded-xl border border-faro-border bg-faro-surface">
        <table className="w-max min-w-full text-left text-xs">
          <thead className="bg-white/[0.03] text-faro-textlight">
            <tr>
              <th className="px-3 py-2">Planilla</th>
              <th className="px-3 py-2">{esExportacion ? "F. Aceptación" : "F. Pago"}</th>
              <th className="px-3 py-2">Cliente - NIT</th>
              <th className="px-3 py-2">Aduana</th>
              <th className="px-3 py-2">{esExportacion ? "N° DEX" : "DUI/DUE"}</th>
              <th className="px-3 py-2">{esExportacion ? "F. Aceptación" : "F. Validación"}</th>
              <th className="px-3 py-2">Régimen</th>
              <th className="px-3 py-2">Canal</th>
              <th className="px-3 py-2">F. Canal/Plazo</th>
              <th className="px-3 py-2">Días</th>
              <th className="px-3 py-2">Fecha límite</th>
              <th className="px-3 py-2">Liquidador</th>
              <th className="px-3 py-2">Ítems</th>
              <th className="px-3 py-2">Total tributos</th>
              <th className="px-3 py-2">Estado SUMA</th>
              <th className="px-3 py-2">Estado Integre</th>
              <th className="px-3 py-2">Observaciones</th>
            </tr>
          </thead>
          <tbody>
            {grupos.map((group) => (
              <Fragment key={`${group.fecha}|${group.cliente}|${group.regimen}`}>
                <tr className="border-t border-faro-border bg-white/[0.04]">
                  <td
                    colSpan={COLUMNAS}
                    className="px-3 py-2 text-xs font-semibold text-faro-textlight"
                  >
                    <span className="whitespace-normal break-words">
                      {group.fecha} · {group.cliente} · {group.regimen} ·{" "}
                      {group.rows.length} operación(es)
                    </span>
                  </td>
                </tr>
                {group.rows.map((row) => (
                  <tr key={row.id} className="border-t border-faro-border text-faro-text">
                    <td className="px-3 py-2">{row.planilla ?? "—"}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {(esExportacion ? row.fecha_aceptacion : row.fecha_pago) || "—"}
                    </td>
                    <td className="px-3 py-2 align-top">
                      <div className="max-w-[220px] whitespace-normal break-words">
                        {clienteNit(row)}
                      </div>
                    </td>
                    <td className="px-3 py-2">{row.aduana || "—"}</td>
                    <td className="px-3 py-2 font-mono whitespace-nowrap">
                      {esExportacion ? row.dim : row.dui_due || "—"}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">{row.fecha_aceptacion || "—"}</td>
                    <td className="px-3 py-2">{row.regimen || "—"}</td>
                    <td className="px-3 py-2">{row.canal || "—"}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {row.fecha_asignacion_canal || "—"}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`inline-block rounded px-2 py-0.5 ${
                          row.semaforo ? SEMAFORO_CLS[row.semaforo] : ""
                        }`}
                      >
                        {String(row.dias)}
                      </span>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">{row.fecha_limite || "—"}</td>
                    <td className="px-3 py-2">{row.liquidador || "—"}</td>
                    <td className="px-3 py-2">{row.total_items ?? "—"}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {row.tributos != null ? row.tributos.toLocaleString("es-BO") : "—"}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1">
                        <select
                          value={estadoValue(row)}
                          onChange={(e) => setEstado(row, e.target.value)}
                          className={`${filterCls} py-1 text-xs`}
                        >
                          <option value="">—</option>
                          {estadoOptions(row.estado).map((e) => (
                            <option key={e} value={e}>
                              {e}
                            </option>
                          ))}
                        </select>
                        {estadoDirty(row) && (
                          <button
                            onClick={() => saveEstado(row)}
                            disabled={savingId === row.id}
                            title="Guardar estado (cerrar registro)"
                            className="rounded p-1 text-green-400 hover:bg-white/[0.05] disabled:opacity-30"
                          >
                            <Save className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span
                        className={
                          row.integre_estado_label === "Finalizado"
                            ? "text-green-400"
                            : row.integre_estado_label === "—"
                            ? "text-faro-text/50"
                            : "text-amber-300"
                        }
                      >
                        {row.integre_estado_label}
                      </span>
                    </td>
                    <td className="px-3 py-2">{row.observaciones || "—"}</td>
                  </tr>
                ))}
              </Fragment>
            ))}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={COLUMNAS} className="px-3 py-8 text-center text-faro-text/60">
                  No hay operaciones para el filtro seleccionado.
                </td>
              </tr>
            )}
            {loading && (
              <tr>
                <td colSpan={COLUMNAS} className="px-3 py-8 text-center text-faro-text/60">
                  Cargando...
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-faro-text/70">
        <span>
          {total} operación(es) · {vista === "pendientes" ? "Pendientes" : "Historial"} · Página{" "}
          {page} de {pages}
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(p - 1, 1))}
            disabled={page <= 1 || loading}
            className="rounded border border-faro-border px-2 py-1 disabled:opacity-40"
          >
            Anterior
          </button>
          <button
            onClick={() => setPage((p) => Math.min(p + 1, pages))}
            disabled={page >= pages || loading}
            className="rounded border border-faro-border px-2 py-1 disabled:opacity-40"
          >
            Siguiente
          </button>
        </div>
      </div>

      <p className="mt-3 text-xs text-faro-text/60">
        Agrupado por {esExportacion ? "fecha de aceptación" : "fecha de pago"}, cliente y régimen.
        Historial solo incluye operaciones concluidas en SUMA y finalizadas en Integgre.
      </p>
    </div>
  );
}
