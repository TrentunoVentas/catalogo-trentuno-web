// Fase 3: Sincronización en Vivo con Edge Function sync-odoo, Enlaces Compartibles y Estado Real
(function () {
  const URL_BASE = (typeof SUPABASE_CONFIG !== "undefined" && SUPABASE_CONFIG.URL) || "https://swexkkkjysfitkregyw.supabase.co";
  const ANON_KEY = (typeof SUPABASE_CONFIG !== "undefined" && SUPABASE_CONFIG.ANON_KEY) || "sb_publishable_GwIKu20Vwze4IEZ1TqmOzA_0ZAVmLPu";

  const params = new URLSearchParams(window.location.search);
  window.CONFIG_VISTA_CATALOGO = {
    almacen: (params.get("almacen") || "").toLowerCase(),
    tarifa: (params.get("tarifa") || "").toLowerCase(),
    ocultarPrecios: params.get("precios") === "0",
    modoCliente: params.get("vista") === "cliente",
  };

  window.resolverStockYPrecio = function (producto) {
    const cfg = window.CONFIG_VISTA_CATALOGO;
    const stock =
      cfg.almacen === "ccs" ? Number(producto.almacen_ccs || 0) :
      cfg.almacen === "gua" ? Number(producto.almacen_gua || 0) :
      cfg.almacen === "mcbo" ? Number(producto.almacen_mcbo || 0) :
      Number(producto.cantidad || (Number(producto.almacen_mcbo || 0) + Number(producto.almacen_ccs || 0) + Number(producto.almacen_gua || 0)));

    const precio =
      cfg.tarifa === "sf" ? Number(producto.sf || 0) :
      cfg.tarifa === "fermaca" ? Number(producto.fermaca || 0) :
      Number(producto.general || 0);

    return {
      stock_activo: producto.ocultar_stock ? null : stock,
      precio_activo: cfg.ocultarPrecios ? null : precio,
    };
  };

  window.sincronizarOdooManual = async function (boton) {
    const btn = boton || document.getElementById("btn-sync-odoo-vivo");
    const htmlOriginal = btn ? btn.innerHTML : "";
    if (btn) {
      btn.disabled = true;
      btn.style.opacity = "0.75";
      btn.innerHTML = `<span>⏳ Sincronizando Odoo...</span>`;
    }

    if (typeof App !== "undefined" && typeof App.setEstado === "function") {
      App.setEstado("Conectando con Odoo ERP en vivo...", "text-[#F1C1AA]");
    }

    try {
      const res = await fetch(`${URL_BASE}/functions/v1/sync-odoo`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${ANON_KEY}`,
        },
        body: JSON.stringify({}),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
      } else { try { indexedDB.deleteDatabase('TrentunoCatalogoCacheDB'); } catch (_) {} } if (!res.ok || !data.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      if (typeof App !== "undefined" && typeof App.cargarDatosNube === "function") {
        await App.cargarDatosNube();
      }
      window.dispatchEvent(new Event("trentuno:productos-listos"));
      actualizarIndicadorUltimaSync();

      const msg = `Odoo sincronizado (${data.actualizados} productos actualizados)`;
      if (typeof App !== "undefined" && typeof App.setEstado === "function") {
        App.setEstado(msg, "text-[#B3D2B5]");
      }
      alert(`✅ Sincronización completada\n• Revisados en Odoo: ${data.revisados_odoo}\n• Actualizados en catálogo: ${data.actualizados}`);
    } catch (err) {
      console.error("Error sync-odoo:", err);
      if (typeof App !== "undefined" && typeof App.setEstado === "function") {
        App.setEstado("Error sincronizando con Odoo", "text-[#BC5E58]");
      }
      alert("❌ No se pudo sincronizar con Odoo: " + err.message);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.style.opacity = "1";
        btn.innerHTML = htmlOriginal;
      }
    }
  };

  function actualizarIndicadorUltimaSync() {
    const prods = (typeof App !== "undefined" && Array.isArray(App.productos)) ? App.productos : [];
    const fechas = prods
      .map(p => p && p.updated_at ? Date.parse(p.updated_at) : 0)
      .filter(ts => !isNaN(ts) && ts > 0);
    if (!fechas.length) return;

    const maxTs = Math.max(...fechas);
    const fechaTxt = new Date(maxTs).toLocaleString("es-VE", {
      day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"
    });
    const badge = document.getElementById("badge-ultima-sync-odoo");
    if (badge) badge.textContent = `Odoo: ${fechaTxt}`;
  }

  function aplicarParametrosUrlAUI() {
    const cfg = window.CONFIG_VISTA_CATALOGO;
    if (cfg.almacen && ["mcbo", "ccs", "gua"].includes(cfg.almacen)) {
      const m = document.getElementById("alm-mcbo");
      const c = document.getElementById("alm-ccs");
      const g = document.getElementById("alm-gua");
      if (m && c && g) {
        m.checked = cfg.almacen === "mcbo";
        c.checked = cfg.almacen === "ccs";
        g.checked = cfg.almacen === "gua";
      }
    }
    if (cfg.tarifa) {
      const selPrecio = document.getElementById("select-precio");
      if (selPrecio) {
        if (cfg.tarifa === "sf") selPrecio.value = "SF";
        else if (cfg.tarifa === "fermaca") selPrecio.value = "Fermaca";
        else selPrecio.value = "General";
      }
    }
    if (cfg.ocultarPrecios) {
      const colPrecio = document.getElementById("col-precio");
      if (colPrecio) colPrecio.checked = false;
    }
  }

  function inyectarControlesFase3() {
    aplicarParametrosUrlAUI();
    actualizarIndicadorUltimaSync();

    if (document.getElementById("btn-sync-odoo-vivo")) return;

    const btnAncla = document.getElementById("btn-fase2-odoo-reglas") ||
                     document.getElementById("btn-abrir-inventario");
    if (!btnAncla || !btnAncla.parentNode) return;

    const wrap = document.createElement("div");
    wrap.style.cssText = "display:inline-flex; align-items:center; gap:8px; flex-wrap:wrap;";
    wrap.innerHTML = `
      <button id="btn-sync-odoo-vivo" type="button" title="Actualizar stock (Mcbo/Ccs/Gua) y precios desde Odoo ahora"
        style="background:#3D441E; color:#ffffff; border:1px solid #B3D2B5; border-radius:8px; padding:7px 12px; font-size:12px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:6px; white-space:nowrap;">
        <span>🔄 Sync Odoo Vivo</span>
      </button>
      <button id="btn-copiar-enlace-vista" type="button" title="Copiar enlace con los filtros de almacén y tarifa actuales"
        style="background:#ffffff; color:#3D3935; border:1px solid #d6d3d1; border-radius:8px; padding:7px 11px; font-size:12px; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; gap:5px; white-space:nowrap;">
        <span>🔗 Copiar Enlace</span>
      </button>
      <span id="badge-ultima-sync-odoo" style="font-size:11px; color:#57534e; font-weight:600;"></span>
    `;

    btnAncla.parentNode.insertBefore(wrap, btnAncla.nextSibling);

    document.getElementById("btn-sync-odoo-vivo").addEventListener("click", function () {
      window.sincronizarOdooManual(this);
    });

    document.getElementById("btn-copiar-enlace-vista").addEventListener("click", async function () {
      const m = document.getElementById("alm-mcbo")?.checked;
      const c = document.getElementById("alm-ccs")?.checked;
      const g = document.getElementById("alm-gua")?.checked;
      const tarifa = (document.getElementById("select-precio")?.value || "General").toLowerCase();
      const sinPrecio = document.getElementById("col-precio") && !document.getElementById("col-precio").checked;

      const u = new URL(window.location.origin + window.location.pathname);
      if (m && !c && !g) u.searchParams.set("almacen", "mcbo");
      else if (c && !m && !g) u.searchParams.set("almacen", "ccs");
      else if (g && !m && !c) u.searchParams.set("almacen", "gua");
      u.searchParams.set("tarifa", tarifa);
      if (sinPrecio) u.searchParams.set("precios", "0");

      try {
        await navigator.clipboard.writeText(u.toString());
        const orig = this.innerHTML;
        this.innerHTML = `<span>✅ ¡Enlace copiado!</span>`;
        setTimeout(() => { this.innerHTML = orig; }, 2200);
      } catch (_) {
        prompt("Copia este enlace personalizado:", u.toString());
      }
    });

    actualizarIndicadorUltimaSync();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", inyectarControlesFase3);
  } else {
    inyectarControlesFase3();
  }
  setTimeout(inyectarControlesFase3, 600);
  setTimeout(inyectarControlesFase3, 1500);
})();

