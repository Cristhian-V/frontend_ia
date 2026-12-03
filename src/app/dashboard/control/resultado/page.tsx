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

const COLUMNAS = 16;

export default function ResultadoPage() {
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

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.control.resultado(filters);
      setRows(data.data);
      setDrafts({});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cargar el reporte");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api.control
      .filtros()
      .then(setOptions)
      .catch(() => {});
  }, []);

  const toggleEstado = (estado: string) => {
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
    Array.from(new Set(["CONCLUIDO", ...options.estados, current || ""].filter(Boolean)));

  const saveEstado = async (row: ControlResultadoRow) => {
    const draft = drafts[row.id];
    if (!draft) return;
    setSavingId(row.id);
    setError("");
    setMessage("");
    try {
      const updated = await api.control.operaciones.update(row.id, { estado: draft.estado || null });
      setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, ...updated } : r)));
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[row.id];
        return next;
      });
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
    const map = new Map<string, ControlResultadoRow[]>();
    for (const row of rows) {
      const key = row.aduana == null ? "—" : String(row.aduana);
      const list = map.get(key);
      if (list) list.push(row);
      else map.set(key, [row]);
    }
    return Array.from(map.entries());
  }, [rows]);

  return (
    <div className="min-w-0 w-full">
      <PageHeader
        title="Resultado"
        subtitle="Reporte calculado: categoría, plazo de regularización, tributos y estado"
      />

      {error && <ErrorBanner message={error} />}
      {message && (
        <div className="mb-4 rounded-lg bg-green-500/10 border border-green-500/20 p-3 text-sm text-green-400">
          {message}
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-xs text-faro-text">
          Desde (pago)
          <input
            type="date"
            value={filters.fecha_desde}
            onChange={(e) => setFilters((f) => ({ ...f, fecha_desde: e.target.value }))}
            className={filterCls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-faro-text">
          Hasta (pago)
          <input
            type="date"
            value={filters.fecha_hasta}
            onChange={(e) => setFilters((f) => ({ ...f, fecha_hasta: e.target.value }))}
            className={filterCls}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-faro-text">
          Cliente
          <select
            value={filters.cliente}
            onChange={(e) => setFilters((f) => ({ ...f, cliente: e.target.value }))}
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
            onChange={(e) => setFilters((f) => ({ ...f, regimen: e.target.value }))}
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
            onChange={(e) => setFilters((f) => ({ ...f, canal: e.target.value }))}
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
            {options.estados.map((e) => (
              <label key={e} className="inline-flex items-center gap-1">
                <input
                  type="checkbox"
                  checked={filters.estado.includes(e)}
                  onChange={() => toggleEstado(e)}
                />
                {e}
              </label>
            ))}
            {options.estados.length === 0 && <span className="text-faro-text/50">—</span>}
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
              <th className="px-3 py-2">F. Pago</th>
              <th className="px-3 py-2">Cliente - NIT</th>
              <th className="px-3 py-2">Aduana</th>
              <th className="px-3 py-2">DUI/DUE</th>
              <th className="px-3 py-2">F. Validación</th>
              <th className="px-3 py-2">Régimen</th>
              <th className="px-3 py-2">Canal</th>
              <th className="px-3 py-2">F. Canal/Plazo</th>
              <th className="px-3 py-2">Días</th>
              <th className="px-3 py-2">Fecha límite</th>
              <th className="px-3 py-2">Liquidador</th>
              <th className="px-3 py-2">Ítems</th>
              <th className="px-3 py-2">Total tributos</th>
              <th className="px-3 py-2">Estado</th>
              <th className="px-3 py-2">Observaciones</th>
            </tr>
          </thead>
          <tbody>
            {grupos.map(([aduana, groupRows]) => (
              <Fragment key={aduana}>
                <tr className="border-t border-faro-border bg-white/[0.04]">
                  <td
                    colSpan={COLUMNAS}
                    className="px-3 py-2 text-xs font-semibold text-faro-textlight"
                  >
                    Aduana {aduana} · {groupRows.length} operación(es)
                  </td>
                </tr>
                {groupRows.map((row) => (
                  <tr key={row.id} className="border-t border-faro-border text-faro-text">
                    <td className="px-3 py-2">{row.planilla ?? "—"}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{row.fecha_pago || "—"}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{clienteNit(row)}</td>
                    <td className="px-3 py-2">{row.aduana || "—"}</td>
                    <td className="px-3 py-2 font-mono whitespace-nowrap">{row.dui_due || "—"}</td>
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

      <p className="mt-3 text-xs text-faro-text/60">
        {rows.length} fila(s). Agrupado por aduana y ordenado por cliente y fecha de pago
        descendente. El semáforo aplica a regímenes IMA 4 / IMI 4 con días naturales desde el canal
        (verde ≤ 10 · amarillo 11–15 · rojo ≥ 16, incluido más de 20).
      </p>
    </div>
  );
}
