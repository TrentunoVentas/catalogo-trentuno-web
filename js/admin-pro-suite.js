// Suite Administrativa Minimalista: Cuadro de Inventario por Almacén (según filtros), Auditoría Vectorial y Toasts
window.AdminProSuite = {
  SVG: {
    warehouse: `<svg class="w-4 h-4 text-[#3D441E]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 8.35V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35A2 2 0 0 1 3.26 6.5l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z"/><path d="M6 18h12"/><path d="M6 14h12"/><rect x="6" y="10" width="12" height="12"/></svg>`,
    cameraOff: `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="2" y1="2" x2="22" y2="22"/><path d="M7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16"/><path d="M9.5 4h5L17 7h3a2 2 0 0 1 2 2v7.5"/><path d="M14.121 15.121A3 3 0 1 1 9.88 10.88"/></svg>`,
    dollarAlert: `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>`,
    fileWarn: `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="12" x2="12" y2="16"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>`,
    spreadsheet: `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="9" x2="9" y2="21"/></svg>`,
    check: `<svg class="w-4 h-4 shrink-0 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    warn: `<svg class="w-4 h-4 shrink-0 text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    err: `<svg class="w-4 h-4 shrink-0 text-red-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`
  },

  toast(mensaje, tipo = "ok", duracion = 3600) {
    let cont = document.getElementById("trentuno-toast-container");
    if (!cont) {
      cont = document.createElement("div");
      cont.id = "trentuno-toast-container";
      cont.className = "fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm pointer-events-none";
      document.body.appendChild(cont);
    }

    const estilos = {
      ok: "bg-[#242914] border-[#7da864] text-white",
      warn: "bg-amber-950 border-amber-500 text-amber-50",
      err: "bg-red-950 border-red-500 text-red-50"
    };

    const item = document.createElement("div");
    item.className = `pointer-events-auto border-l-4 rounded-lg shadow-xl px-4 py-3 text-xs font-medium leading-relaxed transition-all duration-200 ${estilos[tipo] || estilos.ok}`;
    item.innerHTML = `<div class="flex items-start gap-2.5">${this.SVG[tipo] || this.SVG.check}<div class="whitespace-pre-line">${mensaje}</div></div>`;
    cont.appendChild(item);

    setTimeout(() => {
      item.style.opacity = "0";
      item.style.transform = "translateY(6px)";
      setTimeout(() => item.remove(), 220);
    }, duracion);
  },

  // Obtener exactamente los productos que coinciden con los filtros activos en pantalla
  obtenerProductosFiltradosActuales() {
    const productos = (typeof App !== "undefined" && Array.isArray(App.productos)) ? App.productos : [];
    if (!productos.length) return [];

    // Leer filtros de los selectores del panel de configuración
    const selMarcas = document.getElementById("filtro-marca") || document.querySelector("select[multiple]");
    const selectsMulti = Array.from(document.querySelectorAll("select[multiple]"));
    const selectMarca = selectsMulti[0];
    const selectCat = selectsMulti[1];

    const marcasSel = selectMarca
      ? Array.from(selectMarca.selectedOptions).map(o => o.value).filter(v => v && !/^Todas/i.test(v))
      : [];
    const catsSel = selectCat
      ? Array.from(selectCat.selectedOptions).map(o => o.value).filter(v => v && !/^Todas/i.test(v))
      : [];

    const selectSub = Array.from(document.querySelectorAll("select:not([multiple])")).find(s =>
      Array.from(s.options).some(o => /^Todas\s*\(/i.test(o.textContent || ""))
    );
    const subSel = (selectSub && selectSub.value && !/^Todas/i.test(selectSub.value)) ? selectSub.value : "";

    const soloNuevos = Boolean(Array.from(document.querySelectorAll("input[type='checkbox']")).find(c => /Solo Nuevos/i.test(c.parentElement?.textContent || ""))?.checked);
    const soloRep = Boolean(Array.from(document.querySelectorAll("input[type='checkbox']")).find(c => /Solo Reposici/i.test(c.parentElement?.textContent || ""))?.checked);
    const soloPorLlegar = Boolean(Array.from(document.querySelectorAll("input[type='checkbox']")).find(c => /Solo Por Llegar/i.test(c.parentElement?.textContent || ""))?.checked);

    const inputBusqPreview = Array.from(document.querySelectorAll("input[type='text'], input[type='search']")).find(i =>
      /Buscar c[oó]digo|palabra clave/i.test(i.placeholder || "")
    );
    const q = (inputBusqPreview?.value || "").trim().toUpperCase();

    return productos.filter(p => {
      if (marcasSel.length && !marcasSel.includes(String(p.marca || ""))) return false;
      if (catsSel.length && !catsSel.includes(String(p.categoria || ""))) return false;
      if (subSel && String(p.subcategoria || "") !== subSel) return false;
      if (soloNuevos && !p.nuevo) return false;
      if (soloRep && !p.reposicion) return false;
      if (soloPorLlegar && !p.por_llegar) return false;
      if (q) {
        const texto = `${p.codigo || ""} ${p.marca || ""} ${p.categoria || ""} ${p.subcategoria || ""} ${p.descripcion || ""}`.toUpperCase();
        if (!texto.includes(q)) return false;
      }
      return true;
    });
  },

  // Cuadro dinámico de Inventario Total y desglose por Almacén (Mcbo / Ccs / Gua)
    renderizarCuadroInventarioAlmacenes() {
    const kpiGrid = document.querySelector("main section .grid") || document.querySelector("main section");
    if (!kpiGrid) return;

    let card = document.getElementById("card-inventario-almacenes");
    const cardPorLlegar = Array.from(document.querySelectorAll("main div")).find(d =>
      d.children.length <= 3 && /\bPOR LLEGAR\b/i.test(d.textContent || "") && !/REPOSICI/i.test(d.textContent || "")
    );
    const grid4Kpis = cardPorLlegar?.parentElement;
    const contenedorPadreSuperior = grid4Kpis?.parentElement;

    if (!card) {
      card = document.createElement("div");
      card.id = "card-inventario-almacenes";
      card.className = "bg-white rounded-xl border border-stone-200 shadow-2xs p-4 flex flex-col justify-between lg:col-span-4";

      if (grid4Kpis && contenedorPadreSuperior) {
        contenedorPadreSuperior.className = "flex flex-col gap-3";
        // Grid de 12 columnas: 2 cols para cada KPI simple (8 cols) + 4 cols para el resumen de almacenes
        grid4Kpis.className = "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 w-full items-stretch";

        const subtitulosKpi = [
          "SKUs activos en base",
          "Etiquetados como nuevo",
          "Reingreso reciente",
          "En tránsito / pedido"
        ];

        Array.from(grid4Kpis.children).forEach((kpiEl, idx) => {
          kpiEl.classList.add("lg:col-span-2", "flex", "flex-col", "justify-between", "p-4", "transition", "hover:border-stone-300");
          if (!kpiEl.querySelector(".kpi-sub-desc") && subtitulosKpi[idx]) {
            const sub = document.createElement("span");
            sub.className = "kpi-sub-desc text-[11px] text-stone-400 mt-1 block";
            sub.textContent = subtitulosKpi[idx];
            kpiEl.appendChild(sub);
          }
        });

        grid4Kpis.appendChild(card);

        // Organizar la barra de acciones inferior en 3 grupos lógicos limpios y sin "Copiar Enlace"
        const barraAcciones = Array.from(contenedorPadreSuperior.children).find(el => el !== grid4Kpis);
        if (barraAcciones) {
          barraAcciones.className = "bg-white rounded-xl border border-stone-200 shadow-2xs px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 w-full";
          barraAcciones.querySelectorAll("button, a").forEach(btn => {
            const t = (btn.textContent || "").trim();
            if (/Copiar Enlace/i.test(t)) btn.style.display = "none";
            if (/Sync Odoo Vivo/i.test(t)) {
              btn.innerHTML = `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg><span>Sync Odoo Vivo</span>`;
            }
          });
        }
      } else {
        kpiGrid.appendChild(card);
      }
    }

    const filtrados = this.obtenerProductosFiltradosActuales();
    let sumMcbo = 0;
    let sumCcs = 0;
    let sumGua = 0;
    let conStock = 0;

    for (const p of filtrados) {
      const m = Number(p.almacen_mcbo || 0);
      const c = Number(p.almacen_ccs || 0);
      const g = Number(p.almacen_gua || 0);
      sumMcbo += m;
      sumCcs += c;
      sumGua += g;
      if (m + c + g > 0) conStock++;
    }

    const totalUnidades = sumMcbo + sumCcs + sumGua;
    const fmt = (n) => Math.round(n).toLocaleString("es-VE");

    card.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1.5">
          ${this.SVG.warehouse}
          <span>EXISTENCIAS EN ALMACÉN</span>
        </span>
        <span class="text-[11px] font-semibold bg-[#3D441E]/10 text-[#3D441E] px-2.5 py-0.5 rounded-full">
          ${conStock} / ${filtrados.length} SKUs
        </span>
      </div>

      <div class="flex items-baseline gap-2 my-1.5">
        <span class="text-2xl font-extrabold text-[#2C2825] tracking-tight">${fmt(totalUnidades)}</span>
        <span class="text-xs font-medium text-stone-400">unidades disponibles</span>
      </div>

      <div class="grid grid-cols-3 gap-2 pt-2 border-t border-stone-100 text-xs">
        <div class="bg-stone-50/90 border border-stone-100 rounded-lg px-2.5 py-1.5 flex items-center justify-between">
          <span class="text-[10px] text-stone-400 font-bold tracking-wide">MCBO</span>
          <span class="font-bold text-stone-800">${fmt(sumMcbo)}</span>
        </div>
        <div class="bg-stone-50/90 border border-stone-100 rounded-lg px-2.5 py-1.5 flex items-center justify-between">
          <span class="text-[10px] text-stone-400 font-bold tracking-wide">CCS</span>
          <span class="font-bold text-stone-800">${fmt(sumCcs)}</span>
        </div>
        <div class="bg-stone-50/90 border border-stone-100 rounded-lg px-2.5 py-1.5 flex items-center justify-between">
          <span class="text-[10px] text-stone-400 font-bold tracking-wide">GUA</span>
          <span class="font-bold text-stone-800">${fmt(sumGua)}</span>
        </div>
      </div>
    `;
  },

  calcularAuditoria() {
    const productos = (typeof App !== "undefined" && Array.isArray(App.productos)) ? App.productos : [];
    const sinFoto = [];
    const sinPrecio = [];
    const incompletos = [];

    for (const p of productos) {
      const stockTotal = Number(p.almacen_mcbo || 0) + Number(p.almacen_ccs || 0) + Number(p.almacen_gua || 0);
      if (stockTotal > 0 && !String(p.imagen || "").trim()) sinFoto.push(p);
      if (stockTotal > 0 && Number(p.general || 0) <= 0) sinPrecio.push(p);
      if (!String(p.descripcion || "").trim() || !String(p.subcategoria || "").trim()) incompletos.push(p);
    }
    return { sinFoto, sinPrecio, incompletos };
  },

  renderizarBarraAuditoria() {
    const panelAdmin = document.getElementById("panel-excel-admin");
    if (!panelAdmin) return;

    let barra = document.getElementById("barra-auditoria-admin");
    if (!barra) {
      barra = document.createElement("div");
      barra.id = "barra-auditoria-admin";
      barra.className = "w-full pt-2.5 mt-2.5 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs";
      panelAdmin.appendChild(barra);
    }

    const { sinFoto, sinPrecio, incompletos } = this.calcularAuditoria();

    barra.innerHTML = `
      <div class="flex flex-wrap items-center gap-2">
        <span class="font-bold text-stone-500 uppercase tracking-wider text-[11px]">Auditoría:</span>
        <button type="button" data-audit="sinFoto"
          class="px-2.5 py-1 rounded-md font-semibold border inline-flex items-center gap-1.5 transition ${sinFoto.length ? "bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100" : "bg-emerald-50 text-emerald-700 border-emerald-200"}">
          ${this.SVG.cameraOff}<span>Sin foto: <b>${sinFoto.length}</b></span>
        </button>
        <button type="button" data-audit="sinPrecio"
          class="px-2.5 py-1 rounded-md font-semibold border inline-flex items-center gap-1.5 transition ${sinPrecio.length ? "bg-red-50 text-red-800 border-red-300 hover:bg-red-100" : "bg-emerald-50 text-emerald-700 border-emerald-200"}">
          ${this.SVG.dollarAlert}<span>Sin precio: <b>${sinPrecio.length}</b></span>
        </button>
        <button type="button" data-audit="incompletos"
          class="px-2.5 py-1 rounded-md font-semibold border inline-flex items-center gap-1.5 transition ${incompletos.length ? "bg-stone-100 text-stone-800 border-stone-300 hover:bg-stone-200" : "bg-emerald-50 text-emerald-700 border-emerald-200"}">
          ${this.SVG.fileWarn}<span>Incompletos: <b>${incompletos.length}</b></span>
        </button>
      </div>

      
    `;

    barra.querySelectorAll("[data-audit]").forEach(btn => {
      btn.onclick = () => {
        const tipo = btn.getAttribute("data-audit");
        const lista = this.calcularAuditoria()[tipo] || [];
        if (!lista.length) return this.toast("Sin artículos pendientes en esta categoría.", "ok");
        this.abrirGestorConFiltroEspecial(lista, tipo);
      };
    });

    const btnRep = document.getElementById("btn-export-reporte-interno"); if (btnRep) btnRep.onclick = () => this.exportarReporteInterno();
  },

  abrirGestorConFiltroEspecial(listaFiltrada, etiqueta) {
    const titulos = {
      sinFoto: "Sin foto (con stock)",
      sinPrecio: "Sin precio General ($0.00)",
      incompletos: "Sin descripción o subcategoría"
    };
    const codigosSet = new Set(listaFiltrada.map(p => String(p.codigo || "").toUpperCase()));
    const btnGestor = Array.from(document.querySelectorAll("button")).find(b => /Gestionar Inventario Completo/i.test(b.textContent || ""));
    if (btnGestor) btnGestor.click();

    setTimeout(() => {
      if (window.InventarioUI && Array.isArray(App?.productos)) {
        const subconjunto = App.productos.filter(p => codigosSet.has(String(p.codigo || "").toUpperCase()));
        if (typeof window.InventarioUI.renderizarTabla === "function") {
          window.InventarioUI.productosFiltrados = subconjunto;
          window.InventarioUI.renderizarTabla();
        }
        this.toast(`Mostrando ${subconjunto.length} artículos: ${titulos[etiqueta] || ""}`, "warn");
      }
    }, 150);
  },

  async exportarReporteInterno() {
    if (window.ExcelMaestroAdmin) {
      const ok = await window.ExcelMaestroAdmin.asegurarSheetJS();
      if (!ok) return this.toast("No se pudo cargar SheetJS.", "err");
    }
    const productos = (typeof App !== "undefined" && Array.isArray(App.productos)) ? App.productos : [];
    if (!productos.length) return this.toast("No hay productos cargados.", "warn");

    const filas = [...productos]
      .sort((a, b) => String(a.categoria || "").localeCompare(String(b.categoria || ""), "es") || String(a.codigo || "").localeCompare(String(b.codigo || ""), "es"))
      .map(p => {
        const mcbo = Number(p.almacen_mcbo || 0);
        const ccs = Number(p.almacen_ccs || 0);
        const gua = Number(p.almacen_gua || 0);
        return {
          Codigo: String(p.codigo || "").trim(),
          Marca: String(p.marca || "").trim(),
          Categoria: String(p.categoria || "").trim(),
          Subcategoria: String(p.subcategoria || "").trim(),
          Descripcion: String(p.descripcion || "").trim(),
          Empaque: Number(p.cantidad || 1),
          Stock_Mcbo: mcbo,
          Stock_Ccs: ccs,
          Stock_Gua: gua,
          Stock_Total: mcbo + ccs + gua,
          Tarifa_General_USD: Number(p.general || 0),
          Tarifa_SF_USD: Number(p.sf || 0),
          Tarifa_Fermaca_USD: Number(p.fermaca || 0),
          Nuevo: p.nuevo ? "SI" : "NO",
          Reposicion: p.reposicion ? "SI" : "NO",
          Por_Llegar: p.por_llegar ? "SI" : "NO",
          Oculto: p.ocultar_stock ? "SI" : "NO",
          Archivo_Foto: String(p.imagen || "").trim()
        };
      });

    const ws = XLSX.utils.json_to_sheet(filas);
    ws["!cols"] = [
      { wch: 16 }, { wch: 13 }, { wch: 20 }, { wch: 24 }, { wch: 45 },
      { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 13 },
      { wch: 16 }, { wch: 15 }, { wch: 17 }, { wch: 8 }, { wch: 11 },
      { wch: 11 }, { wch: 9 }, { wch: 18 }
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Inventario_Tarifas");
    XLSX.writeFile(wb, `TRENTUNO_Reporte_Existencias_Tarifas_${new Date().toISOString().slice(0, 10)}.xlsx`);
    this.toast(`Reporte interno exportado (${filas.length} artículos).`, "ok");
  },

  prepararAutoVinculoFotos() {
    const inputFotos = document.getElementById("input-subir-fotos") ||
      Array.from(document.querySelectorAll("input[type='file']")).find(i => (i.accept || "").includes("image"));
    if (!inputFotos || inputFotos.dataset.autoVinculoListo) return;
    inputFotos.dataset.autoVinculoListo = "1";

    inputFotos.addEventListener("change", async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;

      setTimeout(async () => {
        try {
          const headers = {
            "apikey": SUPABASE_CONFIG.ANON_KEY,
            "Authorization": `Bearer ${SUPABASE_CONFIG.ANON_KEY}`,
            "Content-Type": "application/json",
            "Prefer": "return=minimal"
          };

          const mapaCodigos = new Map();
          (App?.productos || []).forEach(p => {
            if (p && p.codigo) mapaCodigos.set(String(p.codigo).trim().toUpperCase(), p);
          });

          let vinculados = 0;
          for (const file of files) {
            const nombreArchivo = file.name.trim();
            const baseSinExt = nombreArchivo.replace(/\.[^/.]+$/, "").trim().toUpperCase();
            const prod = mapaCodigos.get(baseSinExt);

            if (prod && String(prod.imagen || "").trim() !== nombreArchivo) {
              const res = await fetch(`${SUPABASE_CONFIG.URL}/rest/v1/productos?codigo=eq.${encodeURIComponent(prod.codigo)}`, {
                method: "PATCH", headers, body: JSON.stringify({ imagen: nombreArchivo })
              });
              if (res.ok) {
                prod.imagen = nombreArchivo;
                vinculados++;
              }
            }
          }

          if (window.StorageIndex) await window.StorageIndex.cargarIndice(true);
          if (vinculados > 0) {
            if (typeof window.renderizarVistaPreviaCatalogo === "function") window.renderizarVistaPreviaCatalogo();
            this.actualizarTodo();
            this.toast(`${vinculados} foto(s) vinculadas automáticamente.`, "ok");
          }
        } catch (err) {
          console.warn("Auto-vínculo:", err);
        }
      }, 2200);
    });
  },

  activarInlineEditInventario() {
    document.addEventListener("click", async (e) => {
      const badge = e.target.closest("[data-inline-tag]");
      if (!badge) return;
      e.stopPropagation();

      const codigo = badge.getAttribute("data-codigo");
      const campo = badge.getAttribute("data-inline-tag");
      const nuevoValor = !(badge.getAttribute("data-val") === "1");

      try {
        const res = await fetch(`${SUPABASE_CONFIG.URL}/rest/v1/productos?codigo=eq.${encodeURIComponent(codigo)}`, {
          method: "PATCH",
          headers: {
            "apikey": SUPABASE_CONFIG.ANON_KEY,
            "Authorization": `Bearer ${SUPABASE_CONFIG.ANON_KEY}`,
            "Content-Type": "application/json",
            "Prefer": "return=minimal"
          },
          body: JSON.stringify({ [campo]: nuevoValor })
        });
        if (!res.ok) throw new Error(await res.text());

        const prod = (App?.productos || []).find(p => p.codigo === codigo);
        if (prod) prod[campo] = nuevoValor;

        if (window.InventarioUI && typeof window.InventarioUI.renderizarTabla === "function") window.InventarioUI.renderizarTabla();
        if (typeof window.renderizarVistaPreviaCatalogo === "function") window.renderizarVistaPreviaCatalogo();
        this.actualizarTodo();
        this.toast(`${codigo}: ${campo.replace("_", " ")} → ${nuevoValor ? "Activo" : "Inactivo"}`, "ok", 2200);
      } catch (err) {
        this.toast(`Error actualizando ${codigo}: ${err.message || err}`, "err");
      }
    });
  },

  actualizarTodo() {
    this.renderizarCuadroInventarioAlmacenes();
    this.renderizarBarraAuditoria();
  },

  enlazarEventosFiltros() {
    if (this._filtrosEnlazados) return;
    this._filtrosEnlazados = true;

    const recalcular = () => setTimeout(() => this.renderizarCuadroInventarioAlmacenes(), 40);
    document.addEventListener("change", recalcular);
    document.addEventListener("input", (e) => {
      if (e.target && (e.target.type === "text" || e.target.type === "search")) recalcular();
    });
  },

  iniciar() {
    const alertNativo = window.alert.bind(window);
    window.alert = (msg) => {
      const texto = String(msg ?? "");
      if (!texto) return;
      const esError = /error|no se pudo|fall[oó]|inv[aá]lid/i.test(texto);
      const esAviso = /sin cambios|vac[ií]o|pendiente|aviso/i.test(texto);
      this.toast(texto, esError ? "err" : (esAviso ? "warn" : "ok"), 4200);
    };
    window._alertNativo = alertNativo;

    this.activarInlineEditInventario();
    this.enlazarEventosFiltros();

    const esperarCarga = setInterval(() => {
      if (typeof App !== "undefined" && Array.isArray(App.productos) && App.productos.length > 0 && document.getElementById("panel-excel-admin")) {
        clearInterval(esperarCarga);
        this.actualizarTodo();
        this.prepararAutoVinculoFotos();
      }
    }, 300);
  }
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => window.AdminProSuite.iniciar());
} else {
  window.AdminProSuite.iniciar();
}


