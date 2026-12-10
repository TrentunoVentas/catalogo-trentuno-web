// Módulo independiente de Edición Masiva de Etiquetas en Gestor de Inventario Total
// No modifica app.js ni pdf-generator.js
(function () {
    const SVG = {
        etiqueta: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;flex-shrink:0;"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>`,
        check: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;flex-shrink:0;"><polyline points="20 6 9 17 4 12"/></svg>`,
        limpiar: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;flex-shrink:0;"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`
    };

    const seleccionados = new Set();

    const obtenerCredencialesSupabase = () => {
        if (window.CONFIG_SUPABASE && window.CONFIG_SUPABASE.url && window.CONFIG_SUPABASE.anonKey) {
            return { url: window.CONFIG_SUPABASE.url, key: window.CONFIG_SUPABASE.anonKey };
        }
        const scripts = Array.from(document.querySelectorAll("script"));
        for (const s of scripts) {
            const txt = s.textContent || "";
            const mUrl = txt.match(/https:\/\/[a-z0-9-]+\.supabase\.co/);
            const mKey = txt.match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/);
            if (mUrl && mKey) return { url: mUrl[0], key: mKey[0] };
        }
        if (typeof SupabaseService !== "undefined") {
            const sample = SupabaseService.getImageUrl("test.jpg") || "";
            const mUrl = sample.match(/https:\/\/[a-z0-9-]+\.supabase\.co/);
            if (mUrl) return { url: mUrl[0], key: "" };
        }
        return { url: "", key: "" };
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

    const aplicarEtiquetasMasivas = async (cambios) => {
        const codigos = Array.from(seleccionados);
        if (codigos.length === 0) return;

        const { url, key } = obtenerCredencialesSupabase();
        const barra = document.getElementById("barra-edicion-masiva");
        const estadoEl = document.getElementById("masiva-estado-txt");
        if (estadoEl) estadoEl.textContent = `Actualizando ${codigos.length} producto(s)...`;
        if (barra) barra.style.opacity = "0.75";

        try {
            let actualizadoOk = false;

            if (typeof SupabaseService !== "undefined") {
                if (typeof SupabaseService.actualizarProducto === "function") {
                    for (const cod of codigos) {
                        await SupabaseService.actualizarProducto(cod, cambios);
                    }
                    actualizadoOk = true;
                } else if (typeof SupabaseService.updateProducto === "function") {
                    for (const cod of codigos) {
                        await SupabaseService.updateProducto(cod, cambios);
                    }
                    actualizadoOk = true;
                }
            }

            if (!actualizadoOk && url) {
                const headers = {
                    "Content-Type": "application/json",
                    "Prefer": "return=minimal"
                };
                if (key) {
                    headers["apikey"] = key;
                    headers["Authorization"] = `Bearer ${key}`;
                }
                // Actualizar en lotes de 40 códigos mediante filtro `in`
                for (let i = 0; i < codigos.length; i += 40) {
                    const lote = codigos.slice(i, i + 40).map(c => `"${encodeURIComponent(c)}"`).join(",");
                    const resp = await fetch(`${url}/rest/v1/productos?codigo=in.(${lote})`, {
                        method: "PATCH",
                        headers,
                        body: JSON.stringify(cambios)
                    });
                    if (!resp.ok) {
                        throw new Error(`HTTP ${resp.status}`);
                    }
                }
                actualizadoOk = true;
            }

            if (actualizadoOk) {
                sincronizarProductosEnMemoria(codigos, cambios);
                seleccionados.clear();
                actualizarBarraMasiva();
                if (estadoEl) estadoEl.textContent = `Listo: etiquetas guardadas en Supabase. Recarga o filtra para ver reflejado.`;

                // Refrescar visualmente las celdas de ETIQUETAS en la tabla actual sin perder el modal abierto
                refrescarTablaVisible(codigos, cambios);
            }
        } catch (err) {
            console.error("Error en edición masiva:", err);
            if (estadoEl) estadoEl.textContent = `Error al guardar en Supabase (${err.message || "revisa consola"}).`;
        } finally {
            if (barra) barra.style.opacity = "1";
        }
    };

    const refrescarTablaVisible = (codigos, cambios) => {
        const setCod = new Set(codigos);
        const filas = Array.from(document.querySelectorAll("table tbody tr"));
        filas.forEach(tr => {
            const chk = tr.querySelector("input.chk-masiva-prod");
            const cod = chk ? chk.value : "";
            if (!cod || !setCod.has(cod)) return;
            if (chk) chk.checked = false;

            const celdas = Array.from(tr.children);
            const celdaEtiq = celdas.find(td => {
                const txt = td.textContent.trim();
                return txt === "" || /^(NUEVO|REPOSICI[ÓO]N|POR LLEGAR|OCULTO)(\s+(NUEVO|REPOSICI[ÓO]N|POR LLEGAR|OCULTO))*$/i.test(txt);
            });

            if (celdaEtiq) {
                const badges = [];
                if (cambios.nuevo === true) badges.push(`<span style="background:#fee2e2;color:#b91c1c;font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;">NUEVO</span>`);
                if (cambios.reposicion === true) badges.push(`<span style="background:#dcfce7;color:#15803d;font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;">REPOSICIÓN</span>`);
                if (cambios.por_llegar === true) badges.push(`<span style="background:#e0f2fe;color:#0369a1;font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;">POR LLEGAR</span>`);
                if (cambios.ocultar_stock === true) badges.push(`<span style="background:#e5e7eb;color:#374151;font-size:10px;font-weight:700;padding:2px 6px;border-radius:4px;">OCULTO</span>`);
                celdaEtiq.innerHTML = `<div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;">${badges.join("")}</div>`;
            }
        });
    };

    const actualizarBarraMasiva = () => {
        const barra = document.getElementById("barra-edicion-masiva");
        const countEl = document.getElementById("masiva-count-badge");
        if (!barra) return;
        if (countEl) countEl.textContent = `${seleccionados.size} seleccionado${seleccionados.size === 1 ? "" : "s"}`;
        barra.style.display = seleccionados.size > 0 ? "flex" : "none";
    };

    const inyectarControlesEnTabla = () => {
        const encabezadoModal = Array.from(document.querySelectorAll("div, h2, h3, span")).find(el =>
            /GESTOR DE INVENTARIO TOTAL/i.test(el.textContent) && el.textContent.trim().length < 50
        );
        if (!encabezadoModal) return;

        const tabla = document.querySelector("table");
        if (!tabla) return;

        // Crear barra de edición masiva una sola vez encima de la tabla
        if (!document.getElementById("barra-edicion-masiva")) {
            const barra = document.createElement("div");
            barra.id = "barra-edicion-masiva";
            barra.style.cssText = "display:none; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; background:#1F2421; color:#ffffff; padding:10px 14px; border-radius:8px; margin-bottom:10px; border:1px solid #435B34; font-family:Arial,sans-serif; font-size:12px;";
            barra.innerHTML = `
                <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                    <span style="color:#B3D2B5; display:inline-flex; align-items:center;">${SVG.etiqueta}</span>
                    <strong style="font-size:12px;">EDICIÓN MASIVA DE ETIQUETAS</strong>
                    <span id="masiva-count-badge" style="background:#435B34; color:#fff; padding:2px 9px; border-radius:999px; font-weight:700;">0 seleccionados</span>
                    <span id="masiva-estado-txt" style="color:#d1d5db; font-size:11px;"></span>
                </div>
                <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                    <select id="masiva-sel-nuevo" style="background:#2d332f; color:#fff; border:1px solid #4b5563; border-radius:6px; padding:5px 8px; font-size:12px;">
                        <option value="">Nuevo: Sin cambio</option>
                        <option value="true">Marcar NUEVO</option>
                        <option value="false">Quitar NUEVO</option>
                    </select>
                    <select id="masiva-sel-reposicion" style="background:#2d332f; color:#fff; border:1px solid #4b5563; border-radius:6px; padding:5px 8px; font-size:12px;">
                        <option value="">Reposición: Sin cambio</option>
                        <option value="true">Marcar REPOSICIÓN</option>
                        <option value="false">Quitar REPOSICIÓN</option>
                    </select>
                    <select id="masiva-sel-porllegar" style="background:#2d332f; color:#fff; border:1px solid #4b5563; border-radius:6px; padding:5px 8px; font-size:12px;">
                        <option value="">Por llegar: Sin cambio</option>
                        <option value="true">Marcar POR LLEGAR</option>
                        <option value="false">Quitar POR LLEGAR</option>
                    </select>
                    <select id="masiva-sel-oculto" style="background:#2d332f; color:#fff; border:1px solid #4b5563; border-radius:6px; padding:5px 8px; font-size:12px;">
                        <option value="">Oculto: Sin cambio</option>
                        <option value="true">Marcar OCULTO</option>
                        <option value="false">Quitar OCULTO</option>
                    </select>
                    <button id="btn-aplicar-etiquetas-masivas" type="button" style="background:#435B34; color:#ffffff; border:none; border-radius:6px; padding:6px 12px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:5px; font-size:12px;">
                        ${SVG.check}<span>Aplicar</span>
                    </button>
                    <button id="btn-limpiar-seleccion-masiva" type="button" style="background:#374151; color:#ffffff; border:none; border-radius:6px; padding:6px 10px; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; gap:4px; font-size:12px;">
                        ${SVG.limpiar}<span>Limpiar</span>
                    </button>
                </div>
            `;
            tabla.parentNode.insertBefore(barra, tabla);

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
                    if (st) st.textContent = "Elige al menos una etiqueta para marcar o quitar.";
                    return;
                }
                aplicarEtiquetasMasivas(cambios);
            });

            document.getElementById("btn-limpiar-seleccion-masiva").addEventListener("click", () => {
                seleccionados.clear();
                document.querySelectorAll("input.chk-masiva-prod, #chk-masiva-todos").forEach(c => { c.checked = false; });
                actualizarBarraMasiva();
            });
        }

        // Agregar checkbox maestro en thead si no existe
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

        // Agregar checkbox a cada fila de tbody
        const filas = Array.from(tabla.querySelectorAll("tbody tr"));
        filas.forEach(tr => {
            if (tr.querySelector("input.chk-masiva-prod")) return;
            // Buscar código del producto en la fila (usualmente segunda celda tras FOTO)
            const celdas = Array.from(tr.children);
            const tdCodigo = celdas.find(td => {
                const t = td.textContent.trim();
                return t.length > 0 && t.length < 30 && !/^\$/.test(t) && !/Editar/i.test(t) && !td.querySelector("img");
            });
            const codigo = tdCodigo ? tdCodigo.textContent.trim() : "";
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
    };

    // Observar cambios en el DOM para inyectar cuando se abre o pagina el Gestor de Inventario Total
    let timerObs = null;
    const observer = new MutationObserver(() => {
        clearTimeout(timerObs);
        timerObs = setTimeout(inyectarControlesEnTabla, 120);
    });

    const arrancar = () => {
        observer.observe(document.body, { childList: true, subtree: true });
        inyectarControlesEnTabla();
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", arrancar);
    } else {
        arrancar();
    }
})();
