// Suite Administrativa Integral: Auditoría, Reporte Interno, Auto-vínculo Fotos, Inline Edit y Toasts
window.AdminProSuite = {
  // 1. Sistema de Toasts no invasivos (reemplaza alert() nativo)
  toast(mensaje, tipo = "ok", duracion = 3800) {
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
    const iconos = { ok: "✅", warn: "⚠️", err: "❌" };

    const item = document.createElement("div");
    item.className = `pointer-events-auto border-l-4 rounded-lg shadow-xl px-4 py-3 text-xs font-medium leading-relaxed transition-all duration-200 ${estilos[tipo] || estilos.ok}`;
    item.innerHTML = `<div class="flex items-start gap-2"><span>${iconos[tipo] || "ℹ️"}</span><div class="whitespace-pre-line">${mensaje}</div></div>`;
    cont.appendChild(item);

    setTimeout(() => {
      item.style.opacity = "0";
      item.style.transform = "translateY(6px)";
      setTimeout(() => item.remove(), 220);
    }, duracion);
  },

  // 2. Auditoría automática de salud del catálogo
  calcularAuditoria() {
    const productos = (typeof App !== "undefined" && Array.isArray(App.productos)) ? App.productos : [];
    const sinFoto = [];
    const sinPrecio = [];
    const incompletos = [];

    for (const p of productos) {
      const stockTotal = Number(p.almacen_mcbo || 0) + Number(p.almacen_ccs || 0) + Number(p.almacen_gua || 0);
      const tieneImg = Boolean(String(p.imagen || "").trim());
      const precioGen = Number(p.general || 0);
      const desc = String(p.descripcion || "").trim();
      const subcat = String(p.subcategoria || "").trim();

      if (stockTotal > 0 && !tieneImg) sinFoto.push(p);
      if (stockTotal > 0 && precioGen <= 0) sinPrecio.push(p);
      if (!desc || !subcat) incompletos.push(p);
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
        <span class="font-bold text-stone-500 uppercase tracking-wider text-[11px]">Auditoría en vivo:</span>
        <button type="button" data-audit="sinFoto"
          class="px-2.5 py-1 rounded-md font-semibold border transition ${sinFoto.length ? "bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100" : "bg-emerald-50 text-emerald-700 border-emerald-200"}">
          📷 Sin foto (con stock): <b>${sinFoto.length}</b>
        </button>
        <button type="button" data-audit="sinPrecio"
          class="px-2.5 py-1 rounded-md font-semibold border transition ${sinPrecio.length ? "bg-red-50 text-red-800 border-red-300 hover:bg-red-100" : "bg-emerald-50 text-emerald-700 border-emerald-200"}">
          💲 Sin precio General (con stock): <b>${sinPrecio.length}</b>
        </button>
        <button type="button" data-audit="incompletos"
          class="px-2.5 py-1 rounded-md font-semibold border transition ${incompletos.length ? "bg-stone-100 text-stone-800 border-stone-300 hover:bg-stone-200" : "bg-emerald-50 text-emerald-700 border-emerald-200"}">
          📝 Sin descripción/subcat.: <b>${incompletos.length}</b>
        </button>
      </div>

      <button type="button" id="btn-export-reporte-interno"
        class="bg-stone-800 hover:bg-black text-white text-xs font-bold px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5">
        📊 Reporte Existencias y 3 Tarifas (.xlsx)
      </button>
    `;

    barra.querySelectorAll("[data-audit]").forEach(btn => {
      btn.onclick = () => {
        const tipo = btn.getAttribute("data-audit");
        const lista = this.calcularAuditoria()[tipo] || [];
        if (!lista.length) {
          return this.toast("¡Todo al día! No hay artículos pendientes en esta categoría.", "ok");
        }
        this.abrirGestorConFiltroEspecial(lista, tipo);
      };
    });

    document.getElementById("btn-export-reporte-interno").onclick = () => this.exportarReporteInterno();
  },

  abrirGestorConFiltroEspecial(listaFiltrada, etiqueta) {
    const titulos = {
      sinFoto: "AUDITORÍA: PRODUCTOS CON STOCK SIN FOTO",
      sinPrecio: "AUDITORÍA: PRODUCTOS CON STOCK EN $0.00",
      incompletos: "AUDITORÍA: PRODUCTOS SIN DESCRIPCIÓN O SUBCATEGORÍA"
    };
    const codigosSet = new Set(listaFiltrada.map(p => String(p.codigo || "").toUpperCase()));

    // Abrir el modal de InventarioUI si existe
    const btnGestor = Array.from(document.querySelectorAll("button")).find(b => /Gestionar Inventario Completo/i.test(b.textContent || ""));
    if (btnGestor) btnGestor.click();

    setTimeout(() => {
      if (window.InventarioUI && Array.isArray(App?.productos)) {
        const original = App.productos;
        const subconjunto = original.filter(p => codigosSet.has(String(p.codigo || "").toUpperCase()));
        // Filtrar temporalmente en la vista del gestor
        const buscador = document.querySelector("#modal-inventario input[type='text'], #modal-inventario input[type='search']");
        if (buscador) {
          buscador.value = "";
          buscador.placeholder = `${titulos[etiqueta] || "Auditoría"} (${subconjunto.length} artículos)...`;
        }
        if (typeof window.InventarioUI.renderizarTabla === "function") {
          window.InventarioUI.productosFiltrados = subconjunto;
          window.InventarioUI.renderizarTabla();
        }
        this.toast(`Mostrando ${subconjunto.length} artículos en ${titulos[etiqueta]}`, "warn");
      }
    }, 150);
  },

  // 3. Reporte Administrativo Interno de Existencias por Almacén y 3 Tarifas
  async exportarReporteInterno() {
    if (window.ExcelMaestroAdmin) {
      const ok = await window.ExcelMaestroAdmin.asegurarSheetJS();
      if (!ok) return this.toast("No se pudo cargar SheetJS para exportar.", "err");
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
          Tiene_Foto: String(p.imagen || "").trim() ? "SI" : "NO",
          Archivo_Foto: String(p.imagen || "").trim()
        };
      });

    const ws = XLSX.utils.json_to_sheet(filas);
    ws["!cols"] = [
      { wch: 16 }, { wch: 13 }, { wch: 20 }, { wch: 24 }, { wch: 45 },
      { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 13 },
      { wch: 16 }, { wch: 15 }, { wch: 17 }, { wch: 8 }, { wch: 11 },
      { wch: 11 }, { wch: 9 }, { wch: 11 }, { wch: 18 }
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Inventario_Tarifas");
    const fecha = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `TRENTUNO_Reporte_Existencias_Tarifas_${fecha}.xlsx`);
    this.toast(`Reporte interno exportado (${filas.length} productos).`, "ok");
  },

  // 4. Auto-vinculación y optimización al subir fotos masivas
  prepararAutoVinculoFotos() {
    const inputFotos = document.getElementById("input-subir-fotos") ||
      Array.from(document.querySelectorAll("input[type='file']")).find(i => (i.accept || "").includes("image"));
    if (!inputFotos || inputFotos.dataset.autoVinculoListo) return;
    inputFotos.dataset.autoVinculoListo = "1";

    inputFotos.addEventListener("change", async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;

      // Esperar brevemente a que el manejador de subida original procese y luego asegurar el vínculo en BD
      setTimeout(async () => {
        try {
          const headers = {
            "apikey": SUPABASE_CONFIG.ANON_KEY,
            "Authorization": `Bearer ${SUPABASE_CONFIG.ANON_KEY}`,
            "Content-Type": "application/json",
            "Prefer": "return=minimal"
          };

          const productos = (typeof App !== "undefined" && Array.isArray(App.productos)) ? App.productos : [];
          const mapaCodigos = new Map();
          productos.forEach(p => {
            if (p && p.codigo) mapaCodigos.set(String(p.codigo).trim().toUpperCase(), p);
          });

          let vinculados = 0;
          for (const file of files) {
            const nombreArchivo = file.name.trim();
            const baseSinExt = nombreArchivo.replace(/\.[^/.]+$/, "").trim().toUpperCase();
            const prod = mapaCodigos.get(baseSinExt);

            if (prod && String(prod.imagen || "").trim() !== nombreArchivo) {
              const res = await fetch(`${SUPABASE_CONFIG.URL}/rest/v1/productos?codigo=eq.${encodeURIComponent(prod.codigo)}`, {
                method: "PATCH",
                headers,
                body: JSON.stringify({ imagen: nombreArchivo })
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
            this.renderizarBarraAuditoria();
            this.toast(`${vinculados} foto(s) vinculadas automáticamente a sus productos.`, "ok");
          }
        } catch (err) {
          console.warn("Auto-vínculo de fotos:", err);
        }
      }, 2200);
    });
  },

  // 5. Edición Rápida en Línea (Toggles directos en la tabla del Gestor de Inventario)
  activarInlineEditInventario() {
    document.addEventListener("click", async (e) => {
      const badge = e.target.closest("[data-inline-tag]");
      if (!badge) return;
      e.stopPropagation();

      const codigo = badge.getAttribute("data-codigo");
      const campo = badge.getAttribute("data-inline-tag");
      const valorActual = badge.getAttribute("data-val") === "1";
      const nuevoValor = !valorActual;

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

        if (window.InventarioUI && typeof window.InventarioUI.renderizarTabla === "function") {
          window.InventarioUI.renderizarTabla();
        }
        if (typeof window.renderizarVistaPreviaCatalogo === "function") {
          window.renderizarVistaPreviaCatalogo();
        }
        this.renderizarBarraAuditoria();
        this.toast(`${codigo}: ${campo.replace("_", " ")} → ${nuevoValor ? "Activado" : "Desactivado"}`, "ok", 2200);
      } catch (err) {
        this.toast(`Error actualizando ${codigo}: ${err.message || err}`, "err");
      }
    });
  },

  iniciar() {
    // Reemplazar alert() nativo por Toast elegante
    const alertNativo = window.alert.bind(window);
    window.alert = (msg) => {
      const texto = String(msg ?? "");
      if (!texto) return;
      const esError = /error|no se pudo|fall[oó]|inv[aá]lid/i.test(texto);
      const esAviso = /sin cambios|vac[ií]o|pendiente|aviso/i.test(texto);
      this.toast(texto, esError ? "err" : (esAviso ? "warn" : "ok"), 4500);
    };
    window._alertNativo = alertNativo;

    this.activarInlineEditInventario();

    // Esperar a que carguen App.productos y ExcelMaestroAdmin
    const esperarCarga = setInterval(() => {
      if (typeof App !== "undefined" && Array.isArray(App.productos) && App.productos.length > 0 && document.getElementById("panel-excel-admin")) {
        clearInterval(esperarCarga);
        this.renderizarBarraAuditoria();
        this.prepararAutoVinculoFotos();
      }
    }, 350);
  }
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => window.AdminProSuite.iniciar());
} else {
  window.AdminProSuite.iniciar();
}
