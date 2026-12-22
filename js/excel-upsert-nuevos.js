// Soporte de carga masiva (INSERT + UPDATE / Upsert) para códigos nuevos desde Excel (.xlsx)
window.ExcelUpsertNuevos = {
  aBool(val) {
    const s = String(val ?? "").trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return s === "SI" || s === "TRUE" || s === "1" || s === "X" || val === true;
  },

  limpiarTexto(val) {
    return String(val ?? "").trim();
  },

  async procesarArchivoExcel(file) {
    if (!file || typeof XLSX === "undefined") return;

    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: "array" });
    const hoja = wb.Sheets[wb.SheetNames[0]];
    const filas = XLSX.utils.sheet_to_json(hoja, { defval: "" });
    if (!filas.length) return;

    const existentesSet = new Set(
      (App?.productos || []).map(p => String(p.codigo || "").trim().toUpperCase())
    );

    const nuevosParaInsertar = [];

    for (const r of filas) {
      const codigo = this.limpiarTexto(r.codigo || r.CODIGO || r.Codigo).toUpperCase();
      if (!codigo) continue;

      // Solo insertar aquí los que NO existen todavía en Supabase (los existentes los actualiza excel-maestro-admin.js)
      if (existentesSet.has(codigo)) continue;

      const marca = this.limpiarTexto(r.marca || r.MARCA || r.Marca).replace(/\.(jpe?g|png|webp)$/i, "").toUpperCase();
      const categoria = this.limpiarTexto(r.categoria || r.CATEGORIA || r.Categoria);
      const subcategoria = this.limpiarTexto(r.subcategoria || r.SUBCATEGORIA || r.Subcategoria);
      const descripcion = this.limpiarTexto(r.descripcion || r.DESCRIPCION || r.Descripcion);
      const imagen = this.limpiarTexto(r.imagen || r.IMAGEN || r.Imagen);

      const nuevoObj = {
        codigo,
        marca: marca || "HOLZ",
        categoria: categoria || "General",
        subcategoria,
        descripcion,
        imagen: imagen || `${codigo}.jpg`,
        nuevo: this.aBool(r.nuevo ?? r.NUEVO ?? r.Nuevo),
        reposicion: this.aBool(r.reposicion ?? r.REPOSICION ?? r.Reposicion),
        por_llegar: this.aBool(r.por_llegar ?? r.POR_LLEGAr ?? r["por llegar"]),
        ocultar_stock: this.aBool(r.ocultar_stock ?? r.OCULTAR_STOCK ?? r.ocultar),
        es_compuesto: this.aBool(r.es_compuesto ?? r.ES_COMPUESTO),
        almacen_mcbo: 0,
        almacen_ccs: 0,
        almacen_gua: 0,
        general: Number(r.general ?? r.precio_general ?? r.precio ?? 0) || 0
      };

      nuevosParaInsertar.push(nuevoObj);
    }

    if (!nuevosParaInsertar.length) return;

    const headers = {
      "apikey": SUPABASE_CONFIG.ANON_KEY,
      "Authorization": `Bearer ${SUPABASE_CONFIG.ANON_KEY}`,
      "Content-Type": "application/json",
      "Prefer": "resolution=merge-duplicates,return=representation"
    };

    let creados = 0;
    const batchSize = 50;

    for (let i = 0; i < nuevosParaInsertar.length; i += batchSize) {
      const lote = nuevosParaInsertar.slice(i, i + batchSize);
      const res = await fetch(`${SUPABASE_CONFIG.URL}/rest/v1/productos?on_conflict=codigo`, {
        method: "POST",
        headers,
        body: JSON.stringify(lote)
      });

      if (res.ok) {
        const data = await res.json();
        creados += Array.isArray(data) ? data.length : lote.length;
        if (Array.isArray(App?.productos)) {
          const items = Array.isArray(data) ? data : lote;
          for (const it of items) App.productos.push(it);
        }
      } else {
        const errTxt = await res.text();
        console.error("Error insertando productos nuevos:", errTxt);
        if (window.AdminProSuite) {
          window.AdminProSuite.toast(`Error creando productos nuevos: ${errTxt.slice(0, 120)}`, "err", 5000);
        }
      }
    }

    if (creados > 0) {
      if (typeof window.renderizarVistaPreviaCatalogo === "function") window.renderizarVistaPreviaCatalogo();
      if (window.AdminProSuite) {
        window.AdminProSuite.actualizarTodo();
        window.AdminProSuite.toast(`${creados} producto(s) NUEVO(S) creados en Supabase desde Excel.`, "ok", 4500);
      }
    }
  },

  iniciar() {
    document.addEventListener("change", (e) => {
      const input = e.target;
      if (!input || input.type !== "file") return;
      const file = input.files && input.files[0];
      if (!file || !/\.xlsx?$/i.test(file.name)) return;

      // Ejecutar en paralelo con un pequeño delay para dejar que el flujo normal procese los existentes
      setTimeout(() => this.procesarArchivoExcel(file), 600);
    }, true);
  }
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => window.ExcelUpsertNuevos.iniciar());
} else {
  window.ExcelUpsertNuevos.iniciar();
}
