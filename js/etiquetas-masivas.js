// Módulo independiente de Edición Masiva de Etiquetas (v15)
// Checkboxes en barra flotante, resaltado azul claro en filas y selección/vista sin límite de 50
(function () {
    const SVG = {
        etiqueta: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;flex-shrink:0;"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>`,
        check: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;flex-shrink:0;"><polyline points="20 6 9 17 4 12"/></svg>`,
        limpiar: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;flex-shrink:0;"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
        todos: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;flex-shrink:0;"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>`
    };

    const seleccionados = new Set();
    const estadoInicialChecks = { nuevo: null, reposicion: null, por_llegar: null, ocultar_stock: null };
    const checksTocados = { nuevo: false, reposicion: false, por_llegar: false, ocultar_stock: false };

    const gestorEstaAbierto = () => {
        const tablas = document.querySelectorAll("table");
        for (const t of tablas) {
            if (!t.closest("#seccion-preview-catalogo") && t.offsetParent !== null) return true;
        }
        return false;
    };

    const obtenerListaProductos = () => {
        if (Array.isArray(window._productosPreviewCaptura) && window._productosPreviewCaptura.length > 0) return window._productosPreviewCaptura;
        if (Array.isArray(window.productosGlobal) && window.productosGlobal.length > 0) return window.productosGlobal;
        if (Array.isArray(window.allProducts) && window.allProducts.length > 0) return window.allProducts;
        if (Array.isArray(window.productos) && window.productos.length > 0) return window.productos;
        return [];
    };

    const obtenerCredencialesSupabase = () => {
        let url = "", key = "";
        if (typeof SUPABASE_CONFIG !== "undefined" && SUPABASE_CONFIG) {
            url = SUPABASE_CONFIG.URL || SUPABASE_CONFIG.url || "";
            key = SUPABASE_CONFIG.ANON_KEY || SUPABASE_CONFIG.anonKey || SUPABASE_CONFIG.key || "";
        }
        if ((!url || !key) && window._credencialesSupabaseCapturadas) {
            url = url || window._credencialesSupabaseCapturadas.url || "";
            key = key || window._credencialesSupabaseCapturadas.key || "";
        }
        return { url, key };
    };

    const sincronizarProductosEnMemoria = (codigos, cambios) => {
        const setCod = new Set(codigos.map(c => String(c).trim().toLowerCase()));
        [window._productosPreviewCaptura, window.productosGlobal, window.allProducts, window.productos].forEach(arr => {
            if (Array.isArray(arr)) {
                arr.forEach(p => {
                    if (p && setCod.has(String(p.codigo).trim().toLowerCase())) {
                        Object.assign(p, cambios);
                    }
                });
            }
        });
        window.dispatchEvent(new Event("trentuno:productos-listos"));
    };

    const extraerCodigoFila = (tr) => {
        const chk = tr.querySelector("input.chk-masiva-prod");
        if (chk && chk.value) return String(chk.value).trim();
        const celdas = Array.from(tr.children);
        for (const td of celdas) {
            if (td.querySelector("input, img, button")) continue;
            const txt = td.textContent.trim();
            if (/^[A-Z0-9][A-Z0-9._-]{1,28}$/i.test(txt)) return txt;
        }
        return "";
    };

    // Obtener todos los productos filtrados actualmente en el Gestor (sin límite de 50)
    const obtenerFiltradosGestorCompletos = () => {
        const todos = obtenerListaProductos();
        if (!todos.length) return [];

        const inputBuscar = Array.from(document.querySelectorAll("input[type='text'], input[type='search'], input:not([type])")).find(inp =>
            /buscar código|buscar codigo/i.test(inp.placeholder || "") && inp.offsetParent !== null
        );
        const q = (inputBuscar ? inputBuscar.value : "").trim().toLowerCase();

        // Detectar pestaña activa (Todos, Nuevos, Reposición, Por Llegar, Ocultos, Compuestos)
        const tabActiva = Array.from(document.querySelectorAll("button")).find(b => {
            if (b.offsetParent === null) return false;
            const t = b.textContent.trim();
            if (!/^(Todos|Nuevos|Reposici[óo]n|Por Llegar|Ocultos|Compuestos)\s*\(/i.test(t)) return false;
            const cls = (b.className || "").toLowerCase();
            const bg = getComputedStyle(b).backgroundColor || "";
            return cls.includes("ring") || cls.includes("active") || cls.includes("selected") ||
                bg === "rgb(220, 38, 38)" || bg === "rgb(22, 163, 74)" || bg === "rgb(31, 36, 33)" ||
                bg === "rgb(67, 91, 52)" || bg === "rgb(17, 24, 39)";
        });
        const tabTxt = tabActiva ? tabActiva.textContent.trim().toLowerCase() : "todos";

        return todos.filter(p => {
            if (!p) return false;
            if (tabTxt.startsWith("nuevo") && !p.nuevo) return false;
            if (tabTxt.startsWith("reposic") && !p.reposicion) return false;
            if (tabTxt.startsWith("por llegar") && !p.por_llegar) return false;
            if (tabTxt.startsWith("oculto") && !p.ocultar_stock) return false;
            if (tabTxt.startsWith("compuesto") && !p.es_compuesto) return false;

            if (q) {
                const haystack = `${p.codigo || ""} ${p.marca || ""} ${p.categoria || ""} ${p.subcategoria || ""} ${p.descripcion || ""}`.toLowerCase();
                if (!haystack.includes(q)) return false;
            }
            return true;
        });
    };

    const pintarEstiloFilaSeleccionada = (tr, estaSeleccionada) => {
        if (!tr) return;
        if (estaSeleccionada) {
            tr.style.backgroundColor = "#dbeafe";
            tr.style.transition = "background-color 0.12s ease";
        } else {
            tr.style.backgroundColor = "";
        }
    };

    const obtenerConteosSeleccion = () => {
        const lista = obtenerListaProductos();
        const mapa = new Map();
        lista.forEach(p => {
            if (p && p.codigo) mapa.set(String(p.codigo).trim().toLowerCase(), p);
        });

        let conRepo = 0, conNuevo = 0, conLlegar = 0, conOculto = 0;
        seleccionados.forEach(cod => {
            const p = mapa.get(String(cod).trim().toLowerCase());
            if (p) {
                if (p.reposicion) conRepo++;
                if (p.nuevo) conNuevo++;
                if (p.por_llegar) conLlegar++;
                if (p.ocultar_stock) conOculto++;
            }
        });
        return { total: seleccionados.size, conRepo, conNuevo, conLlegar, conOculto };
    };

    const sincronizarCheckboxesBarraConSeleccion = () => {
        const { total, conNuevo, conRepo, conLlegar, conOculto } = obtenerConteosSeleccion();
        const mapa = [
            { campo: "nuevo", id: "chk-bar-nuevo", badgeId: "cnt-bar-nuevo", count: conNuevo },
            { campo: "reposicion", id: "chk-bar-reposicion", badgeId: "cnt-bar-reposicion", count: conRepo },
            { campo: "por_llegar", id: "chk-bar-porllegar", badgeId: "cnt-bar-porllegar", count: conLlegar },
            { campo: "ocultar_stock", id: "chk-bar-oculto", badgeId: "cnt-bar-oculto", count: conOculto }
        ];

        mapa.forEach(({ campo, id, badgeId, count }) => {
            const chk = document.getElementById(id);
            const cntEl = document.getElementById(badgeId);
            if (cntEl) cntEl.textContent = total > 0 ? `(${count}/${total})` : "";
            if (!chk) return;

            if (!checksTocados[campo]) {
                if (total > 0 && count === total) {
                    chk.checked = true;
                    chk.indeterminate = false;
                    estadoInicialChecks[campo] = true;
                } else if (total > 0 && count > 0) {
                    chk.checked = false;
                    chk.indeterminate = true;
                    estadoInicialChecks[campo] = "indeterminate";
                } else {
                    chk.checked = false;
                    chk.indeterminate = false;
                    estadoInicialChecks[campo] = false;
                }
            }
        });
    };

    const actualizarBarraMasiva = () => {
        const barra = document.getElementById("barra-edicion-masiva");
        if (!barra) return;
        if (!gestorEstaAbierto() || seleccionados.size === 0) {
            barra.style.display = "none";
            return;
        }

        sincronizarCheckboxesBarraConSeleccion();

        const total = seleccionados.size;
        const countEl = document.getElementById("masiva-count-badge");
        const estadoEl = document.getElementById("masiva-estado-txt");
        if (countEl) countEl.textContent = `${total} seleccionado${total === 1 ? "" : "s"}`;

        const filtrados = obtenerFiltradosGestorCompletos();
        const btnTodosFiltrados = document.getElementById("btn-seleccionar-todos-filtrados");
        if (btnTodosFiltrados) {
            if (filtrados.length > total) {
                btnTodosFiltrados.style.display = "inline-flex";
                btnTodosFiltrados.innerHTML = `${SVG.todos}<span>Seleccionar los ${filtrados.length} filtrados</span>`;
            } else {
                btnTodosFiltrados.style.display = "none";
            }
        }

        if (estadoEl && !estadoEl.dataset.mensajeTemporal) {
            estadoEl.textContent = "Marca o desmarca las etiquetas:";
        }
        barra.style.display = "flex";
    };

    const encontrarCeldaEtiquetas = (tr) => {
        const celdas = Array.from(tr.children);
        for (const td of celdas) {
            if (td.querySelector("input, img, button")) continue;
            const spansBadge = Array.from(td.querySelectorAll("span"));
            if (spansBadge.some(sp => /^(NUEVO|REPOSICI[ÓO]N|POR LLEGAR|OCULTO)$/i.test(sp.textContent.trim()))) {
                return td;
            }
        }
        return celdas.find(td => {
            if (td.querySelector("input, img, button")) return false;
            const txt = td.textContent.trim();
            return txt === "" || /^(NUEVO|REPOSICI[ÓO]N|POR LLEGAR|OCULTO)(\s+(NUEVO|REPOSICI[ÓO]N|POR LLEGAR|OCULTO))*$/i.test(txt);
        });
    };

    const refrescarTablaGestor = (codigos, cambios) => {
        const setCod = new Set(codigos.map(c => String(c).trim().toLowerCase()));
        const listaProd = obtenerListaProductos();
        const mapaProd = new Map();
        listaProd.forEach(p => {
            if (p && p.codigo) mapaProd.set(String(p.codigo).trim().toLowerCase(), p);
        });

        const filas = Array.from(document.querySelectorAll("table tbody tr")).filter(tr => !tr.closest("#seccion-preview-catalogo"));
        filas.forEach(tr => {
            const cod = extraerCodigoFila(tr);
            const codLower = cod.toLowerCase();
            if (!codLower || !setCod.has(codLower)) return;

            const chk = tr.querySelector("input.chk-masiva-prod");
            if (chk) chk.checked = false;
            pintarEstiloFilaSeleccionada(tr, false);

            const prodActual = mapaProd.get(codLower) || {};
            const esNuevo = cambios.nuevo !== undefined ? cambios.nuevo : Boolean(prodActual.nuevo);
            const esRepo = cambios.reposicion !== undefined ? cambios.reposicion : Boolean(prodActual.reposicion);
            const esLlegar = cambios.por_llegar !== undefined ? cambios.por_llegar : Boolean(prodActual.por_llegar);
            const esOculto = cambios.ocultar_stock !== undefined ? cambios.ocultar_stock : Boolean(prodActual.ocultar_stock);

            const celdaEtiq = encontrarCeldaEtiquetas(tr);
            if (celdaEtiq) {
                const badges = [];
                if (esNuevo) badges.push(`<span style="background:#ef4444;color:#ffffff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:4px;">NUEVO</span>`);
                if (esRepo) badges.push(`<span style="background:#22c55e;color:#ffffff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:4px;">REPOSICIÓN</span>`);
                if (esLlegar) badges.push(`<span style="background:#3b82f6;color:#ffffff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:4px;">POR LLEGAR</span>`);
                if (esOculto) badges.push(`<span style="background:#374151;color:#ffffff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:4px;">OCULTO</span>`);
                celdaEtiq.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;">${badges.join("")}</div>`;
            }
        });
    };

    const resetearCheckboxesBarra = () => {
        Object.keys(checksTocados).forEach(k => {
            checksTocados[k] = false;
            estadoInicialChecks[k] = null;
        });
    };

            const actualizarContadoresYRedirigirPestana = async (cambios) => {
            const lista = obtenerListaProductos();
            if (lista.length > 0) {
                const totalNuevos = lista.filter(p => p && p.nuevo).length;
                const totalRepo = lista.filter(p => p && p.reposicion).length;
                const totalLlegar = lista.filter(p => p && p.por_llegar).length;
                const totalOcultos = lista.filter(p => p && p.ocultar_stock).length;

                // Actualizar textos de los botones de pestañas del Gestor
                document.querySelectorAll("button").forEach(btn => {
                    const txt = btn.textContent.trim();
                    if (/^Nuevos\s*\(\d+\)/i.test(txt)) btn.textContent = `Nuevos (${totalNuevos})`;
                    else if (/^Reposici[óo]n\s*\(\d+\)/i.test(txt)) btn.textContent = `Reposición (${totalRepo})`;
                    else if (/^Por Llegar\s*\(\d+\)/i.test(txt)) btn.textContent = `Por Llegar (${totalLlegar})`;
                    else if (/^Ocultos\s*\(\d+\)/i.test(txt)) btn.textContent = `Ocultos (${totalOcultos})`;
                });
            }

            // Si app.js expone su función de recarga de inventario, llamarla sin recargar toda la página
            const fnRecarga = window.cargarProductos || window.loadProducts || window.initApp || window.renderInventario || window.actualizarGestor;
            if (typeof fnRecarga === "function") {
                try { await fnRecarga(); } catch (_) {}
            }

            // Determinar a qué pestaña cambiar automáticamente según la etiqueta editada
            let patronDestino = null;
            if (cambios.nuevo === true) patronDestino = /^Nuevos\s*\(/i;
            else if (cambios.reposicion === true) patronDestino = /^Reposici[óo]n\s*\(/i;
            else if (cambios.por_llegar === true) patronDestino = /^Por Llegar\s*\(/i;
            else if (cambios.ocultar_stock === true) patronDestino = /^Ocultos\s*\(/i;
            else if (cambios.nuevo === false || cambios.reposicion === false || cambios.por_llegar === false || cambios.ocultar_stock === false) {
                // Si se quitó una etiqueta estando en su pestaña, volver a "Todos" o refrescar la pestaña actual
                const tabActiva = Array.from(document.querySelectorAll("button")).find(b =>
                    b.offsetParent !== null && /^(Nuevos|Reposici[óo]n|Por Llegar|Ocultos)\s*\(/i.test(b.textContent.trim()) &&
                    ((b.className || "").toLowerCase().includes("active") || (b.className || "").toLowerCase().includes("ring") || getComputedStyle(b).fontWeight >= 700)
                );
                if (tabActiva) {
                    tabActiva.click();
                    return;
                }
            }

            if (patronDestino) {
                const btnTab = Array.from(document.querySelectorAll("button")).find(b =>
                    b.offsetParent !== null && patronDestino.test(b.textContent.trim())
                );
                if (btnTab) {
                    btnTab.click();
                    return;
                }
            }

            // Forzar re-filtrado del buscador del Gestor para que app.js re-renderice con los nuevos datos
            const inputBuscar = Array.from(document.querySelectorAll("input[type='text'], input[type='search'], input:not([type])")).find(inp =>
                /buscar código|buscar codigo/i.test(inp.placeholder || "") && inp.offsetParent !== null
            );
            if (inputBuscar) {
                inputBuscar.dispatchEvent(new Event("input", { bubbles: true }));
            }
        };

        const aplicarEtiquetasMasivas = async (cambios) => {
        const codigos = Array.from(seleccionados);
        if (codigos.length === 0) return;

        const { url, key } = obtenerCredencialesSupabase();
        const barra = document.getElementById("barra-edicion-masiva");
        const estadoEl = document.getElementById("masiva-estado-txt");
        if (estadoEl) {
            estadoEl.dataset.mensajeTemporal = "1";
            estadoEl.textContent = `Guardando ${codigos.length} producto(s)...`;
        }
        if (barra) barra.style.opacity = "0.8";

        try {
            if (!url || !key) throw new Error("Faltan credenciales de Supabase");
            const headers = {
                "Content-Type": "application/json",
                "apikey": key,
                "Authorization": `Bearer ${key}`,
                "Prefer": "return=minimal"
            };

            const promesas = [];
            for (let i = 0; i < codigos.length; i += 35) {
                const loteRaw = codigos.slice(i, i + 35).map(c => `"${String(c).replace(/"/g, '\\"')}"`).join(",");
                promesas.push(fetch(`${url}/rest/v1/productos?codigo=in.(${encodeURIComponent(loteRaw)})`, {
                    method: "PATCH",
                    headers,
                    body: JSON.stringify(cambios)
                }));
            }

            const respuestas = await Promise.all(promesas);
            for (const resp of respuestas) {
                if (!resp.ok) {
                    const errTxt = await resp.text().catch(() => "");
                    throw new Error(`Supabase ${resp.status}: ${errTxt || resp.statusText}`);
                }
            }

            sincronizarProductosEnMemoria(codigos, cambios);
            seleccionados.clear();
            resetearCheckboxesBarra();
            document.querySelectorAll("input.chk-masiva-prod, #chk-masiva-todos").forEach(c => { c.checked = false; });
            refrescarTablaGestor(codigos, cambios);
                await actualizarContadoresYRedirigirPestana(cambios);
            if (estadoEl) {
                estadoEl.textContent = `Listo: ${codigos.length} actualizado(s).`;
                delete estadoEl.dataset.mensajeTemporal;
            }
            setTimeout(actualizarBarraMasiva, 1100);
        } catch (err) {
            console.error("Error en edición masiva:", err);
            if (estadoEl) {
                estadoEl.textContent = `Error: ${err.message}`;
                delete estadoEl.dataset.mensajeTemporal;
            }
        } finally {
            if (barra) barra.style.opacity = "1";
        }
    };

    const asegurarBarraFlotante = () => {
        if (document.getElementById("barra-edicion-masiva")) return;
        const barra = document.createElement("div");
        barra.id = "barra-edicion-masiva";
        barra.style.cssText = "display:none; position:fixed; bottom:18px; left:50%; transform:translateX(-50%); z-index:99999; width:min(96vw, 1180px); flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; background:#1F2421; color:#ffffff; padding:12px 18px; border-radius:10px; box-shadow:0 10px 28px rgba(0,0,0,0.45); border:1px solid #435B34; font-family:Arial,sans-serif; font-size:12px;";
        barra.innerHTML = `
            <div style="display:flex; align-items:center; gap:9px; flex-wrap:wrap;">
                <span style="color:#B3D2B5; display:inline-flex; align-items:center;">${SVG.etiqueta}</span>
                <strong style="font-size:12px; letter-spacing:0.3px;">EDICIÓN MASIVA</strong>
                <span id="masiva-count-badge" style="background:#435B34; color:#fff; padding:3px 10px; border-radius:999px; font-weight:700;">0 seleccionados</span>
                <button id="btn-seleccionar-todos-filtrados" type="button" style="display:none; background:#1d4ed8; color:#ffffff; border:none; border-radius:6px; padding:4px 10px; font-weight:700; cursor:pointer; align-items:center; gap:5px; font-size:11px;">
                    ${SVG.todos}<span>Seleccionar todos los filtrados</span>
                </button>
                <span id="masiva-estado-txt" style="color:#d1d5db; font-size:11px;"></span>
            </div>
            <div style="display:flex; align-items:center; gap:14px; flex-wrap:wrap;">
                <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer; background:#2d332f; padding:5px 10px; border-radius:6px; border:1px solid #4b5563; user-select:none;">
                    <input type="checkbox" id="chk-bar-nuevo" style="width:15px; height:15px; cursor:pointer; accent-color:#ef4444;">
                    <span style="font-weight:700; color:#fca5a5;">NUEVO</span>
                    <span id="cnt-bar-nuevo" style="color:#9ca3af; font-size:11px;"></span>
                </label>
                <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer; background:#2d332f; padding:5px 10px; border-radius:6px; border:1px solid #4b5563; user-select:none;">
                    <input type="checkbox" id="chk-bar-reposicion" style="width:15px; height:15px; cursor:pointer; accent-color:#22c55e;">
                    <span style="font-weight:700; color:#86efac;">REPOSICIÓN</span>
                    <span id="cnt-bar-reposicion" style="color:#9ca3af; font-size:11px;"></span>
                </label>
                <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer; background:#2d332f; padding:5px 10px; border-radius:6px; border:1px solid #4b5563; user-select:none;">
                    <input type="checkbox" id="chk-bar-porllegar" style="width:15px; height:15px; cursor:pointer; accent-color:#3b82f6;">
                    <span style="font-weight:700; color:#93c5fd;">POR LLEGAR</span>
                    <span id="cnt-bar-porllegar" style="color:#9ca3af; font-size:11px;"></span>
                </label>
                <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer; background:#2d332f; padding:5px 10px; border-radius:6px; border:1px solid #4b5563; user-select:none;">
                    <input type="checkbox" id="chk-bar-oculto" style="width:15px; height:15px; cursor:pointer; accent-color:#9ca3af;">
                    <span style="font-weight:700; color:#e5e7eb;">OCULTO</span>
                    <span id="cnt-bar-oculto" style="color:#9ca3af; font-size:11px;"></span>
                </label>
                <button id="btn-aplicar-etiquetas-masivas" type="button" style="background:#435B34; color:#ffffff; border:none; border-radius:6px; padding:7px 14px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:5px; font-size:12px;">
                    ${SVG.check}<span>Aplicar</span>
                </button>
                <button id="btn-limpiar-seleccion-masiva" type="button" style="background:#374151; color:#ffffff; border:none; border-radius:6px; padding:7px 10px; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; gap:4px; font-size:12px;">
                    ${SVG.limpiar}<span>Limpiar</span>
                </button>
            </div>
        `;
        document.body.appendChild(barra);

        const vincularCheck = (id, campo) => {
            const el = document.getElementById(id);
            if (!el) return;
            el.addEventListener("change", () => {
                checksTocados[campo] = true;
                el.indeterminate = false;
                const lbl = el.closest("label");
                if (lbl) lbl.style.borderColor = "#86efac";
            });
        };
        vincularCheck("chk-bar-nuevo", "nuevo");
        vincularCheck("chk-bar-reposicion", "reposicion");
        vincularCheck("chk-bar-porllegar", "por_llegar");
        vincularCheck("chk-bar-oculto", "ocultar_stock");

        document.getElementById("btn-seleccionar-todos-filtrados").addEventListener("click", () => {
            const filtrados = obtenerFiltradosGestorCompletos();
            filtrados.forEach(p => {
                if (p && p.codigo) seleccionados.add(String(p.codigo).trim());
            });
            resetearCheckboxesBarra();
            document.querySelectorAll("table tbody tr").forEach(tr => {
                if (tr.closest("#seccion-preview-catalogo")) return;
                const chk = tr.querySelector("input.chk-masiva-prod");
                if (chk && seleccionados.has(chk.value)) {
                    chk.checked = true;
                    pintarEstiloFilaSeleccionada(tr, true);
                }
            });
            actualizarBarraMasiva();
        });

        document.getElementById("btn-aplicar-etiquetas-masivas").addEventListener("click", () => {
            const cambios = {};
            const mapCampos = [
                { campo: "nuevo", id: "chk-bar-nuevo" },
                { campo: "reposicion", id: "chk-bar-reposicion" },
                { campo: "por_llegar", id: "chk-bar-porllegar" },
                { campo: "ocultar_stock", id: "chk-bar-oculto" }
            ];
            mapCampos.forEach(({ campo, id }) => {
                const el = document.getElementById(id);
                if (el && checksTocados[campo] && !el.indeterminate) {
                    cambios[campo] = el.checked;
                }
            });

            if (Object.keys(cambios).length === 0) {
                const st = document.getElementById("masiva-estado-txt");
                if (st) {
                    st.dataset.mensajeTemporal = "1";
                    st.textContent = "Marca o desmarca algún checkbox antes de Aplicar.";
                }
                return;
            }
            aplicarEtiquetasMasivas(cambios);
        });

        document.getElementById("btn-limpiar-seleccion-masiva").addEventListener("click", () => {
            seleccionados.clear();
            resetearCheckboxesBarra();
            document.querySelectorAll("input.chk-masiva-prod, #chk-masiva-todos").forEach(c => { c.checked = false; });
            document.querySelectorAll("table tbody tr").forEach(tr => {
                if (!tr.closest("#seccion-preview-catalogo")) pintarEstiloFilaSeleccionada(tr, false);
            });
            actualizarBarraMasiva();
        });
    };

    // Agregar botón para quitar el límite de 50 filas en el paginador inferior del Gestor
    const asegurarBotonSinLimite = (tabla) => {
        const btnSiguiente = Array.from(document.querySelectorAll("button")).find(b =>
            b.offsetParent !== null && /^Siguiente$/i.test(b.textContent.trim())
        );
        if (!btnSiguiente || document.getElementById("btn-ver-sin-limite-gestor")) return;

        const btnTodos = document.createElement("button");
        btnTodos.id = "btn-ver-sin-limite-gestor";
        btnTodos.type = "button";
        btnTodos.textContent = "Ver todos (sin límite de 50)";
        btnTodos.style.cssText = "margin-left:10px; background:#1F2421; color:#ffffff; border:none; border-radius:6px; padding:5px 12px; font-size:12px; font-weight:600; cursor:pointer;";

        btnTodos.addEventListener("click", () => {
            const filtrados = obtenerFiltradosGestorCompletos();
            const tbody = tabla.querySelector("tbody");
            if (!tbody || filtrados.length === 0) return;

            const filasActuales = Array.from(tbody.querySelectorAll("tr"));
            if (filasActuales.length === 0) return;
            const plantilla = filasActuales[0];

            // Construir filas faltantes clonando el formato exacto de la tabla del gestor
            const codigosYaEnTabla = new Set(filasActuales.map(tr => extraerCodigoFila(tr).toLowerCase()));
            const frag = document.createDocumentFragment();

            filtrados.forEach(p => {
                const cod = String(p.codigo || "").trim();
                if (!cod || codigosYaEnTabla.has(cod.toLowerCase())) return;

                const tr = plantilla.cloneNode(true);
                tr.dataset.filaExtraSinLimite = "1";
                const chkOld = tr.querySelector("input.chk-masiva-prod");
                if (chkOld) {
                    chkOld.value = cod;
                    chkOld.checked = seleccionados.has(cod);
                    chkOld.onchange = () => {
                        if (chkOld.checked) seleccionados.add(cod);
                        else seleccionados.delete(cod);
                        pintarEstiloFilaSeleccionada(tr, chkOld.checked);
                        resetearCheckboxesBarra();
                        actualizarBarraMasiva();
                    };
                }

                const celdas = Array.from(tr.children);
                // Ajustar foto, código, marca, categoría, subcategoría, etiquetas, descripción y precio
                const img = tr.querySelector("img");
                if (img && typeof SupabaseService !== "undefined") {
                    const imgName = p.imagen ? String(p.imagen).trim() : `${cod}.jpg`;
                    img.src = SupabaseService.getImageUrl(/\.(jpg|jpeg|png|webp)$/i.test(imgName) ? imgName : `${imgName}.jpg`);
                }

                // Localizar celdas de texto
                const celdasTexto = celdas.filter(td => !td.querySelector("input, img, button"));
                if (celdasTexto[0]) celdasTexto[0].textContent = cod;
                if (celdasTexto[1]) celdasTexto[1].textContent = p.marca || "";
                if (celdasTexto[2]) celdasTexto[2].textContent = p.categoria || "";
                if (celdasTexto[3]) celdasTexto[3].textContent = p.subcategoria || "";

                const celdaEtiq = encontrarCeldaEtiquetas(tr);
                if (celdaEtiq) {
                    const badges = [];
                    if (p.nuevo) badges.push(`<span style="background:#ef4444;color:#ffffff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:4px;">NUEVO</span>`);
                    if (p.reposicion) badges.push(`<span style="background:#22c55e;color:#ffffff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:4px;">REPOSICIÓN</span>`);
                    if (p.por_llegar) badges.push(`<span style="background:#3b82f6;color:#ffffff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:4px;">POR LLEGAR</span>`);
                    if (p.ocultar_stock) badges.push(`<span style="background:#374151;color:#ffffff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:4px;">OCULTO</span>`);
                    celdaEtiq.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;">${badges.join("")}</div>`;
                }

                const tdDesc = celdasTexto.find(td => td !== celdasTexto[0] && td !== celdasTexto[1] && td !== celdasTexto[2] && td !== celdasTexto[3] && td !== celdaEtiq && !/^\$/.test(td.textContent.trim()));
                if (tdDesc) tdDesc.textContent = String(p.descripcion || "").replace(/\s+/g, " ").trim();

                const tdPrecio = celdasTexto.find(td => /^\$/.test(td.textContent.trim()));
                if (tdPrecio) tdPrecio.textContent = `$${Number(p.general || 0).toFixed(2)}`;

                pintarEstiloFilaSeleccionada(tr, seleccionados.has(cod));
                frag.appendChild(tr);
            });

            tbody.appendChild(frag);
            btnTodos.textContent = `Mostrando todos (${filtrados.length})`;
            btnTodos.style.background = "#435B34";
        });

        btnSiguiente.parentNode.appendChild(btnTodos);
    };

    const inyectarSoloEnGestor = () => {
        asegurarBarraFlotante();
        if (!gestorEstaAbierto()) {
            actualizarBarraMasiva();
            return;
        }

        const tabla = Array.from(document.querySelectorAll("table")).find(t => !t.closest("#seccion-preview-catalogo") && t.offsetParent !== null);
        if (!tabla) {
            actualizarBarraMasiva();
            return;
        }

        asegurarBotonSinLimite(tabla);

        const theadRow = tabla.querySelector("thead tr");
        if (theadRow && !theadRow.querySelector("#chk-masiva-todos")) {
            const th = document.createElement("th");
            th.style.cssText = "width:34px; text-align:center; padding:8px 4px;";
            th.innerHTML = `<input type="checkbox" id="chk-masiva-todos" title="Seleccionar visibles" style="cursor:pointer; width:15px; height:15px;">`;
            theadRow.insertBefore(th, theadRow.firstChild);

            th.querySelector("#chk-masiva-todos").addEventListener("change", (e) => {
                const checked = e.target.checked;
                tabla.querySelectorAll("tbody tr").forEach(tr => {
                    const chk = tr.querySelector("input.chk-masiva-prod");
                    if (!chk) return;
                    chk.checked = checked;
                    if (checked) seleccionados.add(chk.value);
                    else seleccionados.delete(chk.value);
                    pintarEstiloFilaSeleccionada(tr, checked);
                });
                resetearCheckboxesBarra();
                actualizarBarraMasiva();
            });
        }

        const filas = Array.from(tabla.querySelectorAll("tbody tr"));
        filas.forEach(tr => {
            const existingChk = tr.querySelector("input.chk-masiva-prod");
            if (existingChk) {
                const marcado = seleccionados.has(existingChk.value);
                existingChk.checked = marcado;
                pintarEstiloFilaSeleccionada(tr, marcado);
                return;
            }
            const codigo = extraerCodigoFila(tr);
            if (!codigo) return;

            const tdChk = document.createElement("td");
            tdChk.style.cssText = "text-align:center; padding:6px 4px; vertical-align:middle;";
            const chk = document.createElement("input");
            chk.type = "checkbox";
            chk.className = "chk-masiva-prod";
            chk.value = codigo;
            chk.checked = seleccionados.has(codigo);
            chk.style.cssText = "cursor:pointer; width:15px; height:15px;";

            chk.addEventListener("change", () => {
                if (chk.checked) seleccionados.add(codigo);
                else seleccionados.delete(codigo);
                pintarEstiloFilaSeleccionada(tr, chk.checked);
                resetearCheckboxesBarra();
                actualizarBarraMasiva();
            });

            tdChk.appendChild(chk);
            tr.insertBefore(tdChk, tr.firstChild);
            pintarEstiloFilaSeleccionada(tr, chk.checked);
        });

        actualizarBarraMasiva();
    };

    let timerObs = null;
    const observer = new MutationObserver(() => {
        if (!gestorEstaAbierto() && seleccionados.size === 0) return;
        clearTimeout(timerObs);
        timerObs = setTimeout(inyectarSoloEnGestor, 150);
    });

    const arrancar = () => {
        observer.observe(document.body, { childList: true, subtree: true });
        document.addEventListener("click", (e) => {
            if (e.target && e.target.closest("button")) {
                setTimeout(inyectarSoloEnGestor, 140);
            }
        });
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", arrancar);
    } else {
        arrancar();
    }
})();

