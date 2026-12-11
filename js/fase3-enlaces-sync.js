// Fase 3: Enlaces dinámicos compartibles (?almacen=...&tarifa=...&precios=0) y sincronización manual Odoo
(function () {
  const URL_BASE = (typeof SUPABASE_CONFIG !== "undefined" && SUPABASE_CONFIG.URL) || "https://swexkkkjysfitkregyw.supabase.co";
  const ANON_KEY = (typeof SUPABASE_CONFIG !== "undefined" && SUPABASE_CONFIG.ANON_KEY) || "";

  const params = new URLSearchParams(window.location.search);
  window.CONFIG_VISTA_CATALOGO = {
    almacen: (params.get("almacen") || "mcbo").toLowerCase(), // 'mcbo' | 'ccs' | 'gua' | 'todos'
    tarifa: (params.get("tarifa") || "general").toLowerCase(), // 'general' | 'sf' | 'fermaca'
    ocultarPrecios: params.get("precios") === "0",
    modoAdmin: params.get("admin") === "1",
  };

  window.resolverStockYPrecio = function (producto) {
    const cfg = window.CONFIG_VISTA_CATALOGO;
    const stock =
      cfg.almacen === "ccs" ? Number(producto.almacen_ccs || 0) :
      cfg.almacen === "gua" ? Number(producto.almacen_gua || 0) :
      cfg.almacen === "todos" ? Number(producto.cantidad || 0) :
      Number(producto.almacen_mcbo || 0);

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
    const textoOriginal = boton ? boton.textContent : "";
    if (boton) {
      boton.disabled = true;
      boton.textContent = "Sincronizando con Odoo...";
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
      if (!data.ok) throw new Error(data.error || "Error al sincronizar con Odoo");

      if (typeof cargarProductos === "function") await cargarProductos();
      else if (typeof initApp === "function") await initApp();
      else location.reload();

      alert(`Sincronización lista: ${data.actualizados} productos actualizados desde Odoo.`);
    } catch (err) {
      alert("No se pudo sincronizar: " + err.message);
    } finally {
      if (boton) {
        boton.disabled = false;
        boton.textContent = textoOriginal;
      }
    }
  };
})();
