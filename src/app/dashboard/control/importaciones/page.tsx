"use client";

import { useState } from "react";
import RepSumaPage from "../suma/page";
import ContabilidadPage from "../contabilidad/page";
import ResultadoPage from "../resultado/page";

type Tab = "suma" | "contabilidad" | "resultados";

const TABS: { key: Tab; label: string }[] = [
  { key: "suma", label: "Rep. SUMA" },
  { key: "contabilidad", label: "Contabilidad" },
  { key: "resultados", label: "Resultados" },
];

export default function ImportacionesPage() {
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
      {tab === "suma" && <RepSumaPage />}
      {tab === "contabilidad" && <ContabilidadPage tipo="importacion" />}
      {tab === "resultados" && <ResultadoPage tipo="importacion" />}
    </div>
  );
}
