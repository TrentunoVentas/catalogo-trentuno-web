// Módulo Administrativo de Excel Maestro (Exportar Base / Modelo + Importar solo modificaciones)
window.ExcelMaestroAdmin = {
  COLUMNAS_MODELO: [
    "codigo",
    "marca",
    "categoria",
    "subcategoria",
    "descripcion",
    "cantidad",
    "cantidad_minima",
    "nuevo",
    "reposicion",
    "por_llegar",
    "ocultar_stock",
    "es_compuesto",
    "receta",
    "imagen"
  ],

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
    if (!ok) return alert("No se pudo cargar la librería Excel. Revisa tu conexión.");

    const productos = (typeof App !== "undefined" && Array.isArray(App.productos)) ? App.productos : [];
    if (!productos.length) return alert("No hay productos cargados para exportar.");

    const ordenados = [...productos].sort((a, b) =>
      String(a.categoria || "").localeCompare(String(b.categoria || ""), "es") ||
      String(a.subcategoria || "").localeCompare(String(b.subcategoria || ""), "es") ||
      String(a.codigo || "").localeCompare(String(b.codigo || ""), "es")
    );

    const filas = ordenados.map(p => ({
      codigo: this.normalizarTexto(p.codigo),
      marca: this.normalizarTexto(p.marca).replace(/\.[^/.]+$/, ""),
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

    const fecha = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `TRENTUNO_Base_Catalogo_${fecha}.xlsx`);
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

      if (!rows.length) {
        return alert("El archivo Excel está vacío.");
      }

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

        const codKey = codRaw.toUpperCase();
        const existente = mapaExistentes.get(codKey);

        const datosExcel = {};
        if ("marca" in row || "MARCA" in row) {
          const v = this.normalizarTexto(row.marca ?? row.MARCA);
          if (v !== "") datosExcel.marca = v;
        }
        if ("categoria" in row || "CATEGORIA" in row) {
          const v = this.normalizarTexto(row.categoria ?? row.CATEGORIA);
          if (v !== "") datosExcel.categoria = v;
        }
        if ("subcategoria" in row || "SUBCATEGORIA" in row) {
          const v = this.normalizarTexto(row.subcategoria ?? row.SUBCATEGORIA);
          if (v !== "") datosExcel.subcategoria = v;
        }
        if ("descripcion" in row || "DESCRIPCION" in row) {
          const v = this.normalizarTexto(row.descripcion ?? row.DESCRIPCION);
          if (v !== "") datosExcel.descripcion = v;
        }
        if ("cantidad" in row || "CANTIDAD" in row) {
          const v = row.cantidad ?? row.CANTIDAD;
          if (v !== "" && !isNaN(Number(v))) datosExcel.cantidad = Number(v);
        }
        if ("cantidad_minima" in row || "CANTIDAD_MINIMA" in row) {
          const v = row.cantidad_minima ?? row.CANTIDAD_MINIMA;
          if (v !== "" && !isNaN(Number(v))) datosExcel.cantidad_minima = Number(v);
        }
        if ("nuevo" in row || "NUEVO" in row) {
          const v = String(row.nuevo ?? row.NUEVO).trim();
          if (v !== "") datosExcel.nuevo = this.normalizarBool(v);
        }
        if ("reposicion" in row || "REPOSICION" in row) {
          const v = String(row.reposicion ?? row.REPOSICION).trim();
          if (v !== "") datosExcel.reposicion = this.normalizarBool(v);
        }
        if ("por_llegar" in row || "POR_LLEGAR" in row) {
          const v = String(row.por_llegar ?? row.POR_LLEGAR).trim();
          if (v !== "") datosExcel.por_llegar = this.normalizarBool(v);
        }
        if ("ocultar_stock" in row || "OCULTAR_STOCK" in row) {
          const v = String(row.ocultar_stock ?? row.OCULTAR_STOCK).trim();
          if (v !== "") datosExcel.ocultar_stock = this.normalizarBool(v);
        }
        if ("es_compuesto" in row || "ES_COMPUESTO" in row) {
          const v = String(row.es_compuesto ?? row.ES_COMPUESTO).trim();
          if (v !== "") datosExcel.es_compuesto = this.normalizarBool(v);
        }
        if ("receta" in row || "RECETA" in row) {
          const v = this.normalizarTexto(row.receta ?? row.RECETA);
          if (v === "-") datosExcel.receta = "";
          else if (v !== "") datosExcel.receta = v;
        }
        if ("imagen" in row || "IMAGEN" in row) {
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
            general: 0,
            sf: 0,
            fermaca: 0,
            almacen_mcbo: 0,
            almacen_ccs: 0,
            almacen_gua: 0
          });
        } else {
          // Comparar campo a campo para detectar únicamente lo que sí cambió
          const diff = {};
          for (const [campo, valorNuevo] of Object.entries(datosExcel)) {
            const valorViejo = existente[campo];
            if (typeof valorNuevo === "boolean") {
              if (Boolean(valorViejo) !== valorNuevo) diff[campo] = valorNuevo;
            } else if (typeof valorNuevo === "number") {
              if (Number(valorViejo || 0) !== valorNuevo) diff[campo] = valorNuevo;
            } else {
              const strViejo = this.normalizarTexto(valorViejo);
              const strNuevo = this.normalizarTexto(valorNuevo);
              if (strViejo !== strNuevo) diff[campo] = valorNuevo;
            }
          }

          if (Object.keys(diff).length > 0) {
            aActualizar.push({ codigo: existente.codigo, patch: diff });
          } else {
            sinCambios++;
          }
        }
      }

      if (aActualizar.length === 0 && aCrear.length === 0) {
        return alert(`No se detectaron modificaciones (${sinCambios} productos revisados sin cambios).`);
      }

      const confirmar = confirm(
        `Resumen de cambios detectados:\n\n` +
        `• Productos modificados a actualizar: ${aActualizar.length}\n` +
        `• Productos nuevos a crear: ${aCrear.length}\n` +
        `• Productos sin cambios (no se tocarán): ${sinCambios}\n\n` +
        `¿Deseas aplicar estos cambios ahora?`
      );
      if (!confirmar) return;

      const headers = {
        "apikey": SUPABASE_CONFIG.ANON_KEY,
        "Authorization": `Bearer ${SUPABASE_CONFIG.ANON_KEY}`,
        "Content-Type": "application/json",
        "Prefer": "return=minimal"
      };

      // 1. Actualizar en lotes de 20 solo los modificados
      for (let i = 0; i < aActualizar.length; i += 20) {
        const lote = aActualizar.slice(i, i + 20);
        await Promise.all(
          lote.map(item =>
            fetch(`${SUPABASE_CONFIG.URL}/rest/v1/productos?codigo=eq.${encodeURIComponent(item.codigo)}`, {
              method: "PATCH",
              headers,
              body: JSON.stringify(item.patch)
            })
          )
        );
      }

      // 2. Insertar productos nuevos si existen
      if (aCrear.length > 0) {
        await fetch(`${SUPABASE_CONFIG.URL}/rest/v1/productos`, {
          method: "POST",
          headers,
          body: JSON.stringify(aCrear)
        });
      }

      if (typeof App !== "undefined" && typeof App.cargarDatosNube === "function") {
        await App.cargarDatosNube();
      }
      if (typeof window.renderizarVistaPreviaCatalogo === "function") {
        window.renderizarVistaPreviaCatalogo();
      }

      alert(
        `¡Importación completada con éxito!\n\n` +
        `• Actualizados: ${aActualizar.length}\n` +
        `• Creados: ${aCrear.length}\n` +
        `• Sin cambios (intactos): ${sinCambios}`
      );
    } catch (err) {
      alert("Error procesando el archivo Excel: " + (err.message || err));
    }
  },

  inicializarUI() {
    // 1. Ocultar los botones superiores "2. Stock (Odoo)" y "3. Precios (Odoo)"
    Array.from(document.querySelectorAll("header button, header label")).forEach(el => {
      const txt = (el.textContent || "").trim();
      if (/2\.\s*Stock\s*\(Odoo\)|3\.\s*Precios\s*\(Odoo\)/i.test(txt)) {
        el.style.display = "none";
      }
      // Mejorar visualmente el boton de Plantilla y Subir Fotos en la cabecera
      if (/Plantilla/i.test(txt)) {
        el.title = "Descargar archivo modelo vacío (.xlsx)";
        el.onclick = (e) => {
          e.preventDefault();
          this.exportarPlantillaModelo();
        };
      }
    });

    // 2. Inyectar barra administrativa compacta para Exportar Base Actual / Importar Cambios / Subir Fotos
    if (!document.getElementById("panel-excel-admin")) {
      const main = document.querySelector("main");
      if (!main) return;

      const panel = document.createElement("section");
      panel.id = "panel-excel-admin";
      panel.className = "bg-white rounded-xl border border-stone-200 shadow-2xs px-5 py-3.5 flex flex-wrap items-center justify-between gap-3";
      panel.innerHTML = `
        <div class="flex items-center gap-2.5">
          <span class="bg-[#3D441E] text-white text-[11px] font-bold px-2.5 py-1 rounded-md tracking-wide">ADMINISTRACIÓN DE BASE</span>
          <span class="text-xs text-stone-600">Exporta la base actual, edita en Excel y vuelve a subir: <b>solo se actualizarán los campos modificados</b> (sin afectar stock ni precios de Odoo).</span>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button type="button" id="btn-admin-export-base"
            class="bg-[#3D441E] hover:bg-[#2d3316] text-white text-xs font-bold px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 shadow-2xs">
            📤 Exportar Base Actual (.xlsx)
          </button>

          <button type="button" id="btn-admin-export-modelo"
            class="bg-stone-100 hover:bg-stone-200 text-[#3D3935] border border-stone-300 text-xs font-semibold px-3 py-2 rounded-lg inline-flex items-center gap-1.5">
            📄 Modelo Vacío
          </button>

          <label for="input-admin-import-excel"
            class="bg-[#435B34] hover:opacity-95 text-white text-xs font-bold px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 cursor-pointer shadow-2xs">
            📥 Importar Modificaciones (.xlsx)
          </label>
          <input type="file" id="input-admin-import-excel" accept=".xlsx,.xls" class="hidden">

          <button type="button" id="btn-admin-subir-fotos"
            class="bg-[#3D3935] hover:bg-black text-white text-xs font-bold px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 shadow-2xs">
            🖼️ Cargar Fotos Masivas
          </button>
        </div>
      `;

      // Insertar justo después de las tarjetas KPI superiores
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

      // Conectar "Cargar Fotos Masivas" al input existente de subir fotos en la cabecera
      document.getElementById("btn-admin-subir-fotos").onclick = () => {
        const inputFotosHeader = document.getElementById("input-subir-fotos") ||
          Array.from(document.querySelectorAll("input[type='file']")).find(i => (i.accept || "").includes("image"));
        if (inputFotosHeader) inputFotosHeader.click();
      };
    }
  }
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => setTimeout(() => window.ExcelMaestroAdmin.inicializarUI(), 250));
} else {
  setTimeout(() => window.ExcelMaestroAdmin.inicializarUI(), 250);
}
