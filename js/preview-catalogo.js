// Vista Previa en Vivo Unificada + Buscador Rápido para Exportación PDF
(function () {
  const getBucketUrl = () => {
    const url = (typeof SUPABASE_CONFIG !== "undefined" && SUPABASE_CONFIG.URL) || "https://swexkkkysjfsitkregyw.supabase.co";
    const bucket = (typeof SUPABASE_CONFIG !== "undefined" && SUPABASE_CONFIG.BUCKET_IMAGENES) || "IMAGENES";
    return `${url}/storage/v1/object/public/${bucket}`;
  };

  const construirFallbacks = (p) => {
    const base = getBucketUrl();
    const cod = String(p.codigo || "").trim();
    const raw = String(p.imagen || "").trim();
    const list = [];
    if (raw) {
      if (/^https?:\/\//i.test(raw)) list.push(raw);
      else {
        list.push(`${base}/${encodeURIComponent(raw)}`);
        const sinExt = raw.replace(/\.[^/.]+$/, "");
        ["jpg", "webp", "png", "JPG"].forEach(ext => {
          const u = `${base}/${encodeURIComponent(`${sinExt}.${ext}`)}`;
          if (!list.includes(u)) list.push(u);
        });
      }
    }
    if (cod) {
      ["jpg", "webp", "png", "JPG"].forEach(ext => {
        const u = `${base}/${encodeURIComponent(`${cod}.${ext}`)}`;
        if (!list.includes(u)) list.push(u);
      });
    }
    return list;
  };

  window._previewImgError = function (img) {
    try {
      const fbs = JSON.parse(img.dataset.fallbacks || "[]");
      const idx = Number(img.dataset.fbIdx || "0") + 1;
      if (idx < fbs.length) {
        img.dataset.fbIdx = String(idx);
        img.src = fbs[idx];
      } else {
        img.outerHTML = `<div class="w-12 h-12 mx-auto rounded border border-stone-200 bg-stone-50 text-[9px] font-bold text-stone-400 flex items-center justify-center">SIN FOTO</div>`;
      }
    } catch (_) {
      img.style.display = "none";
    }
  };

  function obtenerProductosBase() {
    if (typeof App !== "undefined" && Array.isArray(App.productos) && App.productos.length > 0) return App.productos;
    if (Array.isArray(window._productosPreviewCaptura) && window._productosPreviewCaptura.length > 0) return window._productosPreviewCaptura;
    return [];
  }

  function calcularStockProducto(p, mapProductos, visitados = new Set()) {
    if (p.es_compuesto && p.receta && !visitados.has(p.codigo)) {
      visitados.add(p.codigo);
      const partes = String(p.receta).split(",").map(s => s.trim()).filter(Boolean);
      if (partes.length > 0) {
        let minKits = Infinity;
        for (const par of partes) {
          const [codComp, cantStr] = par.split(":");
          const req = parseFloat(cantStr) || 1;
          const comp = mapProductos.get(String(codComp || "").trim().toUpperCase());
          if (!comp) return 0;
          const stkComp = calcularStockProducto(comp, mapProductos, new Set(visitados));
          minKits = Math.min(minKits, Math.floor(stkComp / req));
        }
        return minKits === Infinity ? 0 : Math.max(0, minKits);
      }
    }
    const usarMcbo = document.getElementById("alm-mcbo")?.checked ?? true;
    const usarCcs = document.getElementById("alm-ccs")?.checked ?? true;
    const usarGua = document.getElementById("alm-gua")?.checked ?? true;
    let total = 0;
    if (usarMcbo) total += Number(p.almacen_mcbo || 0);
    if (usarCcs) total += Number(p.almacen_ccs || 0);
    if (usarGua) total += Number(p.almacen_gua || 0);
    return total;
  }

  function obtenerProductosFiltradosVista() {
    const todos = obtenerProductosBase();
    if (!todos.length) return [];

    const mapProductos = new Map();
    todos.forEach(p => {
      if (p && p.codigo) mapProductos.set(String(p.codigo).trim().toUpperCase(), p);
    });

    const marcasSel = Array.from(document.getElementById("filtro-marca")?.selectedOptions || []).map(o => o.value);
    const catsSel = Array.from(document.getElementById("filtro-categoria")?.selectedOptions || []).map(o => o.value);
    const subcatSel = document.getElementById("filtro-subcategoria")?.value || "Todas";
    const soloNuevo = document.getElementById("flt-nuevo")?.checked || false;
    const soloRepo = document.getElementById("flt-reposicion")?.checked || false;
    const soloLlegar = document.getElementById("flt-llegar")?.checked || false;
    const omitirStock = document.getElementById("chk-sin-stock")?.checked || false;
    const qTexto = (document.getElementById("preview-buscar-input")?.value || "").trim().toLowerCase();

    return todos.filter(p => {
      if (!p || p.ocultar_stock) return false;

      const marcaLimpia = String(p.marca || "").replace(/\.[^/.]+$/, "").trim();
      if (marcasSel.length > 0 && !marcasSel.includes("Todas") && !marcasSel.includes(marcaLimpia) && !marcasSel.includes(p.marca)) {
        return false;
      }

      if (catsSel.length > 0 && !catsSel.includes("Todas") && !catsSel.includes(p.categoria)) {
        return false;
      }

      if (subcatSel && subcatSel !== "Todas" && p.subcategoria !== subcatSel) {
        return false;
      }

      if (soloNuevo && !p.nuevo) return false;
      if (soloRepo && !p.reposicion) return false;
      if (soloLlegar && !p.por_llegar) return false;

      if (!omitirStock) {
        const stock = calcularStockProducto(p, mapProductos);
        const tieneEtiqueta = Boolean(p.nuevo || p.reposicion || p.por_llegar); if (stock <= 0 && !tieneEtiqueta) return false;
      }

      if (qTexto) {
        const haystack = `${p.codigo || ""} ${marcaLimpia} ${p.categoria || ""} ${p.subcategoria || ""} ${p.descripcion || ""}`.toLowerCase();
        const palabras = qTexto.split(/\s+/).filter(Boolean);
        if (!palabras.every(w => haystack.includes(w))) return false;
      }

      return true;
    });
  }

  function asegurarSeccionVistaPrevia() {
    let sec = document.getElementById("seccion-preview-catalogo");
    if (!sec) {
      const main = document.querySelector("main");
      if (!main) return null;
      sec = document.createElement("section");
      sec.id = "seccion-preview-catalogo";
      sec.className = "bg-white rounded-xl border border-stone-200 shadow-2xs overflow-hidden";
      main.appendChild(sec);
    }

    if (!document.getElementById("preview-buscar-input")) {
      sec.innerHTML = `
        <div class="bg-[#3D3935] text-white px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <span class="text-xs font-bold uppercase tracking-wider">👁️ Vista Previa en Vivo del Catálogo</span>
            <span id="preview-contador-pill" class="bg-[#435B34] text-[#B3D2B5] text-xs font-bold px-2.5 py-0.5 rounded-full">0 productos</span>
          </div>

          <div class="flex flex-wrap items-center gap-2.5 flex-1 justify-end max-w-2xl">
            <div class="relative flex-1 min-w-[220px] max-w-md">
              <input type="text" id="preview-buscar-input" placeholder="Buscar código, palabra clave, medida, marca..."
                class="w-full bg-white text-[#3D3935] placeholder-stone-400 text-xs rounded-lg pl-3 pr-7 py-1.5 border border-stone-300 focus:outline-none focus:border-[#B3D2B5]">
              <button type="button" id="preview-buscar-limpiar" title="Limpiar búsqueda"
                class="hidden absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 font-bold text-xs">✕</button>
            </div>

            <div class="flex items-center gap-1.5">
              <label for="preview-limite-select" class="text-xs text-stone-300">Mostrar</label>
              <select id="preview-limite-select" class="bg-[#2b2825] text-white border border-stone-500 rounded-lg px-2.5 py-1.5 text-xs font-semibold focus:outline-none">
                <option value="20" selected>20 productos</option>
                <option value="50">50 productos</option>
                <option value="100">100 productos</option>
                <option value="todos">Todos</option>
              </select>
            </div>
          </div>
        </div>

        <div id="preview-hoja-contenedor" class="p-4 sm:p-6 bg-stone-100/70 overflow-x-auto">
          <div id="preview-hoja-blanca" class="max-w-5xl mx-auto bg-white shadow-md border border-stone-200 p-5 sm:p-7"></div>
        </div>
      `;

      const inp = document.getElementById("preview-buscar-input");
      const btnClear = document.getElementById("preview-buscar-limpiar");
      let debounceTimer = null;

      inp.addEventListener("input", () => {
        btnClear.classList.toggle("hidden", inp.value.trim() === "");
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(renderizarVistaPrevia, 120);
      });

      btnClear.addEventListener("click", () => {
        inp.value = "";
        btnClear.classList.add("hidden");
        renderizarVistaPrevia();
        inp.focus();
      });

      document.getElementById("preview-limite-select").addEventListener("change", renderizarVistaPrevia);
    }
    return sec;
  }

  function renderizarVistaPrevia() {
    const sec = asegurarSeccionVistaPrevia();
    if (!sec) return;

    const filtrados = obtenerProductosFiltradosVista();
    const pill = document.getElementById("preview-contador-pill");
    if (pill) pill.textContent = `${filtrados.length} producto${filtrados.length === 1 ? "" : "s"}`;

    const limiteVal = document.getElementById("preview-limite-select")?.value || "20";
    const visibles = limiteVal === "todos" ? filtrados : filtrados.slice(0, Number(limiteVal));

    const listaPrecio = document.getElementById("select-precio")?.value || "General";
    const cols = {
      marca: document.getElementById("col-marca")?.checked ?? true,
      codigo: document.getElementById("col-codigo")?.checked ?? true,
      imagen: document.getElementById("col-imagen")?.checked ?? true,
      desc: document.getElementById("col-desc")?.checked ?? true,
      precio: document.getElementById("col-precio")?.checked ?? true,
      cant: document.getElementById("col-cant")?.checked ?? true,
    };

    const hoja = document.getElementById("preview-hoja-blanca");
    if (!hoja) return;

    if (visibles.length === 0) {
      hoja.innerHTML = `
        <div class="bg-[#3D441E] text-white px-5 py-3.5 flex justify-between items-center mb-4">
          <span class="font-bold tracking-wider text-base">LISTA DE PRODUCTOS</span>
          <span class="font-bold tracking-widest text-sm">TRENTUNO</span>
        </div>
        <div class="py-12 text-center text-xs text-stone-500">
          No hay productos que coincidan con los filtros o palabra clave actuales.
        </div>
      `;
      return;
    }

    // Ordenar primero por Categoría, luego por Subcategoría y finalmente por Código
    const ordenados = [...visibles].sort((a, b) => {
      const catA = String(a.categoria || "GENERAL").localeCompare(String(b.categoria || "GENERAL"), "es");
      if (catA !== 0) return catA;
      const subA = String(a.subcategoria || "").localeCompare(String(b.subcategoria || ""), "es");
      if (subA !== 0) return subA;
      return String(a.codigo || "").localeCompare(String(b.codigo || ""), "es");
    });

    // Agrupar únicamente por Categoría
    const grupos = new Map();
    ordenados.forEach(p => {
      const cat = String(p.categoria || "GENERAL").toUpperCase();
      if (!grupos.has(cat)) grupos.set(cat, []);
      grupos.get(cat).push(p);
    });

    const ths = [
      cols.marca ? `<th class="py-2 px-2 text-center w-24">Marca</th>` : "",
      cols.codigo ? `<th class="py-2 px-2 text-center w-28">Código</th>` : "",
      cols.imagen ? `<th class="py-2 px-2 text-center w-28">Imagen</th>` : "",
      cols.desc ? `<th class="py-2 px-3 text-left">Descripción</th>` : "",
      cols.precio ? `<th class="py-2 px-2 text-center w-24">Precio</th>` : "",
      cols.cant ? `<th class="py-2 px-2 text-center w-20">Cantidad</th>` : "",
    ].join("");

    const colSpan = [cols.marca, cols.codigo, cols.imagen, cols.desc, cols.precio, cols.cant].filter(Boolean).length || 1;

    let filasHtml = "";
    grupos.forEach((items, tituloGrupo) => {
      filasHtml += `
        <tr>
          <td colspan="${colSpan}" class="bg-[#1F2421] text-white text-[11px] font-bold uppercase tracking-wider px-3 py-1.5">
            ${tituloGrupo}
          </td>
        </tr>
      `;

      items.forEach(p => {
        const marcaLimpia = String(p.marca || "").replace(/\.[^/.]+$/, "").trim();
        const precioNum = listaPrecio === "SF" ? Number(p.sf || 0) :
                          listaPrecio === "Fermaca" ? Number(p.fermaca || 0) :
                          Number(p.general || 0);

        const fbs = construirFallbacks(p);
        const fbJson = JSON.stringify(fbs).replace(/"/g, "&quot;");

        let badgeHtml = "";
        if (p.nuevo) badgeHtml = `<span class="inline-block bg-[#0284c7] text-white text-[9px] font-bold px-1.5 py-0.5 rounded mb-1">NUEVO</span>`;
        else if (p.reposicion) badgeHtml = `<span class="inline-block bg-[#3D441E] text-white text-[9px] font-bold px-1.5 py-0.5 rounded mb-1">REPOSICIÓN</span>`;
        else if (p.por_llegar) badgeHtml = `<span class="inline-block bg-amber-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded mb-1">POR LLEGAR</span>`;

        const descHtml = String(p.descripcion || "")
          .split(/\r?\n/)
          .map(l => l.trim())
          .filter(Boolean)
          .join("<br>");

        filasHtml += `
          <tr class="border-b border-stone-300 text-xs hover:bg-stone-50/80 transition-colors">
            ${cols.marca ? `<td class="p-2.5 text-center font-extrabold text-[#3D3935] border-r border-stone-200">${marcaLimpia}</td>` : ""}
            ${cols.codigo ? `<td class="p-2.5 text-center font-bold text-[#3D3935] border-r border-stone-200 whitespace-nowrap">${p.codigo}</td>` : ""}
            ${cols.imagen ? `
              <td class="p-2 text-center border-r border-stone-200 align-top">
                <div class="text-left">${badgeHtml}</div>
                <img src="${fbs[0] || ""}" loading="lazy" data-fb-idx="0" data-fallbacks="${fbJson}"
                     onerror="window._previewImgError(this)"
                     class="w-16 h-16 object-contain mx-auto">
              </td>` : ""}
            ${cols.desc ? `<td class="p-2.5 text-[11px] leading-snug text-[#3D3935] border-r border-stone-200">${descHtml}</td>` : ""}
            ${cols.precio ? `<td class="p-2.5 text-center font-bold text-[#3D3935] border-r border-stone-200 whitespace-nowrap">$ ${precioNum.toFixed(2)}</td>` : ""}
            ${cols.cant ? `<td class="p-2.5 text-center font-bold text-[#3D3935]">${p.cantidad || 1}</td>` : ""}
          </tr>
        `;
      });
    });

    const notaLimite = filtrados.length > visibles.length
      ? `<div class="mt-3 text-center text-[11px] text-stone-500">Mostrando ${visibles.length} de ${filtrados.length} productos filtrados. Cambia <b>Mostrar → Todos</b> arriba para ver la lista completa o pulsa <b>Generar Catálogo PDF</b> para exportar los ${filtrados.length}.</div>`
      : "";

    hoja.innerHTML = `
      <div class="bg-[#3D441E] text-white px-5 py-3.5 flex justify-between items-center mb-3">
        <span class="font-bold tracking-wider text-base">LISTA DE PRODUCTOS</span>
        <span class="font-bold tracking-widest text-sm">TRENTUNO</span>
      </div>
      <table class="w-full border-collapse border border-stone-300">
        <thead class="bg-[#1F2421] text-white text-[11px]">
          <tr>${ths}</tr>
        </thead>
        <tbody>${filasHtml}</tbody>
      </table>
      ${notaLimite}
    `;
  }

  // Enlazar también la búsqueda por palabra clave al generador de PDF
  function parchearPDFGeneratorConBusqueda() {
    if (typeof PDFGenerator === "undefined" || !PDFGenerator.filtrarYAgrupar || PDFGenerator._busquedaConectada) return;
    const origFiltrar = PDFGenerator.filtrarYAgrupar.bind(PDFGenerator);
    PDFGenerator.filtrarYAgrupar = function (productos, opciones) {
      const qTexto = (document.getElementById("preview-buscar-input")?.value || "").trim().toLowerCase();
      let base = productos || [];
      if (qTexto) {
        const palabras = qTexto.split(/\s+/).filter(Boolean);
        base = base.filter(p => {
          const marcaLimpia = String(p.marca || "").replace(/\.[^/.]+$/, "").trim();
          const haystack = `${p.codigo || ""} ${marcaLimpia} ${p.categoria || ""} ${p.subcategoria || ""} ${p.descripcion || ""}`.toLowerCase();
          return palabras.every(w => haystack.includes(w));
        });
      }
      return origFiltrar(base, opciones);
    };
    PDFGenerator._busquedaConectada = true;
  }

  // Escuchar cambios en cualquier filtro superior
  const idsFiltros = [
    "filtro-marca", "filtro-categoria", "filtro-subcategoria", "select-precio",
    "flt-nuevo", "flt-reposicion", "flt-llegar",
    "alm-mcbo", "alm-ccs", "alm-gua", "chk-sin-stock",
    "col-marca", "col-codigo", "col-imagen", "col-desc", "col-precio", "col-cant"
  ];

  function iniciarVistaPrevia() {
    asegurarSeccionVistaPrevia();
    parchearPDFGeneratorConBusqueda();

    idsFiltros.forEach(id => {
      const el = document.getElementById(id);
      if (el && !el.dataset.previewBound) {
        el.addEventListener("change", renderizarVistaPrevia);
        el.dataset.previewBound = "1";
      }
    });

    renderizarVistaPrevia();
  }

  window.addEventListener("trentuno:productos-listos", renderizarVistaPrevia);
  window.renderizarVistaPreviaCatalogo = renderizarVistaPrevia;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(iniciarVistaPrevia, 300));
  } else {
    setTimeout(iniciarVistaPrevia, 300);
  }
  setTimeout(iniciarVistaPrevia, 1100);
})();



