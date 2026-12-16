// Suite Administrativa Minimalista: Auditoría Directa en Vista Previa, Etiquetas Laterales en Vivo, Atajo ESC y SVG Vectoriales
window.AdminProSuite = {
  filtroAuditoriaActivo: null, // "sinFoto" | "sinPrecio" | "incompletos" | "ocultos" | null
  mostrarPrevioAntesDeFiltro: null,

  SVG: {
    warehouse: `<svg class="w-4 h-4 text-[#3D441E]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 8.35V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35A2 2 0 0 1 3.26 6.5l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z"/><path d="M6 18h12"/><path d="M6 14h12"/><rect x="6" y="10" width="12" height="12"/></svg>`,
    cameraOff: `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="2" y1="2" x2="22" y2="22"/><path d="M7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16"/><path d="M9.5 4h5L17 7h3a2 2 0 0 1 2 2v7.5"/><path d="M14.121 15.121A3 3 0 1 1 9.88 10.88"/></svg>`,
    dollarAlert: `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>`,
    fileWarn: `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="12" x2="12" y2="16"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>`,
    eye: `<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
    eyeOff: `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`,
    edit: `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
    trash: `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
    box: `<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`,
    check: `<svg class="w-4 h-4 shrink-0 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    warn: `<svg class="w-4 h-4 shrink-0 text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    err: `<svg class="w-4 h-4 shrink-0 text-red-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`
  },

  toast(mensaje, tipo = "ok", duracion = 3200) {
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

  // Obtener precio base real de un producto sin importar cómo se llame la columna en Supabase
  obtenerPrecioBase(p) {
    const val = p?.general ?? p?.precio_general ?? p?.precio ?? p?.tarifa_general ?? 0;
    const num = Number(String(val).replace(/[^0-9.-]/g, ""));
    return Number.isFinite(num) ? num : 0;
  },

  productoTieneFotoReal(p) {
    const img = String(p.imagen || "").trim();
    const cod = String(p.codigo || "").trim().toUpperCase();
    if (!img && !cod) return false;

    if (window.StorageIndex && window.StorageIndex.mapaArchivos instanceof Map && window.StorageIndex.mapaArchivos.size > 0) {
      const baseImg = img.replace(/\.[^/.]+$/, "").trim().toUpperCase();
      if (baseImg && window.StorageIndex.mapaArchivos.has(baseImg)) return true;
      if (cod && window.StorageIndex.mapaArchivos.has(cod)) return true;
      return false;
    }

    return Boolean(img);
  },

  obtenerProductosFiltradosActuales() {
    const productos = (typeof App !== "undefined" && Array.isArray(App.productos)) ? App.productos : [];
    if (!productos.length) return [];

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
      Array.from(s.options).some(o => /^Todas/i.test(o.textContent || ""))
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
    const ocultos = [];

    for (const p of productos) {
      if (!this.productoTieneFotoReal(p)) sinFoto.push(p);
      // Revisar precio en $0.00 en cualquier columna de precio base (detecta DC-H, DC-H-B, etc.)
      if (this.obtenerPrecioBase(p) <= 0) sinPrecio.push(p);
      if (!String(p.descripcion || "").trim() || !String(p.subcategoria || "").trim()) incompletos.push(p);
      if (p.ocultar_stock) ocultos.push(p);
    }
    return { sinFoto, sinPrecio, incompletos, ocultos };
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

    const { sinFoto, sinPrecio, incompletos, ocultos } = this.calcularAuditoria();
    const act = this.filtroAuditoriaActivo;

    barra.innerHTML = `
      <div class="flex flex-wrap items-center gap-2">
        <span class="font-bold text-stone-500 uppercase tracking-wider text-[11px]">Filtrar Vista Previa:</span>

        <button type="button" data-audit="sinFoto"
          class="px-2.5 py-1 rounded-md font-semibold border inline-flex items-center gap-1.5 transition ${
            act === "sinFoto"
              ? "bg-amber-600 text-white border-amber-700 shadow-2xs"
              : (sinFoto.length ? "bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100" : "bg-emerald-50 text-emerald-700 border-emerald-200")
          }">
          ${this.SVG.cameraOff}<span>Sin foto real: <b>${sinFoto.length}</b></span>
        </button>

        <button type="button" data-audit="sinPrecio"
          class="px-2.5 py-1 rounded-md font-semibold border inline-flex items-center gap-1.5 transition ${
            act === "sinPrecio"
              ? "bg-red-600 text-white border-red-700 shadow-2xs"
              : (sinPrecio.length ? "bg-red-50 text-red-800 border-red-300 hover:bg-red-100" : "bg-emerald-50 text-emerald-700 border-emerald-200")
          }">
          ${this.SVG.dollarAlert}<span>Sin precio ($0): <b>${sinPrecio.length}</b></span>
        </button>

        <button type="button" data-audit="incompletos"
          class="px-2.5 py-1 rounded-md font-semibold border inline-flex items-center gap-1.5 transition ${
            act === "incompletos"
              ? "bg-stone-800 text-white border-stone-900 shadow-2xs"
              : (incompletos.length ? "bg-stone-100 text-stone-800 border-stone-300 hover:bg-stone-200" : "bg-emerald-50 text-emerald-700 border-emerald-200")
          }">
          ${this.SVG.fileWarn}<span>Incompletos: <b>${incompletos.length}</b></span>
        </button>

        <button type="button" data-audit="ocultos"
          class="px-2.5 py-1 rounded-md font-semibold border inline-flex items-center gap-1.5 transition ${
            act === "ocultos"
              ? "bg-red-800 text-white border-red-900 shadow-2xs"
              : "bg-stone-50 text-stone-700 border-stone-300 hover:bg-stone-100"
          }">
          ${this.SVG.eyeOff}<span>Ocultos: <b>${ocultos.length}</b></span>
        </button>

        ${act ? `
          <button type="button" id="btn-limpiar-filtro-auditoria"
            class="px-2.5 py-1 rounded-md font-bold bg-stone-800 text-white hover:bg-black inline-flex items-center gap-1 transition">
            <span>× Quitar filtro (Esc)</span>
          </button>
        ` : ""}
      </div>
    `;

    barra.querySelectorAll("[data-audit]").forEach(btn => {
      btn.onclick = () => {
        const tipo = btn.getAttribute("data-audit");
        const lista = this.calcularAuditoria()[tipo] || [];
        if (this.filtroAuditoriaActivo === tipo) {
          this.quitarFiltroAuditoria();
        } else {
          if (!lista.length) return this.toast("No hay artículos en esta categoría.", "ok");
          this.activarFiltroAuditoria(tipo);
        }
      };
    });

    const btnLimpiar = document.getElementById("btn-limpiar-filtro-auditoria");
    if (btnLimpiar) {
      btnLimpiar.onclick = () => this.quitarFiltroAuditoria();
    }
  },

  // Cambiar el select "Mostrar" de la Vista Previa a "Todos" cuando se filtra auditoría para que no quede limitado a 20 filas
  forzarMostrarTodosEnPreview(activar) {
    const headerPreview = Array.from(document.querySelectorAll("div, header, section")).find(el =>
      el.children.length >= 2 && /VISTA PREVIA EN VIVO DEL CAT[ÁA]LOGO/i.test(el.textContent || "") && el.offsetHeight < 90
    );
    const selectMostrar = headerPreview?.querySelector("select");
    if (!selectMostrar) return;

    if (activar) {
      if (this.mostrarPrevioAntesDeFiltro === null) {
        this.mostrarPrevioAntesDeFiltro = selectMostrar.value;
      }
      const optTodos = Array.from(selectMostrar.options).find(o => /todos|all|9999|1000/i.test(o.textContent || o.value));
      if (optTodos && selectMostrar.value !== optTodos.value) {
        selectMostrar.value = optTodos.value;
        selectMostrar.dispatchEvent(new Event("change", { bubbles: true }));
      }
    } else if (this.mostrarPrevioAntesDeFiltro !== null) {
      selectMostrar.value = this.mostrarPrevioAntesDeFiltro;
      this.mostrarPrevioAntesDeFiltro = null;
      selectMostrar.dispatchEvent(new Event("change", { bubbles: true }));
    }
  },

  activarFiltroAuditoria(tipo) {
    this.filtroAuditoriaActivo = tipo;
    this.forzarMostrarTodosEnPreview(true);
    this.renderizarBarraAuditoria();
    setTimeout(() => this.aplicarFiltroEnVistaPrevia(true), 90);
  },

  quitarFiltroAuditoria() {
    this.filtroAuditoriaActivo = null;
    this.forzarMostrarTodosEnPreview(false);
    this.renderizarBarraAuditoria();
    setTimeout(() => this.aplicarFiltroEnVistaPrevia(false), 90);
  },

  aplicarFiltroEnVistaPrevia(hacerScroll = false) {
    const headerPreview = Array.from(document.querySelectorAll("div, header, section")).find(el =>
      el.children.length >= 2 && /VISTA PREVIA EN VIVO DEL CAT[ÁA]LOGO/i.test(el.textContent || "") && el.offsetHeight < 90
    );
    if (!headerPreview) return;

    const contenedorPreview = headerPreview.parentElement;
    const tabla = contenedorPreview?.querySelector("table");
    if (!tabla) return;

    const hojaBlanca = tabla.closest("div");
    if (hojaBlanca) {
      hojaBlanca.style.maxWidth = "100%";
      hojaBlanca.style.width = "100%";
    }

    const theadRow = tabla.querySelector("thead tr");
    if (theadRow && !theadRow.querySelector("th.col-admin-tags")) {
      const th = document.createElement("th");
      th.className = "col-admin-tags px-3 py-2.5 text-center text-xs font-bold uppercase tracking-wider text-white bg-[#2C2825] w-48";
      th.textContent = "Etiquetas / Estado";
      theadRow.appendChild(th);
    }

    const mapaProds = new Map();
    (App?.productos || []).forEach(p => {
      if (p && p.codigo) mapaProds.set(String(p.codigo).trim().toUpperCase(), p);
    });

    const act = this.filtroAuditoriaActivo;
    let codigosPermitidos = null;
    let listaAuditoria = [];
    if (act) {
      listaAuditoria = this.calcularAuditoria()[act] || [];
      codigosPermitidos = new Set(listaAuditoria.map(p => String(p.codigo || "").trim().toUpperCase()));
    }

    const tbody = tabla.querySelector("tbody");
    // Eliminar filas sintéticas previas si existen
    tbody?.querySelectorAll("tr.fila-sintetica-auditoria").forEach(tr => tr.remove());

    let visibles = 0;
    const codigosYaEnDom = new Set();
    const filas = Array.from(tabla.querySelectorAll("tbody tr"));

    filas.forEach(tr => {
      const tds = tr.querySelectorAll("td");
      if (tds.length <= 2) {
        tr.style.display = act ? "none" : "";
        return;
      }

      const cod = (tds[1]?.textContent || "").trim().toUpperCase();
      codigosYaEnDom.add(cod);
      const prod = mapaProds.get(cod);

      if (codigosPermitidos && !codigosPermitidos.has(cod)) {
        tr.style.display = "none";
        return;
      }

      tr.style.display = "";
      visibles++;

      let tdTags = tr.querySelector("td.col-admin-tags");
      if (!tdTags) {
        tdTags = document.createElement("td");
        tdTags.className = "col-admin-tags px-2.5 py-2 border-l border-stone-200 bg-stone-50/60 align-middle text-center";
        tr.appendChild(tdTags);
      }

      if (prod) {
        tdTags.innerHTML = this.renderizarBotonesEtiquetasFila(prod);
      }
    });

    // Si hay filtro activo y algunos artículos (como los Ocultos o sin stock) fueron excluidos por el renderizador base de la vista previa, inyectarlos al final de la tabla para poder editarlos/desocultarlos aquí mismo
    if (act && tbody && listaAuditoria.length > visibles) {
      const faltantes = listaAuditoria.filter(p => !codigosYaEnDom.has(String(p.codigo || "").trim().toUpperCase()));
      for (const prod of faltantes) {
        const tr = document.createElement("tr");
        tr.className = "fila-sintetica-auditoria border-b border-stone-200 bg-amber-50/25 hover:bg-stone-50";
        const stockTot = Number(prod.almacen_mcbo || 0) + Number(prod.almacen_ccs || 0) + Number(prod.almacen_gua || 0);
        const precioFmt = `$ ${this.obtenerPrecioBase(prod).toFixed(2)}`;
        tr.innerHTML = `
          <td class="px-3 py-3 text-center font-bold text-xs">${prod.marca || ""}</td>
          <td class="px-3 py-3 text-center font-bold text-xs">${prod.codigo || ""}</td>
          <td class="px-3 py-3 text-center"><span class="inline-block px-2 py-1 text-[10px] font-bold text-stone-400 border border-stone-200 rounded bg-white">SIN FOTO</span></td>
          <td class="px-3 py-3 text-xs text-stone-700">${prod.descripcion || "<span class='text-stone-400 italic'>Sin descripción</span>"}</td>
          <td class="px-3 py-3 text-center font-bold text-xs">${precioFmt}</td>
          <td class="px-3 py-3 text-center font-bold text-xs">${stockTot}</td>
          <td class="col-admin-tags px-2.5 py-2 border-l border-stone-200 bg-stone-50/60 align-middle text-center">
            ${this.renderizarBotonesEtiquetasFila(prod)}
          </td>
        `;
        tbody.appendChild(tr);
        visibles++;
      }
    }

    const badgeCount = headerPreview.querySelector("span.rounded-full, span[class*='bg-']");
    if (badgeCount && act) {
      badgeCount.textContent = `${visibles} filtrados`;
    }

    if (hacerScroll) {
      headerPreview.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  },

  renderizarBotonesEtiquetasFila(prod) {
    const pill = (campo, label, activo, clasesActivas) => `
      <button type="button"
        data-inline-tag="${campo}"
        data-codigo="${prod.codigo}"
        data-val="${activo ? "1" : "0"}"
        title="Clic para ${activo ? "desactivar" : "activar"} ${label}"
        class="px-2 py-1 rounded text-[10px] font-bold border transition cursor-pointer ${
          activo
            ? clasesActivas
            : "bg-white text-stone-400 border-stone-200 hover:border-stone-400 hover:text-stone-700"
        }">
        ${label}
      </button>`;

    return `
      <div class="grid grid-cols-2 gap-1 min-w-[140px]">
        ${pill("nuevo", "Nuevo", Boolean(prod.nuevo), "bg-emerald-100 text-emerald-800 border-emerald-300")}
        ${pill("reposicion", "Rep.", Boolean(prod.reposicion), "bg-blue-100 text-blue-800 border-blue-300")}
        ${pill("por_llegar", "Llegar", Boolean(prod.por_llegar), "bg-amber-100 text-amber-800 border-amber-300")}
        ${pill("ocultar_stock", "Ocultar", Boolean(prod.ocultar_stock), "bg-red-100 text-red-800 border-red-300")}
      </div>
    `;
  },

  mejorarVistaPreviaUI() {
    const headerPreview = Array.from(document.querySelectorAll("div, header, section")).find(el =>
      el.children.length >= 2 && /VISTA PREVIA EN VIVO DEL CAT[ÁA]LOGO/i.test(el.textContent || "") && el.offsetHeight < 90
    );
    if (!headerPreview || headerPreview.dataset.svgPreviewListo) return;
    headerPreview.dataset.svgPreviewListo = "1";

    const tituloSpan = Array.from(headerPreview.querySelectorAll("span, div, h2, h3")).find(el =>
      /VISTA PREVIA EN VIVO DEL CAT[ÁA]LOGO/i.test(el.textContent || "")
    );
    if (tituloSpan) {
      tituloSpan.innerHTML = tituloSpan.innerHTML.replace(/^[^\w<]*VISTA PREVIA/i, `<span class="inline-flex items-center gap-2">${this.SVG.eye}<span>VISTA PREVIA`) + "</span>";
    }
  },

  mejorarTablaGestorInventario() {
    const modal = document.getElementById("modal-inventario") ||
      Array.from(document.querySelectorAll("div")).find(d => d.offsetParent !== null && /GESTOR DE INVENTARIO TOTAL/i.test(d.textContent || ""));
    if (!modal) return;

    const headerModal = Array.from(modal.querySelectorAll("div, h2, h3")).find(el =>
      el.children.length <= 2 && /GESTOR DE INVENTARIO TOTAL/i.test(el.textContent || "")
    );
    if (headerModal && !headerModal.dataset.svgTitle) {
      headerModal.dataset.svgTitle = "1";
      headerModal.innerHTML = `<span class="inline-flex items-center gap-2">${this.SVG.box}<span>GESTOR DE INVENTARIO TOTAL</span></span>`;
    }

    const filas = modal.querySelectorAll("tbody tr");
    if (!filas.length) return;

    const mapaProds = new Map();
    (App?.productos || []).forEach(p => {
      if (p && p.codigo) mapaProds.set(String(p.codigo).trim().toUpperCase(), p);
    });

    filas.forEach(tr => {
      const tds = tr.querySelectorAll("td");
      if (tds.length < 8) return;

      const cod = (tds[2]?.textContent || "").trim().toUpperCase();
      const prod = mapaProds.get(cod);

      const tdEtiquetas = tds[6];
      if (prod && tdEtiquetas && tdEtiquetas.dataset.codigoRendered !== cod) {
        tdEtiquetas.dataset.codigoRendered = cod;
        tdEtiquetas.innerHTML = `
          <div class="flex flex-wrap items-center gap-1 min-w-[185px]">
            ${this.renderizarBotonesEtiquetasFila(prod).replace('grid grid-cols-2 gap-1 min-w-[140px]', 'flex flex-wrap items-center gap-1')}
          </div>
        `;
      }

      const tdAcciones = tds[tds.length - 1];
      if (tdAcciones && !tdAcciones.dataset.svgAcciones) {
        tdAcciones.dataset.svgAcciones = "1";
        tdAcciones.querySelectorAll("button").forEach(btn => {
          const txt = (btn.textContent || "").trim();
          if (/Editar/i.test(txt)) {
            btn.classList.add("inline-flex", "items-center", "gap-1");
            btn.innerHTML = `${this.SVG.edit}<span>Editar</span>`;
          } else if (btn.querySelector("svg") === null) {
            btn.classList.add("inline-flex", "items-center", "justify-center");
            btn.innerHTML = this.SVG.trash;
          }
        });
      }
    });
  },

    activarAtajoEscGlobal() {
    if (this._escEnlazado) return;
    this._escEnlazado = true;

    window.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" && e.keyCode !== 27) return;

      // 1. Si hay un input con foco dentro de un modal, quitarle el foco primero o cerrar igual
      if (document.activeElement && typeof document.activeElement.blur === "function") {
        document.activeElement.blur();
      }

      // 2. Detectar si el Gestor de Inventario Total está visible y cerrarlo directamente
      const modalInv = document.getElementById("modal-inventario") ||
        Array.from(document.querySelectorAll("div")).find(d =>
          d.offsetParent !== null &&
          getComputedStyle(d).position === "fixed" &&
          /GESTOR DE INVENTARIO TOTAL/i.test(d.textContent || "")
        );

      if (modalInv) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (window.InventarioUI && typeof window.InventarioUI.cerrar === "function") {
          window.InventarioUI.cerrar();
        }
        modalInv.classList.add("hidden");
        modalInv.style.display = "none";
        return;
      }

      // 3. Buscar cualquier otro modal fixed abierto (Editar producto, Marcas, Categorías, Odoo & Reglas, Atajos)
      const modalesFixed = Array.from(document.querySelectorAll("div, section, dialog")).filter(el => {
        if (el.offsetParent === null) return false;
        const st = getComputedStyle(el);
        return st.position === "fixed" && Number(st.zIndex || 0) >= 20 && el.id !== "trentuno-toast-container";
      });

      if (modalesFixed.length > 0) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const topModal = modalesFixed[modalesFixed.length - 1];
        const btnCerrar = Array.from(topModal.querySelectorAll("button")).find(b =>
          /Cerrar|Cancelar|^×$|^X$/i.test((b.textContent || "").trim())
        );
        if (btnCerrar) btnCerrar.click();
        topModal.classList.add("hidden");
        topModal.style.display = "none";
        return;
      }

      // 4. Si no hay modales abiertos pero hay un filtro de auditoría activo en la Vista Previa, limpiarlo
      if (this.filtroAuditoriaActivo) {
        e.preventDefault();
        this.quitarFiltroAuditoria();
        this.toast("Filtro de auditoría limpiado.", "ok", 1800);
      }
    }, true);
  },

  activarInlineEditInventario() {
    document.addEventListener("click", async (e) => {
      const badge = e.target.closest("[data-inline-tag]");
      if (!badge) return;
      e.stopPropagation();

      const codigo = badge.getAttribute("data-codigo");
      const campo = badge.getAttribute("data-inline-tag");
      const nuevoValor = !(badge.getAttribute("data-val") === "1");

      badge.style.opacity = "0.5";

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

        const td = badge.closest("td");
        if (td) delete td.dataset.codigoRendered;

        this.aplicarFiltroEnVistaPrevia(false);
        this.mejorarTablaGestorInventario();
        this.actualizarTodo();

        const nombresLegibles = {
          nuevo: "Nuevo",
          reposicion: "Reposición",
          por_llegar: "Por Llegar",
          ocultar_stock: "Oculto en catálogo"
        };
        this.toast(`${codigo}: ${nombresLegibles[campo] || campo} → ${nuevoValor ? "Activado" : "Desactivado"}`, "ok", 2200);
      } catch (err) {
        badge.style.opacity = "1";
        this.toast(`Error actualizando ${codigo}: ${err.message || err}`, "err");
      }
    });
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

  actualizarTodo() {
    this.renderizarCuadroInventarioAlmacenes();
    this.renderizarBarraAuditoria();
    this.mejorarVistaPreviaUI();
  },

  enlazarEventosFiltros() {
    if (this._filtrosEnlazados) return;
    this._filtrosEnlazados = true;

    const recalcular = () => setTimeout(() => {
      this.renderizarCuadroInventarioAlmacenes();
      this.aplicarFiltroEnVistaPrevia(false);
    }, 60);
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

    this.activarAtajoEscGlobal();
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (btn && /Gestionar Inventario Completo/i.test(btn.textContent || "")) {
        const m = document.getElementById("modal-inventario") ||
          Array.from(document.querySelectorAll("div")).find(d => getComputedStyle(d).position === "fixed" && /GESTOR DE INVENTARIO TOTAL/i.test(d.textContent || ""));
        if (m) {
          m.style.display = "";
          m.classList.remove("hidden");
        }
      }
    }, true);
    this.activarInlineEditInventario();
    this.enlazarEventosFiltros();

    setInterval(() => {
      this.aplicarFiltroEnVistaPrevia(false);
      this.mejorarTablaGestorInventario();
    }, 450);

    const esperarCarga = setInterval(() => {
      if (typeof App !== "undefined" && Array.isArray(App.productos) && App.productos.length > 0 && document.getElementById("panel-excel-admin")) {
        clearInterval(esperarCarga);
        App.productos.forEach(p => {
          if (p.marca) p.marca = String(p.marca).trim().replace(/\.(jpe?g|png|webp)$/i, "").toUpperCase();
          if (p.categoria) p.categoria = String(p.categoria).trim().replace(/\.(jpe?g|png|webp)$/i, "");
          if (p.subcategoria) p.subcategoria = String(p.subcategoria).trim().replace(/\.(jpe?g|png|webp)$/i, "");
        });
        this.actualizarTodo();
        this.aplicarFiltroEnVistaPrevia(false);
        this.prepararAutoVinculoFotos();

        setTimeout(() => this.renderizarBarraAuditoria(), 1500);
      }
    }, 300);
  }
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => window.AdminProSuite.iniciar());
} else {
  window.AdminProSuite.iniciar();
}

