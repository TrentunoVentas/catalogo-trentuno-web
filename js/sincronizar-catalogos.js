// Sincronizador y Gestor de Marcas, Categorías y Subcategorías (v4 - Sin bucles DOM)
(function () {
    const SUPA_URL = "https://swexkkkysjfsitkregyw.supabase.co";
    const SUPA_KEY = "sb_publishable_GwIKu20Vwze4IEZ1TqmOzA_0ZAVmLPu";

    const cacheCatalogos = {
        marcas: [],
        marcasRaw: [],
        categorias: [],
        categoriasRaw: [],
        subcategoriasPorCat: new Map(),
        subcategoriasRaw: [],
        todasSubcategorias: []
    };

    let bloqueadoObs = false;
    let timerObs = null;

    const ejecutarSinBucle = (fn) => {
        bloqueadoObs = true;
        try {
            fn();
        } finally {
            setTimeout(() => { bloqueadoObs = false; }, 80);
        }
    };

    const obtenerProductos = () => {
        if (Array.isArray(window._productosPreviewCaptura) && window._productosPreviewCaptura.length > 0) return window._productosPreviewCaptura;
        if (Array.isArray(window.productosGlobal) && window.productosGlobal.length > 0) return window.productosGlobal;
        if (Array.isArray(window.allProducts) && window.allProducts.length > 0) return window.allProducts;
        if (Array.isArray(window.productos) && window.productos.length > 0) return window.productos;
        return [];
    };

    const normalizar = (v) => String(v || "").trim().toLowerCase();

    const supaHeaders = (extra = {}) => ({
        "apikey": SUPA_KEY,
        "Authorization": `Bearer ${SUPA_KEY}`,
        "Content-Type": "application/json",
        ...extra
    });

    const fetchSupa = async (path, opts = {}) => {
        if (!SUPA_URL || !SUPA_KEY) return null;
        try {
            const resp = await fetch(`${SUPA_URL}/rest/v1/${path}`, {
                ...opts,
                headers: supaHeaders(opts.headers || {})
            });
            if (!resp.ok) return null;
            if (resp.status === 204) return [];
            const txt = await resp.text();
            return txt ? JSON.parse(txt) : [];
        } catch (_) {
            return null;
        }
    };

    const obtenerUrlLogoMarca = (marcaObj, nombreMarca) => {
        const cleanName = String(nombreMarca || "").trim();
        const logoField = marcaObj?.logo || marcaObj?.imagen || marcaObj?.logo_url || "";
        if (logoField) {
            if (/^https?:\/\//i.test(logoField)) return logoField;
            if (typeof SupabaseService !== "undefined" && SupabaseService.getImageUrl) {
                return SupabaseService.getImageUrl(logoField);
            }
            return `${SUPA_URL}/storage/v1/object/public/imagenes/${encodeURIComponent(logoField)}`;
        }
        const slug = cleanName.toUpperCase().replace(/\s+/g, "_");
        if (typeof SupabaseService !== "undefined" && SupabaseService.getImageUrl) {
            return SupabaseService.getImageUrl(`LOGO_${slug}.png`);
        }
        return `${SUPA_URL}/storage/v1/object/public/imagenes/LOGO_${encodeURIComponent(slug)}.png`;
    };

    const subirLogoMarcaStorage = async (fileOrBlob, nombreMarca) => {
        if (!SUPA_URL || !SUPA_KEY || !fileOrBlob) return null;
        const ext = (fileOrBlob.name && fileOrBlob.name.split(".").pop()) ||
            (fileOrBlob.type && fileOrBlob.type.split("/")[1]) || "png";
        const cleanExt = ext.replace(/[^a-z0-9]/gi, "").toLowerCase() || "png";
        const slug = String(nombreMarca || "MARCA").trim().toUpperCase().replace(/[^A-Z0-9_-]+/g, "_");
        const fileName = `LOGO_${slug}_${Date.now()}.${cleanExt}`;

        const buckets = ["imagenes", "productos", "logos", "catalogo"];
        for (const bucket of buckets) {
            try {
                const resp = await fetch(`${SUPA_URL}/storage/v1/object/${bucket}/${fileName}`, {
                    method: "POST",
                    headers: {
                        "apikey": SUPA_KEY,
                        "Authorization": `Bearer ${SUPA_KEY}`,
                        "Content-Type": fileOrBlob.type || "image/png",
                        "x-upsert": "true"
                    },
                    body: fileOrBlob
                });
                if (resp.ok) {
                    return {
                        fileName,
                        publicUrl: `${SUPA_URL}/storage/v1/object/public/${bucket}/${fileName}`
                    };
                }
            } catch (_) {}
        }
        return null;
    };

    const reconstruirCatalogosUnificados = async () => {
        let productos = obtenerProductos();
        const [marcasDb, catsDb, subsDb, prodsDb] = await Promise.all([
            fetchSupa("marcas?select=*&order=nombre.asc"),
            fetchSupa("categorias?select=*&order=nombre.asc"),
            fetchSupa("subcategorias?select=*&order=nombre.asc"),
            productos.length === 0 ? fetchSupa("productos?select=*&order=codigo.asc") : Promise.resolve(null)
        ]);

        if (Array.isArray(prodsDb) && prodsDb.length > 0) {
            window._productosPreviewCaptura = prodsDb;
            productos = prodsDb;
        }

        cacheCatalogos.marcasRaw = Array.isArray(marcasDb) ? marcasDb : [];
        cacheCatalogos.categoriasRaw = Array.isArray(catsDb) ? catsDb : [];
        cacheCatalogos.subcategoriasRaw = Array.isArray(subsDb) ? subsDb : [];

        // 1. Marcas unificadas sin duplicados
        const mapaMarcas = new Map();
        cacheCatalogos.marcasRaw.forEach(m => {
            const nombre = String(m.nombre || m.marca || m.name || "").trim();
            if (nombre && !mapaMarcas.has(normalizar(nombre))) mapaMarcas.set(normalizar(nombre), nombre);
        });
        productos.forEach(p => {
            const nombre = String(p?.marca || "").trim();
            if (nombre && !mapaMarcas.has(normalizar(nombre))) mapaMarcas.set(normalizar(nombre), nombre);
        });
        cacheCatalogos.marcas = Array.from(mapaMarcas.values()).sort((a, b) => a.localeCompare(b, "es"));

        // 2. Categorías unificadas sin duplicados
        const mapaCats = new Map();
        const idToCatNombre = new Map();
        cacheCatalogos.categoriasRaw.forEach(c => {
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

        // 3. Subcategorías por categoría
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

        cacheCatalogos.subcategoriasRaw.forEach(s => {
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

    const deduplicarYOrdenarSelectMultiple = (sel, items, etiquetaTodas) => {
        if (!sel || items.length === 0) return;
        ejecutarSinBucle(() => {
            const prevSel = new Set(Array.from(sel.selectedOptions).map(o => normalizar(o.value)));
            const mapaUnico = new Map();

            Array.from(sel.options).forEach((o, idx) => {
                if (idx === 0) return;
                const val = String(o.value || o.textContent || "").trim();
                if (val && !mapaUnico.has(normalizar(val))) {
                    mapaUnico.set(normalizar(val), val);
                }
            });
            items.forEach(it => {
                const val = String(it || "").trim();
                if (val && !mapaUnico.has(normalizar(val))) {
                    mapaUnico.set(normalizar(val), val);
                }
            });

            const ordenados = Array.from(mapaUnico.values()).sort((a, b) => a.localeCompare(b, "es"));
            const primeraVal = sel.options[0] ? sel.options[0].value : "Todas";
            const primeraSel = sel.options[0] ? sel.options[0].selected : false;

            sel.innerHTML = "";
            const optAll = document.createElement("option");
            optAll.value = primeraVal;
            optAll.textContent = `${etiquetaTodas} (${ordenados.length})`;
            optAll.selected = primeraSel;
            sel.appendChild(optAll);

            ordenados.forEach(val => {
                const opt = document.createElement("option");
                opt.value = val;
                opt.textContent = val;
                if (prevSel.has(normalizar(val))) opt.selected = true;
                sel.appendChild(opt);
            });
        });
    };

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

        if (selMarcas) deduplicarYOrdenarSelectMultiple(selMarcas, cacheCatalogos.marcas, "Todas las marcas");
        if (selCategorias) deduplicarYOrdenarSelectMultiple(selCategorias, cacheCatalogos.categorias, "Todas las categorías");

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

                ejecutarSinBucle(() => {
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
            });
        }
    };

    const asegurarOpcionEnSelect = (sel, listaOpciones, valorDeseado, placeholder = "-- Seleccionar --") => {
        if (!sel) return;
        ejecutarSinBucle(() => {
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
                if (deseadoClean && normalizar(value) === normalizar(deseadoClean)) opt.selected = true;
                sel.appendChild(opt);
            });
        });
    };

    // =========================================================================
    // 1. GESTOR DE CATEGORÍAS Y SUBCATEGORÍAS
    // =========================================================================
    const renombrarCategoriaEnTodo = async (viejoNombre, nuevoNombre) => {
        const viejo = viejoNombre.trim();
        const nuevo = nuevoNombre.trim();
        if (!viejo || !nuevo || viejo === nuevo) return;

        const regDb = cacheCatalogos.categoriasRaw.find(c => normalizar(c.nombre || c.categoria || c.name) === normalizar(viejo));
        if (regDb && regDb.id !== undefined) {
            await fetchSupa(`categorias?id=eq.${encodeURIComponent(regDb.id)}`, {
                method: "PATCH",
                body: JSON.stringify({ nombre: nuevo })
            });
        } else {
            await fetchSupa("categorias", {
                method: "POST",
                body: JSON.stringify({ nombre: nuevo })
            });
        }

        await fetchSupa(`subcategorias?categoria=eq.${encodeURIComponent(viejo)}`, {
            method: "PATCH",
            body: JSON.stringify({ categoria: nuevo })
        });
        await fetchSupa(`productos?categoria=eq.${encodeURIComponent(viejo)}`, {
            method: "PATCH",
            body: JSON.stringify({ categoria: nuevo })
        });

        obtenerProductos().forEach(p => {
            if (p && normalizar(p.categoria) === normalizar(viejo)) p.categoria = nuevo;
        });
        await reconstruirCatalogosUnificados();
    };

    const eliminarCategoriaEnTodo = async (nombreCat) => {
        const clean = nombreCat.trim();
        if (!clean) return;
        const regDb = cacheCatalogos.categoriasRaw.find(c => normalizar(c.nombre || c.categoria || c.name) === normalizar(clean));
        if (regDb && regDb.id !== undefined) {
            await fetchSupa(`categorias?id=eq.${encodeURIComponent(regDb.id)}`, { method: "DELETE" });
        }
        await reconstruirCatalogosUnificados();
    };

    const renombrarSubcategoriaEnTodo = async (catPadre, viejaSub, nuevaSub) => {
        const vSub = viejaSub.trim();
        const nSub = nuevaSub.trim();
        if (!vSub || !nSub || vSub === nSub) return;

        const regSub = cacheCatalogos.subcategoriasRaw.find(s => normalizar(s.nombre || s.subcategoria || s.name) === normalizar(vSub));
        if (regSub && regSub.id !== undefined) {
            await fetchSupa(`subcategorias?id=eq.${encodeURIComponent(regSub.id)}`, {
                method: "PATCH",
                body: JSON.stringify({ nombre: nSub })
            });
        }

        const filtroCat = catPadre ? `&categoria=eq.${encodeURIComponent(catPadre)}` : "";
        await fetchSupa(`productos?subcategoria=eq.${encodeURIComponent(vSub)}${filtroCat}`, {
            method: "PATCH",
            body: JSON.stringify({ subcategoria: nSub })
        });

        obtenerProductos().forEach(p => {
            if (p && normalizar(p.subcategoria) === normalizar(vSub) && (!catPadre || normalizar(p.categoria) === normalizar(catPadre))) {
                p.subcategoria = nSub;
            }
        });
        await reconstruirCatalogosUnificados();
    };

    const eliminarSubcategoriaEnTodo = async (viejaSub) => {
        const clean = viejaSub.trim();
        const regSub = cacheCatalogos.subcategoriasRaw.find(s => normalizar(s.nombre || s.subcategoria || s.name) === normalizar(clean));
        if (regSub && regSub.id !== undefined) {
            await fetchSupa(`subcategorias?id=eq.${encodeURIComponent(regSub.id)}`, { method: "DELETE" });
        }
        await reconstruirCatalogosUnificados();
    };

    const mejorarModalCategorias = () => {
        const titulo = Array.from(document.querySelectorAll("h1, h2, h3, div, span")).find(el =>
            el.offsetParent !== null && /^Gestionar Categor[íi]as$/i.test(el.textContent.trim()) && el.children.length === 0
        );
        if (!titulo) return;

        const modal = titulo.closest("div.bg-white, div.rounded-xl, div.rounded-lg, [role='dialog']") || titulo.parentElement.parentElement;
        if (!modal || modal.dataset.catPanelRendered === "1") return;

        ejecutarSinBucle(() => {
            modal.dataset.catPanelRendered = "1";
            modal.style.maxWidth = "680px";
            modal.style.width = "95vw";

            const selCatSub = modal.querySelector("select");
            if (selCatSub) {
                asegurarOpcionEnSelect(selCatSub, cacheCatalogos.categorias, selCatSub.value, "Seleccionar categoría...");
            }

            const contenedorLista = document.createElement("div");
            contenedorLista.id = "panel-categorias-existentes";
            contenedorLista.style.cssText = "margin-top:16px; border-top:1px solid #e5e7eb; padding-top:12px;";
            modal.appendChild(contenedorLista);

            const renderListaCategorias = () => {
                const productos = obtenerProductos();
                const conteoCat = new Map();
                productos.forEach(p => {
                    const k = normalizar(p?.categoria);
                    if (k) conteoCat.set(k, (conteoCat.get(k) || 0) + 1);
                });

                contenedorLista.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                        <strong style="font-size:13px; color:#1F2421;">Categorías y Subcategorías Creadas (${cacheCatalogos.categorias.length})</strong>
                        <span id="cat-manager-status" style="font-size:11px; color:#435B34; font-weight:600;"></span>
                    </div>
                    <div id="cat-scroll-list" style="max-height:260px; overflow-y:auto; border:1px solid #e5e7eb; border-radius:8px; background:#f9fafb; padding:6px; display:flex; flex-direction:column; gap:6px;"></div>
                `;

                const listBox = contenedorLista.querySelector("#cat-scroll-list");
                const statusEl = contenedorLista.querySelector("#cat-manager-status");

                cacheCatalogos.categorias.forEach(cat => {
                    const count = conteoCat.get(normalizar(cat)) || 0;
                    const subs = cacheCatalogos.subcategoriasPorCat.get(normalizar(cat)) || [];

                    const item = document.createElement("div");
                    item.style.cssText = "background:#ffffff; border:1px solid #e5e7eb; border-radius:6px; padding:8px 10px;";
                    item.innerHTML = `
                        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
                            <div style="display:flex; align-items:center; gap:8px; flex:1; min-width:0;">
                                <button type="button" class="btn-toggle-subs" style="background:#f3f4f6; border:1px solid #d1d5db; border-radius:4px; padding:2px 6px; font-size:11px; cursor:pointer; font-weight:700;">+${subs.length}</button>
                                <span style="font-weight:700; font-size:12px; color:#111827; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${cat}</span>
                                <span style="font-size:11px; color:#6b7280; background:#f3f4f6; padding:1px 6px; border-radius:999px;">${count} prod.</span>
                            </div>
                            <div style="display:flex; align-items:center; gap:5px;">
                                <button type="button" class="btn-edit-cat" style="background:#1F2421; color:#fff; border:none; border-radius:4px; padding:4px 8px; font-size:11px; cursor:pointer;">Editar</button>
                                <button type="button" class="btn-del-cat" style="background:#fee2e2; color:#b91c1c; border:1px solid #fecaca; border-radius:4px; padding:4px 7px; font-size:11px; cursor:pointer;">Eliminar</button>
                            </div>
                        </div>
                        <div class="box-subs-cat" style="display:none; margin-top:8px; padding-top:8px; border-top:1px dashed #e5e7eb; padding-left:14px;">
                            ${subs.length === 0
                                ? `<div style="font-size:11px; color:#9ca3af;">Sin subcategorías registradas.</div>`
                                : subs.map(s => `
                                    <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; padding:3px 0;">
                                        <span style="font-size:12px; color:#374151;">• ${s}</span>
                                        <div style="display:flex; gap:4px;">
                                            <button type="button" class="btn-edit-sub" data-sub="${s.replace(/"/g, '&quot;')}" style="background:#e5e7eb; color:#111827; border:none; border-radius:4px; padding:2px 7px; font-size:10px; cursor:pointer;">Editar</button>
                                            <button type="button" class="btn-del-sub" data-sub="${s.replace(/"/g, '&quot;')}" style="background:#fee2e2; color:#b91c1c; border:none; border-radius:4px; padding:2px 6px; font-size:10px; cursor:pointer;">Quitar</button>
                                        </div>
                                    </div>
                                `).join("")}
                        </div>
                    `;

                    const boxSubs = item.querySelector(".box-subs-cat");
                    item.querySelector(".btn-toggle-subs").addEventListener("click", () => {
                        boxSubs.style.display = boxSubs.style.display === "none" ? "block" : "none";
                    });

                    item.querySelector(".btn-edit-cat").addEventListener("click", async () => {
                        const nuevo = prompt(`Editar nombre de la categoría "${cat}":`, cat);
                        if (!nuevo || nuevo.trim() === cat) return;
                        statusEl.textContent = "Guardando cambios...";
                        await renombrarCategoriaEnTodo(cat, nuevo);
                        statusEl.textContent = "Categoría actualizada.";
                        renderListaCategorias();
                    });

                    item.querySelector(".btn-del-cat").addEventListener("click", async () => {
                        if (!confirm(`¿Eliminar la categoría "${cat}" de la lista maestra?`)) return;
                        statusEl.textContent = "Eliminando...";
                        await eliminarCategoriaEnTodo(cat);
                        statusEl.textContent = "Eliminada.";
                        renderListaCategorias();
                    });

                    item.querySelectorAll(".btn-edit-sub").forEach(btnSub => {
                        btnSub.addEventListener("click", async () => {
                            const vSub = btnSub.dataset.sub;
                            const nSub = prompt(`Editar subcategoría de "${cat}":`, vSub);
                            if (!nSub || nSub.trim() === vSub) return;
                            statusEl.textContent = "Actualizando subcategoría...";
                            await renombrarSubcategoriaEnTodo(cat, vSub, nSub);
                            statusEl.textContent = "Subcategoría actualizada.";
                            renderListaCategorias();
                        });
                    });

                    item.querySelectorAll(".btn-del-sub").forEach(btnDelSub => {
                        btnDelSub.addEventListener("click", async () => {
                            const vSub = btnDelSub.dataset.sub;
                            if (!confirm(`¿Eliminar la subcategoría "${vSub}"?`)) return;
                            statusEl.textContent = "Eliminando subcategoría...";
                            await eliminarSubcategoriaEnTodo(vSub);
                            statusEl.textContent = "Subcategoría eliminada.";
                            renderListaCategorias();
                        });
                    });

                    listBox.appendChild(item);
                });
            };

            renderListaCategorias();
        });
    };

    // =========================================================================
    // 2. GESTOR DE MARCAS Y LOGOS (MODAL "Crear Nueva Marca")
    // =========================================================================
    const guardarCambiosMarca = async (viejoNombre, nuevoNombre, fileLogo = null) => {
        const viejo = viejoNombre.trim();
        const nuevo = (nuevoNombre || viejo).trim();
        if (!viejo || !nuevo) return;

        let logoInfo = null;
        if (fileLogo) {
            logoInfo = await subirLogoMarcaStorage(fileLogo, nuevo);
        }

        const regDb = cacheCatalogos.marcasRaw.find(m => normalizar(m.nombre || m.marca || m.name) === normalizar(viejo));
        const payload = { nombre: nuevo };
        if (logoInfo) {
            payload.logo = logoInfo.fileName;
            payload.imagen = logoInfo.fileName;
            payload.logo_url = logoInfo.publicUrl;
        }

        if (regDb && regDb.id !== undefined) {
            const ok = await fetchSupa(`marcas?id=eq.${encodeURIComponent(regDb.id)}`, {
                method: "PATCH",
                body: JSON.stringify(payload)
            });
            if (!ok) {
                await fetchSupa(`marcas?id=eq.${encodeURIComponent(regDb.id)}`, {
                    method: "PATCH",
                    body: JSON.stringify(logoInfo ? { nombre: nuevo, logo: logoInfo.fileName } : { nombre: nuevo })
                });
            }
        } else {
            const ok = await fetchSupa("marcas", {
                method: "POST",
                body: JSON.stringify(payload)
            });
            if (!ok) {
                await fetchSupa("marcas", {
                    method: "POST",
                    body: JSON.stringify(logoInfo ? { nombre: nuevo, logo: logoInfo.fileName } : { nombre: nuevo })
                });
            }
        }

        if (viejo !== nuevo) {
            await fetchSupa(`productos?marca=eq.${encodeURIComponent(viejo)}`, {
                method: "PATCH",
                body: JSON.stringify({ marca: nuevo })
            });
            obtenerProductos().forEach(p => {
                if (p && normalizar(p.marca) === normalizar(viejo)) p.marca = nuevo;
            });
        }

        await reconstruirCatalogosUnificados();
    };

    const mejorarModalMarcas = () => {
        const titulo = Array.from(document.querySelectorAll("h1, h2, h3, div, span")).find(el =>
            el.offsetParent !== null &&
            el.children.length === 0 &&
            /^(Crear Nueva Marca|Nueva Marca|Gestionar Marcas|Gestionar Marcas y Logos)$/i.test(el.textContent.trim())
        );
        if (!titulo) return;

        const modal = titulo.closest("div.bg-white, div.rounded-xl, div.rounded-lg, [role='dialog']") || titulo.parentElement.parentElement;
        if (!modal || modal.dataset.marcaPanelRendered === "1") return;

        ejecutarSinBucle(() => {
            modal.dataset.marcaPanelRendered = "1";
            titulo.textContent = "Gestionar Marcas y Logos";
            modal.style.maxWidth = "680px";
            modal.style.width = "95vw";

            const panelMarcas = document.createElement("div");
            panelMarcas.id = "panel-marcas-existentes";
            panelMarcas.style.cssText = "margin-top:16px; border-top:1px solid #e5e7eb; padding-top:12px;";
            modal.appendChild(panelMarcas);

            const renderListaMarcas = () => {
                const productos = obtenerProductos();
                const conteoMarca = new Map();
                productos.forEach(p => {
                    const k = normalizar(p?.marca);
                    if (k) conteoMarca.set(k, (conteoMarca.get(k) || 0) + 1);
                });

                panelMarcas.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                        <strong style="font-size:13px; color:#1F2421;">Marcas Registradas (${cacheCatalogos.marcas.length})</strong>
                        <span id="marca-manager-status" style="font-size:11px; color:#435B34; font-weight:600;">Cambia el nombre o sube un nuevo logo</span>
                    </div>
                    <div id="marcas-scroll-list" style="max-height:270px; overflow-y:auto; border:1px solid #e5e7eb; border-radius:8px; background:#f9fafb; padding:6px; display:flex; flex-direction:column; gap:6px;"></div>
                `;

                const listBox = panelMarcas.querySelector("#marcas-scroll-list");
                const statusEl = panelMarcas.querySelector("#marca-manager-status");

                cacheCatalogos.marcas.forEach(marca => {
                    const regDb = cacheCatalogos.marcasRaw.find(m => normalizar(m.nombre || m.marca || m.name) === normalizar(marca));
                    const count = conteoMarca.get(normalizar(marca)) || 0;
                    const logoUrl = obtenerUrlLogoMarca(regDb, marca);

                    const row = document.createElement("div");
                    row.style.cssText = "display:flex; align-items:center; justify-content:space-between; gap:10px; background:#ffffff; border:1px solid #e5e7eb; border-radius:6px; padding:8px 10px;";
                    row.innerHTML = `
                        <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
                            <img class="img-logo-marca-row" src="${logoUrl}" alt="${marca}" style="width:68px; height:34px; object-fit:contain; border:1px solid #e5e7eb; border-radius:4px; background:#fff; padding:2px;" onerror="this.style.opacity='0.25'">
                            <div style="min-width:0;">
                                <div style="font-weight:700; font-size:12px; color:#111827;">${marca}</div>
                                <div style="font-size:11px; color:#6b7280;">${count} producto(s) asociado(s)</div>
                            </div>
                        </div>
                        <div style="display:flex; align-items:center; gap:6px;">
                            <label style="background:#f3f4f6; color:#111827; border:1px solid #d1d5db; border-radius:4px; padding:4px 8px; font-size:11px; font-weight:600; cursor:pointer;">
                                Cambiar Logo
                                <input type="file" class="inp-file-logo-marca" accept="image/*" style="display:none;">
                            </label>
                            <button type="button" class="btn-edit-marca" style="background:#1F2421; color:#ffffff; border:none; border-radius:4px; padding:4px 8px; font-size:11px; cursor:pointer;">Renombrar</button>
                        </div>
                    `;

                    const imgEl = row.querySelector(".img-logo-marca-row");
                    const fileInp = row.querySelector(".inp-file-logo-marca");

                    fileInp.addEventListener("change", async (e) => {
                        const file = e.target.files && e.target.files[0];
                        if (!file) return;
                        imgEl.src = URL.createObjectURL(file);
                        imgEl.style.opacity = "1";
                        statusEl.textContent = `Subiendo logo para ${marca}...`;
                        await guardarCambiosMarca(marca, marca, file);
                        statusEl.textContent = `Logo de ${marca} actualizado.`;
                    });

                    row.querySelector(".btn-edit-marca").addEventListener("click", async () => {
                        const nuevo = prompt(`Renombrar marca "${marca}":`, marca);
                        if (!nuevo || nuevo.trim() === marca) return;
                        statusEl.textContent = `Renombrando ${marca}...`;
                        await guardarCambiosMarca(marca, nuevo, null);
                        statusEl.textContent = `Marca actualizada a ${nuevo}.`;
                        renderListaMarcas();
                    });

                    listBox.appendChild(row);
                });
            };

            renderListaMarcas();
        });
    };

    // =========================================================================
    // 3. SINCRONIZACIÓN DE DESPLEGABLES EN MODAL EDITAR / CREAR PRODUCTO
    // =========================================================================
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

        const inpCodigo = Array.from(modal.querySelectorAll("input[type='text'], input:not([type])")).find(i =>
            i.value && i.value.trim().length >= 2 && !i.value.includes("$")
        );
        const codigoModal = inpCodigo ? inpCodigo.value.trim() : "";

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

    const procesarModalesActivos = () => {
        if (bloqueadoObs) return;
        sincronizarModalProducto();
        mejorarModalCategorias();
        mejorarModalMarcas();
    };

    const iniciar = async () => {
        ejecutarSinBucle(() => {
            document.querySelectorAll("button").forEach(b => {
                if (/^Nueva Marca$/i.test(b.textContent.trim())) {
                    b.innerHTML = b.innerHTML.replace(/Nueva Marca/i, "Marcas");
                }
            });
        });

        await reconstruirCatalogosUnificados();
        window.addEventListener("trentuno:productos-listos", () => {
            reconstruirCatalogosUnificados();
        });

        document.addEventListener("click", (e) => {
            const btn = e.target && e.target.closest("button");
            if (!btn) return;
            const txt = btn.textContent.trim();
            if (/Editar|Categor[íi]as|Marca/i.test(txt)) {
                setTimeout(procesarModalesActivos, 60);
                setTimeout(procesarModalesActivos, 240);
            } else if (/Guardar|Crear|Agregar|\+/i.test(txt)) {
                setTimeout(reconstruirCatalogosUnificados, 550);
            }
        });

        const obs = new MutationObserver(() => {
            if (bloqueadoObs) return;
            clearTimeout(timerObs);
            timerObs = setTimeout(procesarModalesActivos, 120);
        });
        obs.observe(document.body, { childList: true, subtree: true });
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", iniciar);
    } else {
        iniciar();
    }
})();
