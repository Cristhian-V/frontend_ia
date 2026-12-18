"use client";

import { useState } from "react";
import ContabilidadPage from "../contabilidad/page";
import ResultadoPage from "../resultado/page";

type Tab = "contabilidad" | "resultados";

const TABS: { key: Tab; label: string }[] = [
  { key: "contabilidad", label: "Contabilidad" },
  { key: "resultados", label: "Resultados" },
];

export default function ExportacionesPage() {
  const [tab, setTab] = useState<Tab>("contabilidad");

  return (
    <div>
      <div className="mb-4 inline-flex overflow-hidden rounded-lg border border-faro-border bg-faro-surface">
        {TABS.map((item) => (
          <button
            key={item.key}
            onClick={() => setTab(item.key)}
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              tab === item.key
                ? "bg-blue-600 text-white"
                : "text-faro-text hover:bg-white/[0.04] hover:text-faro-textlight"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {tab === "contabilidad" && <ContabilidadPage tipo="exportacion" />}
      {tab === "resultados" && <ResultadoPage tipo="exportacion" />}
    </div>
  );
}
