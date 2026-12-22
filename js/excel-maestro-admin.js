// Módulo Administrativo de Excel Maestro (Minimalista + SVG Vectorial Unificado)
window.ExcelMaestroAdmin = {
  COLUMNAS_MODELO: [
    "codigo", "marca", "categoria", "subcategoria", "descripcion",
    "cantidad", "cantidad_minima", "nuevo", "reposicion", "por_llegar",
    "ocultar_stock", "es_compuesto", "receta", "imagen"
  ],

  SVG: {
    download: `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
    file: `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`,
    upload: `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
    image: `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`,
    spreadsheet: `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="9" x2="9" y2="21"/></svg>`
  },

  asegurarSheetJS() {
    if (typeof XLSX !== "undefined") return Promise.resolve(true);
    return new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";
      s.onload = () => resolve(true);
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
  },

  normalizarBool(val) {
    if (typeof val === "boolean") return val;
    const s = String(val ?? "").trim().toUpperCase();
    return ["1", "SI", "SÍ", "TRUE", "X", "VERDADERO"].includes(s);
  },

  normalizarTexto(val) {
    return String(val ?? "").trim();
  },

  async exportarBaseCompleta() {
    const ok = await this.asegurarSheetJS();
    if (!ok) return alert("No se pudo cargar la librería Excel.");

    const productos = (typeof App !== "undefined" && Array.isArray(App.productos)) ? App.productos : [];
    if (!productos.length) return alert("No hay productos cargados para exportar.");

    const ordenados = [...productos].sort((a, b) =>
      String(a.categoria || "").localeCompare(String(b.categoria || ""), "es") ||
      String(a.subcategoria || "").localeCompare(String(b.subcategoria || ""), "es") ||
      String(a.codigo || "").localeCompare(String(b.codigo || ""), "es")
    );

    const filas = ordenados.map(p => ({
      codigo: this.normalizarTexto(p.codigo),
      marca: this.normalizarTexto(p.marca),
      categoria: this.normalizarTexto(p.categoria),
      subcategoria: this.normalizarTexto(p.subcategoria),
      descripcion: this.normalizarTexto(p.descripcion),
      cantidad: Number(p.cantidad || 1),
      cantidad_minima: Number(p.cantidad_minima || 0),
      nuevo: p.nuevo ? "SI" : "NO",
      reposicion: p.reposicion ? "SI" : "NO",
      por_llegar: p.por_llegar ? "SI" : "NO",
      ocultar_stock: p.ocultar_stock ? "SI" : "NO",
      es_compuesto: p.es_compuesto ? "SI" : "NO",
      receta: this.normalizarTexto(p.receta),
      imagen: this.normalizarTexto(p.imagen)
    }));

    const ws = XLSX.utils.json_to_sheet(filas, { header: this.COLUMNAS_MODELO });
    ws["!cols"] = [
      { wch: 16 }, { wch: 14 }, { wch: 22 }, { wch: 26 }, { wch: 52 },
      { wch: 10 }, { wch: 14 }, { wch: 8 }, { wch: 11 }, { wch: 11 },
      { wch: 13 }, { wch: 13 }, { wch: 24 }, { wch: 20 }
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Base_Catalogo");
    XLSX.writeFile(wb, `TRENTUNO_Base_Catalogo_${new Date().toISOString().slice(0, 10)}.xlsx`);
  },

  async exportarPlantillaModelo() {
    const ok = await this.asegurarSheetJS();
    if (!ok) return alert("No se pudo cargar la librería Excel.");

    const ejemplo = [{
      codigo: "EJEMPLO-01",
      marca: "HOLZ",
      categoria: "Bisagras",
      subcategoria: "Gabinete cierre comun",
      descripcion: "BISAGRA RECTA DE 35 MM.\nUnidad de medida: Par.\nMaterial: Acero.",
      cantidad: 100,
      cantidad_minima: 10,
      nuevo: "SI",
      reposicion: "NO",
      por_llegar: "NO",
      ocultar_stock: "NO",
      es_compuesto: "NO",
      receta: "",
      imagen: "EJEMPLO-01.jpg"
    }];

    const ws = XLSX.utils.json_to_sheet(ejemplo, { header: this.COLUMNAS_MODELO });
    ws["!cols"] = [
      { wch: 16 }, { wch: 14 }, { wch: 22 }, { wch: 26 }, { wch: 52 },
      { wch: 10 }, { wch: 14 }, { wch: 8 }, { wch: 11 }, { wch: 11 },
      { wch: 13 }, { wch: 13 }, { wch: 24 }, { wch: 20 }
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Modelo_Carga");
    XLSX.writeFile(wb, "TRENTUNO_Modelo_Carga_Masiva.xlsx");
  },

  async importarExcelInteligente(file) {
    if (!file) return;
    const ok = await this.asegurarSheetJS();
    if (!ok) return alert("No se pudo cargar la librería Excel.");

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: "array" });
      const hoja = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(hoja, { defval: "" });
      if (!rows.length) return alert("El archivo Excel está vacío.");

      const productosActuales = (typeof App !== "undefined" && Array.isArray(App.productos)) ? App.productos : [];
      const mapaExistentes = new Map();
      productosActuales.forEach(p => {
        if (p && p.codigo) mapaExistentes.set(this.normalizarTexto(p.codigo).toUpperCase(), p);
      });

      const aActualizar = [];
      const aCrear = [];
      let sinCambios = 0;

      for (const row of rows) {
        const codRaw = this.normalizarTexto(row.codigo || row.CODIGO || row.Código);
        if (!codRaw || codRaw.toUpperCase() === "EJEMPLO-01") continue;

        const existente = mapaExistentes.get(codRaw.toUpperCase());
        const datosExcel = {};

        for (const c of ["marca", "categoria", "subcategoria", "descripcion"]) {
          const val = row[c] ?? row[c.toUpperCase()];
          if (val !== undefined && this.normalizarTexto(val) !== "") datosExcel[c] = this.normalizarTexto(val);
        }
        if ((row.cantidad ?? row.CANTIDAD) !== undefined && String(row.cantidad ?? row.CANTIDAD).trim() !== "") {
          const n = Number(row.cantidad ?? row.CANTIDAD);
          if (!isNaN(n)) datosExcel.cantidad = n;
        }
        if ((row.cantidad_minima ?? row.CANTIDAD_MINIMA) !== undefined && String(row.cantidad_minima ?? row.CANTIDAD_MINIMA).trim() !== "") {
          const n = Number(row.cantidad_minima ?? row.CANTIDAD_MINIMA);
          if (!isNaN(n)) datosExcel.cantidad_minima = n;
        }
        for (const b of ["nuevo", "reposicion", "por_llegar", "ocultar_stock", "es_compuesto"]) {
          const val = row[b] ?? row[b.toUpperCase()];
          if (val !== undefined && String(val).trim() !== "") datosExcel[b] = this.normalizarBool(val);
        }
        if ((row.receta ?? row.RECETA) !== undefined) {
          const v = this.normalizarTexto(row.receta ?? row.RECETA);
          if (v === "-") datosExcel.receta = "";
          else if (v !== "") datosExcel.receta = v;
        }
        if ((row.imagen ?? row.IMAGEN) !== undefined) {
          const v = this.normalizarTexto(row.imagen ?? row.IMAGEN);
          if (v === "-") datosExcel.imagen = null;
          else if (v !== "") datosExcel.imagen = v;
        }

        if (!existente) {
          aCrear.push({
            codigo: codRaw,
            marca: datosExcel.marca || "HOLZ",
            categoria: datosExcel.categoria || "General",
            subcategoria: datosExcel.subcategoria || "",
            descripcion: datosExcel.descripcion || "",
            cantidad: datosExcel.cantidad ?? 1,
            cantidad_minima: datosExcel.cantidad_minima ?? 0,
            nuevo: datosExcel.nuevo ?? false,
            reposicion: datosExcel.reposicion ?? false,
            por_llegar: datosExcel.por_llegar ?? false,
            ocultar_stock: datosExcel.ocultar_stock ?? false,
            es_compuesto: datosExcel.es_compuesto ?? false,
            receta: datosExcel.receta || "",
            imagen: datosExcel.imagen || null,
            general: 0, sf: 0, fermaca: 0,
            almacen_mcbo: 0, almacen_ccs: 0, almacen_gua: 0
          });
        } else {
          const diff = {};
          for (const [campo, valorNuevo] of Object.entries(datosExcel)) {
            const valorViejo = existente[campo];
            if (typeof valorNuevo === "boolean") {
              if (Boolean(valorViejo) !== valorNuevo) diff[campo] = valorNuevo;
            } else if (typeof valorNuevo === "number") {
              if (Number(valorViejo || 0) !== valorNuevo) diff[campo] = valorNuevo;
            } else if (this.normalizarTexto(valorViejo) !== this.normalizarTexto(valorNuevo)) {
              diff[campo] = valorNuevo;
            }
          }
          if (Object.keys(diff).length > 0) aActualizar.push({ codigo: existente.codigo, patch: diff });
          else sinCambios++;
        }
      }

      if (!aActualizar.length && !aCrear.length) {
        return alert(`Sin modificaciones detectadas (${sinCambios} productos intactos).`);
      }

      const confirmar = confirm(
        `Cambios detectados:\n• Modificados: ${aActualizar.length}\n• Nuevos: ${aCrear.length}\n• Sin cambios (omitidos): ${sinCambios}\n\n¿Aplicar cambios?`
      );
      if (!confirmar) return;

      const headers = {
        "apikey": SUPABASE_CONFIG.ANON_KEY,
        "Authorization": `Bearer ${SUPABASE_CONFIG.ANON_KEY}`,
        "Content-Type": "application/json",
        "Prefer": "return=minimal"
      };

      for (let i = 0; i < aActualizar.length; i += 20) {
        const lote = aActualizar.slice(i, i + 20);
        await Promise.all(
          lote.map(item =>
            fetch(`${SUPABASE_CONFIG.URL}/rest/v1/productos?codigo=eq.${encodeURIComponent(item.codigo)}`, {
              method: "PATCH", headers, body: JSON.stringify(item.patch)
            })
          )
        );
      }

      if (aCrear.length > 0) {
        await fetch(`${SUPABASE_CONFIG.URL}/rest/v1/productos`, {
          method: "POST", headers, body: JSON.stringify(aCrear)
        });
      }

      if (typeof App !== "undefined" && typeof App.cargarDatosNube === "function") await App.cargarDatosNube();
      if (typeof window.renderizarVistaPreviaCatalogo === "function") window.renderizarVistaPreviaCatalogo();
      if (window.AdminProSuite) window.AdminProSuite.actualizarTodo();

      alert(`Importación completada: ${aActualizar.length} actualizados, ${aCrear.length} creados, ${sinCambios} sin cambios.`);
    } catch (err) {
      alert("Error importando Excel: " + (err.message || err));
    }
  },

  limpiarBotonesRedundantes() {
    // Ocultar en cabecera los botones duplicados (Plantilla, Estructura Catálogo, Stock, Precios, Subir Fotos) y Copiar Enlace
    document.querySelectorAll("header button, header label, header a").forEach(el => {
      const txt = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (/Plantilla|Estructura Cat[aá]logo|Stock\s*\(Odoo\)|Precios\s*\(Odoo\)|Subir Fotos/i.test(txt)) {
        el.style.display = "none";
      }
    });
    document.querySelectorAll("button, label").forEach(el => {
      const txt = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (/^Copiar Enlace$/i.test(txt)) {
        el.style.display = "none";
      }
    });
  },

  inicializarUI() {
    this.limpiarBotonesRedundantes();

    if (!document.getElementById("panel-excel-admin")) {
      const main = document.querySelector("main");
      if (!main) return;

      const panel = document.createElement("section");
      panel.id = "panel-excel-admin";
      panel.className = "bg-white rounded-xl border border-stone-200 shadow-2xs px-5 py-4 flex flex-col gap-3";
      panel.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <span class="bg-[#3D441E] text-white text-[11px] font-bold px-2.5 py-1 rounded tracking-wide">GESTIÓN MASIVA</span>
            <span class="text-xs text-stone-600">Edición masiva en Excel (<b>solo actualiza campos modificados</b>) y carga de fotos.</span>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button type="button" id="btn-admin-export-base"
              class="bg-[#3D441E] hover:bg-[#2d3316] text-white text-xs font-semibold px-3 py-2 rounded-lg inline-flex items-center gap-1.5 transition">
              ${this.SVG.download}<span>Base Catálogo (.xlsx)</span>
            </button>

            <button type="button" id="btn-export-reporte-interno"
              class="bg-stone-700 hover:bg-stone-800 text-white text-xs font-semibold px-3 py-2 rounded-lg inline-flex items-center gap-1.5 transition">
              ${this.SVG.spreadsheet}<span>Existencias y Tarifas (.xlsx)</span>
            </button>

            <button type="button" id="btn-admin-export-modelo"
              class="bg-stone-100 hover:bg-stone-200 text-[#3D3935] border border-stone-300 text-xs font-semibold px-3 py-2 rounded-lg inline-flex items-center gap-1.5 transition">
              ${this.SVG.file}<span>Modelo Vacío</span>
            </button>

            <label for="input-admin-import-excel"
              class="bg-[#435B34] hover:opacity-95 text-white text-xs font-semibold px-3 py-2 rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition">
              ${this.SVG.upload}<span>Importar Cambios (.xlsx)</span>
            </label>
            <input type="file" id="input-admin-import-excel" accept=".xlsx,.xls" class="hidden">

            <button type="button" id="btn-admin-subir-fotos"
              class="bg-[#3D3935] hover:bg-black text-white text-xs font-semibold px-3 py-2 rounded-lg inline-flex items-center gap-1.5 transition">
              ${this.SVG.image}<span>Subir Fotos</span>
            </button>
          </div>
        </div>
      `;

      const primeraSeccion = main.querySelector("section");
      if (primeraSeccion && primeraSeccion.nextSibling) {
        main.insertBefore(panel, primeraSeccion.nextSibling);
      } else {
        main.prepend(panel);
      }

      document.getElementById("btn-admin-export-base").onclick = () => this.exportarBaseCompleta();
      document.getElementById("btn-admin-export-modelo").onclick = () => this.exportarPlantillaModelo();

      const inpExcel = document.getElementById("input-admin-import-excel");
      inpExcel.onchange = async (e) => {
        const f = e.target.files?.[0];
        if (f) {
          await this.importarExcelInteligente(f);
          inpExcel.value = "";
        }
      };

      document.getElementById("btn-admin-subir-fotos").onclick = () => {
        const inputFotosHeader = document.getElementById("input-subir-fotos") ||
          Array.from(document.querySelectorAll("input[type='file']")).find(i => (i.accept || "").includes("image"));
        if (inputFotosHeader) inputFotosHeader.click();
      };
    }
  }
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => setTimeout(() => window.ExcelMaestroAdmin.inicializarUI(), 200));
} else {
  setTimeout(() => window.ExcelMaestroAdmin.inicializarUI(), 200);
}

