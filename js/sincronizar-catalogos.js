// Sincronizador bidireccional de Marcas, Categorías y Subcategorías (v1)
// Conecta tablas maestras, Configuración/Exportación PDF y el modal Editar/Crear Producto
(function () {
    const SUPA_URL = "https://swexkkkysjfsitkregyw.supabase.co";
    const SUPA_KEY = "sb_publishable_GwIKu20Vwze4IEZ1TqmOzA_0ZAVmLPu";

    const cacheCatalogos = {
        marcas: [],
        categorias: [],
        subcategoriasPorCat: new Map(),
        todasSubcategorias: []
    };

    const obtenerProductos = () => {
        if (Array.isArray(window._productosPreviewCaptura) && window._productosPreviewCaptura.length > 0) return window._productosPreviewCaptura;
        if (Array.isArray(window.productosGlobal) && window.productosGlobal.length > 0) return window.productosGlobal;
        if (Array.isArray(window.allProducts) && window.allProducts.length > 0) return window.allProducts;
        if (Array.isArray(window.productos) && window.productos.length > 0) return window.productos;
        return [];
    };

    const fetchSupa = async (path) => {
        if (!SUPA_URL || !SUPA_KEY) return [];
        try {
            const resp = await fetch(`${SUPA_URL}/rest/v1/${path}`, {
                headers: {
                    "apikey": SUPA_KEY,
                    "Authorization": `Bearer ${SUPA_KEY}`
                }
            });
            if (!resp.ok) return [];
            const data = await resp.json();
            return Array.isArray(data) ? data : [];
        } catch (_) {
            return [];
        }
    };

    const normalizar = (v) => String(v || "").trim().toLowerCase();

    const reconstruirCatalogosUnificados = async () => {
        const [marcasDb, catsDb, subsDb] = await Promise.all([
            fetchSupa("marcas?select=*&order=nombre.asc"),
            fetchSupa("categorias?select=*&order=nombre.asc"),
            fetchSupa("subcategorias?select=*&order=nombre.asc")
        ]);

        const productos = obtenerProductos();

        // 1. Marcas unificadas (tabla maestra + productos existentes)
        const mapaMarcas = new Map();
        marcasDb.forEach(m => {
            const nombre = String(m.nombre || m.marca || m.name || "").trim();
            if (nombre && !mapaMarcas.has(normalizar(nombre))) mapaMarcas.set(normalizar(nombre), nombre);
        });
        productos.forEach(p => {
            const nombre = String(p?.marca || "").trim();
            if (nombre && !mapaMarcas.has(normalizar(nombre))) mapaMarcas.set(normalizar(nombre), nombre);
        });
        cacheCatalogos.marcas = Array.from(mapaMarcas.values()).sort((a, b) => a.localeCompare(b, "es"));

        // 2. Categorías unificadas (tabla maestra + productos existentes)
        const mapaCats = new Map();
        const idToCatNombre = new Map();
        catsDb.forEach(c => {
            const nombre = String(c.nombre || c.categoria || c.name || "").trim();
            if (nombre) {
                if (!mapaCats.has(normalizar(nombre))) mapaCats.set(normalizar(nombre), nombre);
                if (c.id !== undefined) idToCatNombre.set(String(c.id), nombre);
            }
        });
        productos.forEach(p => {
            const nombre = String(p?.categoria || "").trim();
            if (nombre && !mapaCats.has(normalizar(nombre))) mapaCats.set(normalizar(nombre), nombre);
        });
        cacheCatalogos.categorias = Array.from(mapaCats.values()).sort((a, b) => a.localeCompare(b, "es"));

        // 3. Subcategorías agrupadas por Categoría
        const subMap = new Map();
        const todasSubs = new Map();
        const registrarSub = (catNombre, subNombre) => {
            const subClean = String(subNombre || "").trim();
            if (!subClean) return;
            if (!todasSubs.has(normalizar(subClean))) todasSubs.set(normalizar(subClean), subClean);

            const catKey = normalizar(catNombre || "__sin_cat__");
            if (!subMap.has(catKey)) subMap.set(catKey, new Map());
            const inner = subMap.get(catKey);
            if (!inner.has(normalizar(subClean))) inner.set(normalizar(subClean), subClean);
        };

        subsDb.forEach(s => {
            const subNombre = s.nombre || s.subcategoria || s.name || "";
            const catNombre = s.categoria || (s.categoria_id !== undefined ? idToCatNombre.get(String(s.categoria_id)) : "") || "";
            registrarSub(catNombre, subNombre);
        });
        productos.forEach(p => {
            if (p?.subcategoria) registrarSub(p.categoria, p.subcategoria);
        });

        cacheCatalogos.subcategoriasPorCat = new Map();
        subMap.forEach((inner, catKey) => {
            cacheCatalogos.subcategoriasPorCat.set(catKey, Array.from(inner.values()).sort((a, b) => a.localeCompare(b, "es")));
        });
        cacheCatalogos.todasSubcategorias = Array.from(todasSubs.values()).sort((a, b) => a.localeCompare(b, "es"));

        sincronizarFiltrosExportacion();
    };

    // Sincronizar los selectores de Configuración y Exportación de Catálogo PDF
    const sincronizarFiltrosExportacion = () => {
        const selects = Array.from(document.querySelectorAll("select")).filter(s =>
            !s.closest("[role='dialog'], .modal, #modal-producto") && s.id !== "preview-limite-select"
        );

        let selMarcas = null, selCategorias = null, selSubcat = null;
        selects.forEach(sel => {
            const firstTxt = (sel.options[0]?.textContent || "").toLowerCase();
            if (sel.multiple && firstTxt.includes("marca")) selMarcas = sel;
            else if (sel.multiple && firstTxt.includes("categor")) selCategorias = sel;
            else if (!sel.multiple && (sel.id?.toLowerCase().includes("sub") || firstTxt.startsWith("todas"))) selSubcat = sel;
        });

        if (selMarcas && cacheCatalogos.marcas.length > 0) {
            const prevSel = new Set(Array.from(selMarcas.selectedOptions).map(o => o.value));
            const existentes = new Set(Array.from(selMarcas.options).map(o => normalizar(o.value || o.textContent)));
            if (selMarcas.options[0]) {
                selMarcas.options[0].textContent = `Todas las marcas (${cacheCatalogos.marcas.length})`;
            }
            cacheCatalogos.marcas.forEach(m => {
                if (!existentes.has(normalizar(m))) {
                    const opt = document.createElement("option");
                    opt.value = m;
                    opt.textContent = m;
                    if (prevSel.has(m)) opt.selected = true;
                    selMarcas.appendChild(opt);
                }
            });
        }

        if (selCategorias && cacheCatalogos.categorias.length > 0) {
            const prevSel = new Set(Array.from(selCategorias.selectedOptions).map(o => o.value));
            const existentes = new Set(Array.from(selCategorias.options).map(o => normalizar(o.value || o.textContent)));
            if (selCategorias.options[0]) {
                selCategorias.options[0].textContent = `Todas las categorías (${cacheCatalogos.categorias.length})`;
            }
            cacheCatalogos.categorias.forEach(c => {
                if (!existentes.has(normalizar(c))) {
                    const opt = document.createElement("option");
                    opt.value = c;
                    opt.textContent = c;
                    if (prevSel.has(c)) opt.selected = true;
                    selCategorias.appendChild(opt);
                }
            });
        }

        // Si se selecciona una categoría en Exportación PDF, filtrar dinámicamente sus Subcategorías
        if (selCategorias && selSubcat && !selCategorias.dataset.syncSubBound) {
            selCategorias.dataset.syncSubBound = "1";
            selCategorias.addEventListener("change", () => {
                const elegidas = Array.from(selCategorias.selectedOptions)
                    .map(o => o.value)
                    .filter(v => v && !normalizar(v).startsWith("todas"));

                let listaSubs = cacheCatalogos.todasSubcategorias;
                if (elegidas.length > 0) {
                    const setSubs = new Set();
                    elegidas.forEach(cat => {
                        const arr = cacheCatalogos.subcategoriasPorCat.get(normalizar(cat)) || [];
                        arr.forEach(s => setSubs.add(s));
                    });
                    listaSubs = Array.from(setSubs).sort((a, b) => a.localeCompare(b, "es"));
                }

                const valorPrevio = selSubcat.value;
                selSubcat.innerHTML = `<option value="Todas">Todas (${listaSubs.length})</option>`;
                listaSubs.forEach(s => {
                    const opt = document.createElement("option");
                    opt.value = s;
                    opt.textContent = s;
                    if (normalizar(s) === normalizar(valorPrevio)) opt.selected = true;
                    selSubcat.appendChild(opt);
                });
            });
        }
    };

    const asegurarOpcionEnSelect = (sel, listaOpciones, valorDeseado, placeholder = "-- Seleccionar --") => {
        if (!sel) return;
        const mapa = new Map();
        Array.from(sel.options).forEach(o => {
            const v = String(o.value || "").trim();
            if (v) mapa.set(normalizar(v), { value: v, label: o.textContent.trim() });
        });

        listaOpciones.forEach(item => {
            const clean = String(item || "").trim();
            if (clean && !mapa.has(normalizar(clean))) {
                mapa.set(normalizar(clean), { value: clean, label: clean });
            }
        });

        const deseadoClean = String(valorDeseado || "").trim();
        if (deseadoClean && !mapa.has(normalizar(deseadoClean))) {
            mapa.set(normalizar(deseadoClean), { value: deseadoClean, label: deseadoClean });
        }

        const ordenadas = Array.from(mapa.values()).sort((a, b) => a.label.localeCompare(b.label, "es"));
        sel.innerHTML = `<option value="">${placeholder}</option>`;
        ordenadas.forEach(({ value, label }) => {
            const opt = document.createElement("option");
            opt.value = value;
            opt.textContent = label;
            if (deseadoClean && normalizar(value) === normalizar(deseadoClean)) {
                opt.selected = true;
            }
            sel.appendChild(opt);
        });
    };

    // Reparar y sincronizar los desplegables del modal Editar / Crear Producto
    const sincronizarModalProducto = () => {
        const tituloModal = Array.from(document.querySelectorAll("h1, h2, h3, div, span")).find(el =>
            el.offsetParent !== null && /^(Editar Producto|Nuevo Producto|Crear Producto)$/i.test(el.textContent.trim()) && el.children.length === 0
        );
        if (!tituloModal) return;

        const modal = tituloModal.closest("div.bg-white, div.rounded-xl, div.rounded-lg, form, [role='dialog']") || tituloModal.parentElement.parentElement;
        if (!modal) return;

        const buscarSelectPorLabel = (regexLbl) => {
            const labels = Array.from(modal.querySelectorAll("label, span, div"));
            for (const lbl of labels) {
                if (lbl.children.length === 0 && regexLbl.test(lbl.textContent.trim())) {
                    const cont = lbl.parentElement;
                    const sel = cont?.querySelector("select") || cont?.parentElement?.querySelector("select");
                    if (sel) return sel;
                }
            }
            return null;
        };

        const selMarca = buscarSelectPorLabel(/^Marca/i);
        const selCategoria = buscarSelectPorLabel(/^Categor[íi]a/i);
        const selSubcategoria = buscarSelectPorLabel(/^Subcategor[íi]a/i);
        if (!selMarca && !selCategoria) return;

        // Buscar el producto por el código escrito en el input del modal
        const inpCodigo = Array.from(modal.querySelectorAll("input[type='text'], input:not([type])")).find(i =>
            i.value && i.value.trim().length >= 2 && !i.value.includes("$")
        );
        const codigoModal = inpCodigo ? inpCodigo.value.trim() : "";

        // Evitar re-ejecutar en bucle sobre el mismo código abierto
        if (modal.dataset.codigoSincronizado === codigoModal && selMarca?.options.length > 1 && selCategoria?.options.length > 1) {
            return;
        }
        modal.dataset.codigoSincronizado = codigoModal;

        const productos = obtenerProductos();
        const prod = productos.find(p => p && normalizar(p.codigo) === normalizar(codigoModal)) || {};

        const marcaReal = prod.marca || (selMarca ? selMarca.value : "");
        const catReal = prod.categoria || (selCategoria ? selCategoria.value : "");
        const subReal = prod.subcategoria || (selSubcategoria ? selSubcategoria.value : "");

        asegurarOpcionEnSelect(selMarca, cacheCatalogos.marcas, marcaReal, "Seleccionar marca...");
        asegurarOpcionEnSelect(selCategoria, cacheCatalogos.categorias, catReal, "Seleccionar categoría...");

        const actualizarSubcategoriasModal = (catElegida, subPreseleccionada = "") => {
            if (!selSubcategoria) return;
            const subsCat = catElegida
                ? (cacheCatalogos.subcategoriasPorCat.get(normalizar(catElegida)) || cacheCatalogos.todasSubcategorias)
                : cacheCatalogos.todasSubcategorias;
            asegurarOpcionEnSelect(selSubcategoria, subsCat, subPreseleccionada, "Seleccionar subcategoría...");
        };

        actualizarSubcategoriasModal(catReal, subReal);

        if (selCategoria && !selCategoria.dataset.syncModalCat) {
            selCategoria.dataset.syncModalCat = "1";
            selCategoria.addEventListener("change", () => {
                actualizarSubcategoriasModal(selCategoria.value, "");
            });
        }
    };

    const iniciar = async () => {
        await reconstruirCatalogosUnificados();
        window.addEventListener("trentuno:productos-listos", () => {
            reconstruirCatalogosUnificados();
        });

        // Re-sincronizar cuando se guardan marcas, categorías o productos
        document.addEventListener("click", (e) => {
            const btn = e.target && e.target.closest("button");
            if (!btn) return;
            const txt = btn.textContent.trim();
            if (/Editar/i.test(txt)) {
                setTimeout(sincronizarModalProducto, 60);
                setTimeout(sincronizarModalProducto, 220);
            } else if (/Guardar|Crear|Agregar/i.test(txt)) {
                setTimeout(reconstruirCatalogosUnificados, 500);
            }
        });

        const obs = new MutationObserver(() => {
            sincronizarModalProducto();
        });
        obs.observe(document.body, { childList: true, subtree: true });
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", iniciar);
    } else {
        iniciar();
    }
})();
