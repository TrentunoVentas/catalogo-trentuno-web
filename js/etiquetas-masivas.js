// Módulo independiente de Edición Masiva de Etiquetas (v11)
// Sincronización precisa de badges (incluido NUEVO) y selección estable en el Gestor de Inventario Total
(function () {
    const SVG = {
        etiqueta: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;flex-shrink:0;"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>`,
        check: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;flex-shrink:0;"><polyline points="20 6 9 17 4 12"/></svg>`,
        limpiar: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;flex-shrink:0;"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`
    };

    const seleccionados = new Set();

    window._productosPreviewCaptura = window._productosPreviewCaptura || [];
    window._credencialesSupabaseCapturadas = window._credencialesSupabaseCapturadas || null;

    if (!window._fetchPreviewInstalado && typeof window.fetch === "function") {
        window._fetchPreviewInstalado = true;
        const fetchOriginal = window.fetch.bind(window);
        window.fetch = async (...args) => {
            const resp = await fetchOriginal(...args);
            try {
                const reqUrl = typeof args[0] === "string" ? args[0] : (args[0]?.url || "");
                if (reqUrl.includes("supabase.co")) {
                    const mU = reqUrl.match(/https:\/\/[a-z0-9-]+\.supabase\.co/);
                    const opts = args[1] || {};
                    const hdrs = opts.headers || {};
                    const apiKey = hdrs.apikey || hdrs.Apikey || (typeof hdrs.get === "function" ? hdrs.get("apikey") : "");
                    if (mU || apiKey) {
                        window._credencialesSupabaseCapturadas = {
                            url: (window._credencialesSupabaseCapturadas && window._credencialesSupabaseCapturadas.url) || (mU ? mU[0] : ""),
                            key: (window._credencialesSupabaseCapturadas && window._credencialesSupabaseCapturadas.key) || apiKey || ""
                        };
                    }
                }
                if (reqUrl.includes("/rest/v1/productos") && resp.ok) {
                    const clon = resp.clone();
                    clon.json().then(data => {
                        if (Array.isArray(data) && data.length > 0 && data[0] && "codigo" in data[0]) {
                            window._productosPreviewCaptura = data;
                            window.dispatchEvent(new Event("trentuno:productos-listos"));
                        }
                    }).catch(() => {});
                }
            } catch (_) {}
            return resp;
        };
    }

    const gestorEstaAbierto = () => {
        const nodes = Array.from(document.querySelectorAll("div, h2, h3, span"));
        return nodes.some(el => {
            if (!/GESTOR DE INVENTARIO TOTAL/i.test(el.textContent) || el.textContent.trim().length > 50) return false;
            const rect = el.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
        });
    };

    const obtenerListaProductos = () => {
        const candidatas = [window._productosPreviewCaptura, window.productosGlobal, window.allProducts, window.productos];
        for (const arr of candidatas) {
            if (Array.isArray(arr) && arr.length > 0) return arr;
        }
        for (const key of Object.keys(window)) {
            if (key === "_productosPreviewCaptura") continue;
            try {
                const val = window[key];
                if (Array.isArray(val) && val.length > 10 && val[0] && typeof val[0] === "object" && "codigo" in val[0]) {
                    window._productosPreviewCaptura = val;
                    return val;
                }
            } catch (_) {}
        }
        return [];
    };

    const obtenerCredencialesSupabase = () => {
        let url = "";
        let key = "";

        if (typeof SUPABASE_CONFIG !== "undefined" && SUPABASE_CONFIG) {
            url = SUPABASE_CONFIG.URL || SUPABASE_CONFIG.url || "";
            key = SUPABASE_CONFIG.ANON_KEY || SUPABASE_CONFIG.anonKey || SUPABASE_CONFIG.key || "";
        }

        if ((!url || !key) && window._credencialesSupabaseCapturadas) {
            url = url || window._credencialesSupabaseCapturadas.url || "";
            key = key || window._credencialesSupabaseCapturadas.key || "";
        }

        if (!url || !key) {
            const scripts = Array.from(document.querySelectorAll("script"));
            for (const s of scripts) {
                const txt = s.textContent || "";
                if (!url) {
                    const mU = txt.match(/https:\/\/[a-z0-9-]+\.supabase\.co/);
                    if (mU) url = mU[0];
                }
                if (!key) {
                    const mK = txt.match(/sb_publishable_[A-Za-z0-9_-]+|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/);
                    if (mK) key = mK[0];
                }
            }
        }

        return { url, key };
    };

    const sincronizarProductosEnMemoria = (codigos, cambios) => {
        const setCod = new Set(codigos.map(c => String(c).trim()));
        const arraysCandidatos = [window._productosPreviewCaptura, window.productosGlobal, window.allProducts, window.productos];
        arraysCandidatos.forEach(arr => {
            if (Array.isArray(arr)) {
                arr.forEach(p => {
                    if (p && setCod.has(String(p.codigo).trim())) {
                        Object.assign(p, cambios);
                    }
                });
            }
        });
        window.dispatchEvent(new Event("trentuno:productos-listos"));
    };

    const obtenerConteosSeleccion = () => {
        const lista = obtenerListaProductos();
        const mapa = new Map();
        lista.forEach(p => {
            if (p && p.codigo) mapa.set(String(p.codigo).trim(), p);
        });

        let conRepo = 0, conNuevo = 0, conLlegar = 0, conOculto = 0;
        seleccionados.forEach(cod => {
            const p = mapa.get(String(cod).trim());
            if (p) {
                if (p.reposicion) conRepo++;
                if (p.nuevo) conNuevo++;
                if (p.por_llegar) conLlegar++;
                if (p.ocultar_stock) conOculto++;
            } else {
                const fila = Array.from(document.querySelectorAll("table tbody tr")).find(tr => {
                    const chk = tr.querySelector("input.chk-masiva-prod");
                    return chk && String(chk.value).trim() === String(cod).trim();
                });
                if (fila) {
                    const txt = fila.textContent.toUpperCase();
                    if (txt.includes("REPOSICIÓN") || txt.includes("REPOSICION")) conRepo++;
                    if (txt.includes("NUEVO")) conNuevo++;
                    if (txt.includes("POR LLEGAR")) conLlegar++;
                    if (txt.includes("OCULTO")) conOculto++;
                }
            }
        });
        return { total: seleccionados.size, conRepo, conNuevo, conLlegar, conOculto };
    };

    const resumirEtiquetasSeleccionadas = () => {
        const { conRepo, conNuevo, conLlegar, conOculto } = obtenerConteosSeleccion();
        const partes = [];
        if (conNuevo > 0) partes.push(`${conNuevo} Nuevo`);
        if (conRepo > 0) partes.push(`${conRepo} Reposición`);
        if (conLlegar > 0) partes.push(`${conLlegar} Por llegar`);
        if (conOculto > 0) partes.push(`${conOculto} Oculto`);
        return partes.length > 0 ? partes.join(" · ") : "Sin etiquetas activas";
    };

    const actualizarEtiquetasEnSelectores = () => {
        const { total, conRepo, conNuevo, conLlegar, conOculto } = obtenerConteosSeleccion();
        const mapConfig = [
            { id: "masiva-sel-nuevo", base: "Nuevo: Sin cambio", count: conNuevo },
            { id: "masiva-sel-reposicion", base: "Reposición: Sin cambio", count: conRepo },
            { id: "masiva-sel-porllegar", base: "Por llegar: Sin cambio", count: conLlegar },
            { id: "masiva-sel-oculto", base: "Oculto: Sin cambio", count: conOculto }
        ];
        mapConfig.forEach(({ id, base, count }) => {
            const sel = document.getElementById(id);
            const opt0 = sel && sel.options ? sel.options[0] : null;
            if (opt0) {
                opt0.textContent = total > 0 ? `${base} (${count}/${total})` : base;
            }
        });
    };

    const actualizarEstiloSelects = () => {
        ["masiva-sel-nuevo", "masiva-sel-reposicion", "masiva-sel-porllegar", "masiva-sel-oculto"].forEach(id => {
            const sel = document.getElementById(id);
            if (!sel) return;
            const activo = sel.value !== "";
            sel.style.borderColor = activo ? "#86efac" : "#6b7280";
            sel.style.background = activo ? "#1e3a29" : "#2d332f";
        });
    };

    const actualizarBarraMasiva = () => {
        const barra = document.getElementById("barra-edicion-masiva");
        if (!barra) return;
        const abierto = gestorEstaAbierto();
        const countEl = document.getElementById("masiva-count-badge");
        const estadoEl = document.getElementById("masiva-estado-txt");

        if (!abierto || seleccionados.size === 0) {
            barra.style.display = "none";
            return;
        }

        actualizarEtiquetasEnSelectores();
        if (countEl) countEl.textContent = `${seleccionados.size} seleccionado${seleccionados.size === 1 ? "" : "s"}`;
        if (estadoEl && !estadoEl.dataset.mensajeTemporal) {
            estadoEl.textContent = resumirEtiquetasSeleccionadas();
        }
        barra.style.display = "flex";
    };

    const encontrarCeldaEtiquetas = (tr) => {
        const celdas = Array.from(tr.children);
        for (const td of celdas) {
            if (td.querySelector("input.chk-masiva-prod")) continue;
            if (td.querySelector("img")) continue;
            if (/Editar/i.test(td.textContent) || td.querySelector("button")) continue;
            const spansBadge = Array.from(td.querySelectorAll("span"));
            if (spansBadge.some(sp => /^(NUEVO|REPOSICI[ÓO]N|POR LLEGAR|OCULTO)$/i.test(sp.textContent.trim()))) {
                return td;
            }
        }
        return celdas.find(td => {
            if (td.querySelector("input.chk-masiva-prod") || td.querySelector("img") || td.querySelector("button")) return false;
            const txt = td.textContent.trim();
            return txt === "" || /^(NUEVO|REPOSICI[ÓO]N|POR LLEGAR|OCULTO)(\s+(NUEVO|REPOSICI[ÓO]N|POR LLEGAR|OCULTO))*$/i.test(txt);
        });
    };

            const extraerCodigoFila = (tr) => {
            const chk = tr.querySelector("input.chk-masiva-prod");
            if (chk && chk.value) return String(chk.value).trim();
            const celdas = Array.from(tr.children);
            for (const td of celdas) {
                if (td.querySelector("input, img, button")) continue;
                const txt = td.textContent.trim();
                if (/^[A-Z0-9][A-Z0-9._-]{1,28}$/i.test(txt)) {
                    return txt;
                }
            }
            return "";
        };

        const refrescarTablaGestor = (codigos, cambios) => {
        const setCod = new Set(codigos.map(c => String(c).trim()));
        const listaProd = obtenerListaProductos();
        const mapaProd = new Map();
        listaProd.forEach(p => {
            if (p && p.codigo) mapaProd.set(String(p.codigo).trim(), p);
        });

        const filas = Array.from(document.querySelectorAll("table tbody tr")).filter(tr => !tr.closest("#seccion-preview-catalogo"));
        filas.forEach(tr => {
            const chk = tr.querySelector("input.chk-masiva-prod");
            const cod = chk ? String(chk.value).trim() : "";
            if (!cod || !setCod.has(cod)) return;
            if (chk) chk.checked = false;

            const prodActual = mapaProd.get(cod) || {};
            const esNuevo = cambios.nuevo !== undefined ? cambios.nuevo : Boolean(prodActual.nuevo);
            const esRepo = cambios.reposicion !== undefined ? cambios.reposicion : Boolean(prodActual.reposicion);
            const esLlegar = cambios.por_llegar !== undefined ? cambios.por_llegar : Boolean(prodActual.por_llegar);
            const esOculto = cambios.ocultar_stock !== undefined ? cambios.ocultar_stock : Boolean(prodActual.ocultar_stock);

            const celdaEtiq = encontrarCeldaEtiquetas(tr);
            if (celdaEtiq) {
                const badges = [];
                if (esNuevo) badges.push(`<span style="background:#ef4444;color:#ffffff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:4px;letter-spacing:0.3px;">NUEVO</span>`);
                if (esRepo) badges.push(`<span style="background:#22c55e;color:#ffffff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:4px;letter-spacing:0.3px;">REPOSICIÓN</span>`);
                if (esLlegar) badges.push(`<span style="background:#3b82f6;color:#ffffff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:4px;letter-spacing:0.3px;">POR LLEGAR</span>`);
                if (esOculto) badges.push(`<span style="background:#374151;color:#ffffff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:4px;letter-spacing:0.3px;">OCULTO</span>`);
                celdaEtiq.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;">${badges.join("")}</div>`;
            }
        });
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
            if (!url || !key) {
                throw new Error("Faltan URL o clave de Supabase");
            }

            const headers = {
                "Content-Type": "application/json",
                "apikey": key,
                "Authorization": `Bearer ${key}`,
                "Prefer": "return=minimal"
            };

            let guardados = 0;
            for (let i = 0; i < codigos.length; i += 25) {
                const loteRaw = codigos.slice(i, i + 25).map(c => `"${String(c).replace(/"/g, '\\"')}"`).join(",");
                const endpoint = `${url}/rest/v1/productos?codigo=in.(${encodeURIComponent(loteRaw)})`;
                const resp = await fetch(endpoint, {
                    method: "PATCH",
                    headers,
                    body: JSON.stringify(cambios)
                });

                if (!resp.ok) {
                    const errTxt = await resp.text().catch(() => "");
                    throw new Error(`Supabase ${resp.status}: ${errTxt || resp.statusText}`);
                }
                guardados += codigos.slice(i, i + 25).length;
            }

            sincronizarProductosEnMemoria(codigos, cambios);
            seleccionados.clear();
            document.querySelectorAll("input.chk-masiva-prod, #chk-masiva-todos").forEach(c => { c.checked = false; });
            ["masiva-sel-nuevo", "masiva-sel-reposicion", "masiva-sel-porllegar", "masiva-sel-oculto"].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = "";
            });
            actualizarEstiloSelects();
            refrescarTablaGestor(codigos, cambios);
            if (estadoEl) {
                estadoEl.textContent = `Listo: ${guardados} actualizado(s).`;
                delete estadoEl.dataset.mensajeTemporal;
            }
            setTimeout(actualizarBarraMasiva, 1600);
        } catch (err) {
            console.error("Error en edición masiva:", err);
            if (estadoEl) {
                estadoEl.textContent = `Error: ${err.message || "no se pudo actualizar"}`;
                delete estadoEl.dataset.mensajeTemporal;
            }
        } finally {
            if (barra) barra.style.opacity = "1";
        }
    };

    const limpiarControlesFueraDelGestor = () => {
        document.querySelectorAll("#seccion-preview-catalogo .chk-masiva-prod, #seccion-preview-catalogo #chk-masiva-todos").forEach(el => {
            const tdOrTh = el.closest("td, th");
            if (tdOrTh) tdOrTh.remove();
            else el.remove();
        });
    };

    const asegurarBarraFlotante = () => {
        if (document.getElementById("barra-edicion-masiva")) return;
        const barra = document.createElement("div");
        barra.id = "barra-edicion-masiva";
        barra.style.cssText = "display:none; position:fixed; bottom:18px; left:50%; transform:translateX(-50%); z-index:99999; width:min(96vw, 1140px); flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; background:#1F2421; color:#ffffff; padding:11px 16px; border-radius:10px; box-shadow:0 10px 28px rgba(0,0,0,0.45); border:1px solid #435B34; font-family:Arial,sans-serif; font-size:12px;";
        barra.innerHTML = `
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                <span style="color:#B3D2B5; display:inline-flex; align-items:center;">${SVG.etiqueta}</span>
                <strong style="font-size:12px; letter-spacing:0.3px;">EDICIÓN MASIVA</strong>
                <span id="masiva-count-badge" style="background:#435B34; color:#fff; padding:2px 9px; border-radius:999px; font-weight:700;">0 seleccionados</span>
                <span id="masiva-estado-txt" style="color:#d1d5db; font-size:11px;"></span>
            </div>
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                <select id="masiva-sel-nuevo" style="background:#2d332f; color:#fff; border:1px solid #6b7280; border-radius:6px; padding:6px 8px; font-size:12px; cursor:pointer;">
                    <option value="">Nuevo: Sin cambio</option>
                    <option value="true">Marcar NUEVO</option>
                    <option value="false">Quitar NUEVO</option>
                </select>
                <select id="masiva-sel-reposicion" style="background:#2d332f; color:#fff; border:1px solid #6b7280; border-radius:6px; padding:6px 8px; font-size:12px; cursor:pointer;">
                    <option value="">Reposición: Sin cambio</option>
                    <option value="true">Marcar REPOSICIÓN</option>
                    <option value="false">Quitar REPOSICIÓN</option>
                </select>
                <select id="masiva-sel-porllegar" style="background:#2d332f; color:#fff; border:1px solid #6b7280; border-radius:6px; padding:6px 8px; font-size:12px; cursor:pointer;">
                    <option value="">Por llegar: Sin cambio</option>
                    <option value="true">Marcar POR LLEGAR</option>
                    <option value="false">Quitar POR LLEGAR</option>
                </select>
                <select id="masiva-sel-oculto" style="background:#2d332f; color:#fff; border:1px solid #6b7280; border-radius:6px; padding:6px 8px; font-size:12px; cursor:pointer;">
                    <option value="">Oculto: Sin cambio</option>
                    <option value="true">Marcar OCULTO</option>
                    <option value="false">Quitar OCULTO</option>
                </select>
                <button id="btn-aplicar-etiquetas-masivas" type="button" style="background:#435B34; color:#ffffff; border:none; border-radius:6px; padding:6px 13px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:5px; font-size:12px;">
                    ${SVG.check}<span>Aplicar</span>
                </button>
                <button id="btn-limpiar-seleccion-masiva" type="button" style="background:#374151; color:#ffffff; border:none; border-radius:6px; padding:6px 10px; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; gap:4px; font-size:12px;">
                    ${SVG.limpiar}<span>Limpiar</span>
                </button>
            </div>
        `;
        document.body.appendChild(barra);

        ["masiva-sel-nuevo", "masiva-sel-reposicion", "masiva-sel-porllegar", "masiva-sel-oculto"].forEach(id => {
            document.getElementById(id)?.addEventListener("change", actualizarEstiloSelects);
        });

        document.getElementById("btn-aplicar-etiquetas-masivas").addEventListener("click", () => {
            const cambios = {};
            const vNuevo = document.getElementById("masiva-sel-nuevo").value;
            const vRepo = document.getElementById("masiva-sel-reposicion").value;
            const vLleg = document.getElementById("masiva-sel-porllegar").value;
            const vOcul = document.getElementById("masiva-sel-oculto").value;

            if (vNuevo !== "") cambios.nuevo = vNuevo === "true";
            if (vRepo !== "") cambios.reposicion = vRepo === "true";
            if (vLleg !== "") cambios.por_llegar = vLleg === "true";
            if (vOcul !== "") cambios.ocultar_stock = vOcul === "true";

            if (Object.keys(cambios).length === 0) {
                const st = document.getElementById("masiva-estado-txt");
                if (st) {
                    st.dataset.mensajeTemporal = "1";
                    st.textContent = "Elige Marcar o Quitar en alguna etiqueta (ej. Nuevo).";
                }
                return;
            }
            aplicarEtiquetasMasivas(cambios);
        });

        document.getElementById("btn-limpiar-seleccion-masiva").addEventListener("click", () => {
            seleccionados.clear();
            ["masiva-sel-nuevo", "masiva-sel-reposicion", "masiva-sel-porllegar", "masiva-sel-oculto"].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = "";
            });
            actualizarEstiloSelects();
            document.querySelectorAll("input.chk-masiva-prod, #chk-masiva-todos").forEach(c => { c.checked = false; });
            actualizarBarraMasiva();
        });
    };

    const inyectarSoloEnGestor = () => {
        limpiarControlesFueraDelGestor();
        asegurarBarraFlotante();

        if (!gestorEstaAbierto()) {
            actualizarBarraMasiva();
            return;
        }

        const encabezadoGestor = Array.from(document.querySelectorAll("div, h2, h3, span")).find(el =>
            /GESTOR DE INVENTARIO TOTAL/i.test(el.textContent) && el.textContent.trim().length < 50
        );
        const contenedorGestor = encabezadoGestor
            ? (encabezadoGestor.closest("div.fixed, div[class*='modal'], section, div.bg-white") || document.body)
            : document.body;

        const tabla = Array.from(contenedorGestor.querySelectorAll("table")).find(t => !t.closest("#seccion-preview-catalogo"));
        if (!tabla) {
            actualizarBarraMasiva();
            return;
        }

        const theadRow = tabla.querySelector("thead tr");
        if (theadRow && !theadRow.querySelector("#chk-masiva-todos")) {
            const th = document.createElement("th");
            th.style.cssText = "width:34px; text-align:center; padding:8px 4px;";
            th.innerHTML = `<input type="checkbox" id="chk-masiva-todos" title="Seleccionar visibles" style="cursor:pointer; width:15px; height:15px;">`;
            theadRow.insertBefore(th, theadRow.firstChild);

            th.querySelector("#chk-masiva-todos").addEventListener("change", (e) => {
                const checked = e.target.checked;
                tabla.querySelectorAll("tbody input.chk-masiva-prod").forEach(chk => {
                    chk.checked = checked;
                    if (checked) seleccionados.add(chk.value);
                    else seleccionados.delete(chk.value);
                });
                actualizarBarraMasiva();
            });
        }

        const filas = Array.from(tabla.querySelectorAll("tbody tr"));
        filas.forEach(tr => {
            if (tr.querySelector("input.chk-masiva-prod")) return;
            const celdas = Array.from(tr.children);
            const tdCodigo = celdas.find(td => {
                const t = td.textContent.trim();
                return t.length > 0 && t.length < 30 && !/^\$/.test(t) && !/Editar/i.test(t) && !td.querySelector("img");
            });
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
                actualizarBarraMasiva();
            });

            tdChk.appendChild(chk);
            tr.insertBefore(tdChk, tr.firstChild);
        });

        actualizarBarraMasiva();
    };

    let timerObs = null;
    const observer = new MutationObserver(() => {
        clearTimeout(timerObs);
        timerObs = setTimeout(inyectarSoloEnGestor, 120);
    });

    const arrancar = () => {
        observer.observe(document.body, { childList: true, subtree: true });
        inyectarSoloEnGestor();
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", arrancar);
    } else {
        arrancar();
    }
})();


