// Módulo independiente de Previsualización en Vivo del Catálogo (v4)
// Sin botón duplicado ni modal; solo vista previa en vivo con iconos SVG vectoriales
(function () {
    const SVG = {
        ojo: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;flex-shrink:0;"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`
    };

    window._productosPreviewCaptura = window._productosPreviewCaptura || [];
    if (!window._fetchPreviewInstalado && typeof window.fetch === "function") {
        window._fetchPreviewInstalado = true;
        const fetchOriginal = window.fetch.bind(window);
        window.fetch = async (...args) => {
            const resp = await fetchOriginal(...args);
            try {
                const reqUrl = typeof args[0] === "string" ? args[0] : (args[0]?.url || "");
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

    const obtenerProductosMemoria = () => {
        if (Array.isArray(window._productosPreviewCaptura) && window._productosPreviewCaptura.length > 0) {
            return window._productosPreviewCaptura;
        }
        for (const key of Object.keys(window)) {
            if (key === "_productosPreviewCaptura") continue;
            try {
                const val = window[key];
                if (Array.isArray(val) && val.length > 20 && val[0] && typeof val[0] === "object" && "codigo" in val[0]) {
                    window._productosPreviewCaptura = val;
                    return val;
                }
            } catch (_) {}
        }
        return [];
    };

    // Handler global en window para rotar candidatos de imagen si falla una URL
    window._previewImgError = function (imgEl) {
        try {
            const lista = JSON.parse(imgEl.dataset.cands || "[]");
            const idx = parseInt(imgEl.dataset.idx || "0", 10) + 1;
            if (idx < lista.length) {
                imgEl.dataset.idx = String(idx);
                imgEl.src = lista[idx];
            } else {
                imgEl.style.display = "none";
                if (imgEl.dataset.fallbackMarca === "1" && imgEl.nextElementSibling) {
                    imgEl.nextElementSibling.style.display = "inline";
                }
            }
        } catch (_) {
            imgEl.style.display = "none";
        }
    };

    const iniciarPrevisualizacion = () => {
        // Eliminar botón y modal anteriores si existen
        document.getElementById("btn-preview-pdf-modal")?.remove();
        document.getElementById("modal-visor-pdf-real")?.remove();

        const btnGenerar = Array.from(document.querySelectorAll("button")).find(b => /Generar Catálogo PDF/i.test(b.textContent));
        if (!btnGenerar) return;

        const encabezadoConfig = Array.from(document.querySelectorAll("div, h2, h3, span")).find(el =>
            /CONFIGURACI[ÓO]N Y EXPORTACI[ÓO]N DE CAT[ÁA]LOGO PDF/i.test(el.textContent) && el.textContent.trim().length < 80
        );
        const tarjetaPrincipal = encabezadoConfig
            ? (encabezadoConfig.closest("div.bg-white, div.rounded-xl, div.rounded-lg, section, article") || btnGenerar.closest("div.bg-white, div.rounded-xl, div.rounded-lg, section"))
            : btnGenerar.parentElement.parentElement;

        if (!tarjetaPrincipal) return;
        document.getElementById("seccion-preview-catalogo")?.remove();

        const seccion = document.createElement("div");
        seccion.id = "seccion-preview-catalogo";
        seccion.style.cssText = "width:100%; margin-top:20px; background:#ffffff; border-radius:12px; box-shadow:0 2px 10px rgba(0,0,0,0.06); border:1px solid #e5e7eb; overflow:hidden; font-family:Arial, sans-serif; box-sizing:border-box;";
        seccion.innerHTML = `
            <div style="background:#1F2421; color:#ffffff; padding:12px 18px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px;">
                <div style="display:flex; align-items:center; gap:9px;">
                    <span style="color:#B3D2B5; display:inline-flex; align-items:center;">${SVG.ojo}</span>
                    <span style="font-size:13px; font-weight:700; letter-spacing:0.4px;">VISTA PREVIA EN VIVO DEL CATÁLOGO</span>
                    <span id="preview-contador-badge" style="background:#435B34; color:#ffffff; font-size:12px; font-weight:700; padding:3px 10px; border-radius:999px;">0 productos</span>
                </div>
                <div style="display:flex; align-items:center; gap:8px; font-size:12px; color:#d1d5db;">
                    <span>Mostrando primeros</span>
                    <select id="preview-limite-select" style="background:#2d332f; color:#ffffff; border:1px solid #4b5563; border-radius:6px; padding:4px 8px; font-size:12px;">
                        <option value="25">25 productos</option>
                        <option value="50" selected>50 productos</option>
                        <option value="100">100 productos</option>
                        <option value="9999">Todos</option>
                    </select>
                </div>
            </div>
            <div id="preview-hoja-a4" style="padding:20px; background:#f3f4f6; max-height:680px; overflow-y:auto;">
                <div style="max-width:900px; margin:0 auto; background:#ffffff; padding:22px; box-shadow:0 4px 16px rgba(0,0,0,0.1); border-radius:4px;">
                    <div style="background:#435B34; color:#ffffff; padding:14px 20px; display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
                        <span style="font-size:19px; font-weight:800; letter-spacing:0.5px;">LISTA DE PRODUCTOS</span>
                        <span style="font-size:17px; font-weight:800; letter-spacing:1px;">TRENTUNO</span>
                    </div>
                    <div id="preview-tabla-contenedor"></div>
                </div>
            </div>
        `;
        tarjetaPrincipal.parentNode.insertBefore(seccion, tarjetaPrincipal.nextSibling);

        const leerEstadoUI = () => {
            const selects = Array.from(document.querySelectorAll("select")).filter(s => s.id !== "preview-limite-select");
            let marcas = ["Todas"];
            let categorias = ["Todas"];
            let subcategoria = "Todas";
            let listaPrecio = "General";

            selects.forEach(sel => {
                const opts = Array.from(sel.selectedOptions).map(o => o.value || o.textContent.trim());
                const firstTxt = (sel.options[0]?.textContent || "").toLowerCase();
                if (sel.multiple && firstTxt.includes("marca")) {
                    marcas = opts.some(v => v.toLowerCase().startsWith("todas")) || opts.length === 0 ? ["Todas"] : opts;
                } else if (sel.multiple && firstTxt.includes("categor")) {
                    categorias = opts.some(v => v.toLowerCase().startsWith("todas")) || opts.length === 0 ? ["Todas"] : opts;
                } else if (!sel.multiple && (sel.id?.toLowerCase().includes("sub") || firstTxt.includes("todas ("))) {
                    subcategoria = sel.value || "Todas";
                } else if (!sel.multiple && (sel.id?.toLowerCase().includes("precio") || firstTxt.includes("general") || firstTxt.includes("lista"))) {
                    const v = (sel.value || sel.options[sel.selectedIndex]?.textContent || "").toLowerCase();
                    if (v.includes("sf")) listaPrecio = "SF";
                    else if (v.includes("fermaca")) listaPrecio = "Fermaca";
                    else listaPrecio = "General";
                }
            });

            const getCheckByLabel = (regex) => {
                const labels = Array.from(document.querySelectorAll("label"));
                for (const lbl of labels) {
                    if (regex.test(lbl.textContent.trim())) {
                        const inp = lbl.querySelector("input[type='checkbox']") || document.getElementById(lbl.getAttribute("for"));
                        if (inp) return inp.checked;
                    }
                }
                return false;
            };

            const almacenes = [];
            if (getCheckByLabel(/\bMcbo\b/i)) almacenes.push("Almacen Mcbo");
            if (getCheckByLabel(/\bCcs\b/i)) almacenes.push("Almacen Ccs");
            if (getCheckByLabel(/\bGua\b/i)) almacenes.push("Almacen Gua");

            const cols = {
                marca: getCheckByLabel(/^Marca$/i),
                codigo: getCheckByLabel(/^Código$/i),
                imagen: getCheckByLabel(/^Imagen$/i),
                descripcion: getCheckByLabel(/^Descripción$/i),
                precio: getCheckByLabel(/^Precio$/i),
                cantidad: getCheckByLabel(/^Cant/i)
            };

            return {
                opciones: {
                    listaPrecio,
                    almacenes,
                    omitirStock: getCheckByLabel(/Bajar sin importar stock/i),
                    marcas,
                    categorias,
                    subcategoria,
                    soloNuevo: getCheckByLabel(/Solo Nuevos/i),
                    soloReposicion: getCheckByLabel(/Solo Reposición/i),
                    soloPorLlegar: getCheckByLabel(/Solo Por Llegar/i)
                },
                cols
            };
        };

        let mapaBucketCache = null;
        let mapaSinExtCache = null;

        const construirListaUrls = (bases, variants = []) => {
            if (typeof SupabaseService === "undefined") return [];
            const exts = [".jpg", ".JPG", ".jpeg", ".JPEG", ".png", ".PNG", ".webp"];
            const nombres = [...bases, ...variants].map(v => String(v || "").trim()).filter(Boolean);
            const urls = [];

            if (mapaBucketCache && mapaBucketCache.size > 0) {
                for (const n of nombres) {
                    const lower = n.toLowerCase();
                    if (mapaBucketCache.has(lower)) urls.push(SupabaseService.getImageUrl(mapaBucketCache.get(lower)));
                    const sinExt = lower.replace(/\.[^/.]+$/, "");
                    if (mapaSinExtCache && mapaSinExtCache.has(sinExt)) {
                        urls.push(SupabaseService.getImageUrl(mapaSinExtCache.get(sinExt)));
                    }
                }
            }

            for (const n of nombres) {
                if (/\.(jpg|jpeg|png|webp)$/i.test(n)) {
                    urls.push(SupabaseService.getImageUrl(n));
                    const sinE = n.replace(/\.[^/.]+$/, "");
                    exts.forEach(ext => urls.push(SupabaseService.getImageUrl(`${sinE}${ext}`)));
                } else {
                    exts.forEach(ext => urls.push(SupabaseService.getImageUrl(`${n}${ext}`)));
                }
            }

            return Array.from(new Set(urls));
        };

        const renderImgTag = (urls, estilo, esMarca = false, textoFallback = "") => {
            if (!urls || urls.length === 0) {
                return esMarca ? `<span style="font-weight:700; font-size:11px; color:#1f2937;">${textoFallback}</span>` : "";
            }
            const safeJson = JSON.stringify(urls).replace(/"/g, "&quot;");
            return `
                <img src="${urls[0]}" data-cands="${safeJson}" data-idx="0" ${esMarca ? 'data-fallback-marca="1"' : ""} style="${estilo}" onerror="window._previewImgError(this)">
                ${esMarca ? `<span style="font-weight:700; font-size:11px; color:#1f2937; display:none;">${textoFallback}</span>` : ""}
            `;
        };

        const renderizarVistaPrevia = async () => {
            const contenedor = document.getElementById("preview-tabla-contenedor");
            const badge = document.getElementById("preview-contador-badge");
            if (!contenedor || typeof PDFGenerator === "undefined") return;

            const productos = obtenerProductosMemoria();
            if (productos.length === 0) {
                contenedor.innerHTML = `<div style="padding:28px; text-align:center; color:#6b7280; font-size:13px;">Esperando sincronización del inventario...</div>`;
                return;
            }

            if (!mapaBucketCache && typeof PDFGenerator.obtenerInventarioBucket === "function") {
                mapaBucketCache = await PDFGenerator.obtenerInventarioBucket();
                mapaSinExtCache = new Map();
                mapaBucketCache.forEach((realName, lowerName) => {
                    const sinExt = lowerName.replace(/\.[^/.]+$/, "");
                    if (!mapaSinExtCache.has(sinExt)) mapaSinExtCache.set(sinExt, realName);
                });
            }

            const { opciones, cols } = leerEstadoUI();
            const { agrupado, total } = PDFGenerator.filtrarYAgrupar(productos, opciones);
            const limite = parseInt(document.getElementById("preview-limite-select")?.value || "50", 10);

            if (badge) badge.textContent = `${total} producto${total === 1 ? "" : "s"}`;

            if (total === 0) {
                contenedor.innerHTML = `<div style="padding:28px; text-align:center; color:#6b7280; font-size:13px;">Ningún producto coincide con los filtros actuales.</div>`;
                return;
            }

            let html = `<table style="width:100%; border-collapse:collapse; font-size:12px; border:1px solid #222;">
                <thead>
                    <tr style="background:#111111; color:#ffffff; text-align:center;">
                        ${cols.marca ? `<th style="border:1px solid #222; padding:7px; width:12%;">Marca</th>` : ""}
                        ${cols.codigo ? `<th style="border:1px solid #222; padding:7px; width:15%;">Código</th>` : ""}
                        ${cols.imagen ? `<th style="border:1px solid #222; padding:7px; width:25%;">Imagen</th>` : ""}
                        ${cols.descripcion ? `<th style="border:1px solid #222; padding:7px; width:38%;">Descripción</th>` : ""}
                        ${cols.precio ? `<th style="border:1px solid #222; padding:7px; width:10%;">Precio</th>` : ""}
                        ${cols.cantidad ? `<th style="border:1px solid #222; padding:7px; width:10%;">Cantidad</th>` : ""}
                    </tr>
                </thead>
                <tbody>`;

            const colSpan = Object.values(cols).filter(Boolean).length || 1;
            let mostrados = 0;

            for (const [categoria, items] of Object.entries(agrupado)) {
                if (mostrados >= limite) break;
                html += `<tr><td colspan="${colSpan}" style="background:#0B131A; color:#ffffff; font-weight:700; padding:6px 10px; font-size:12px; border:1px solid #222;">${categoria.toUpperCase()} &nbsp;|&nbsp; HERRAJES</td></tr>`;

                for (const p of items) {
                    if (mostrados >= limite) break;
                    mostrados++;
                    const cod = String(p.codigo || "").trim();
                    const marcaClean = String(p.marca || "").trim().replace(/\.[^/.]+$/, "");
                    const mLower = marcaClean.toLowerCase();
                    const mCap = mLower.charAt(0).toUpperCase() + mLower.slice(1);
                    const urlsMarca = construirListaUrls([marcaClean], [mCap, marcaClean.toUpperCase(), mLower]);
                    const urlsProd = construirListaUrls([p.imagen, cod], [cod.toUpperCase(), cod.toLowerCase()]);

                    html += `<tr style="background:#ffffff;">`;
                    if (cols.marca) {
                        html += `<td style="border:1px solid #222; padding:6px; text-align:center; vertical-align:middle;">
                            ${renderImgTag(urlsMarca, "max-width:68px; max-height:36px; object-fit:contain; margin:0 auto; display:block;", true, marcaClean.toUpperCase())}
                        </td>`;
                    }
                    if (cols.codigo) {
                        html += `<td style="border:1px solid #222; padding:6px; text-align:center; vertical-align:middle; font-weight:700; color:#111;">${cod}</td>`;
                    }
                    if (cols.imagen) {
                        html += `<td style="border:1px solid #222; padding:6px; text-align:center; vertical-align:middle; position:relative; min-height:85px;">
                            <div style="position:absolute; top:4px; left:4px; display:flex; flex-direction:column; gap:2px; z-index:2;">
                                ${p.nuevo ? `<span style="background:#5DADE2; color:white; font-size:8px; font-weight:700; padding:1px 4px; border-radius:2px;">NUEVO</span>` : ""}
                                ${p.reposicion ? `<span style="background:#A9DFBF; color:#145A32; font-size:8px; font-weight:700; padding:1px 4px; border-radius:2px;">REPOSICIÓN</span>` : ""}
                                ${p.por_llegar ? `<span style="background:#5D6D7E; color:white; font-size:8px; font-weight:700; padding:1px 4px; border-radius:2px;">POR LLEGAR</span>` : ""}
                            </div>
                            ${renderImgTag(urlsProd, "max-width:95px; max-height:85px; object-fit:contain; margin:0 auto; display:block;", false, "")}
                        </td>`;
                    }
                    if (cols.descripcion) {
                        const descHtml = String(p.descripcion || "").replace(/\r\n/g, "\n").split("\n").map(l => l.trim()).filter(Boolean).join("<br>");
                        html += `<td style="border:1px solid #222; padding:6px 8px; text-align:left; vertical-align:middle; color:#222; line-height:1.35; font-size:11px;">${descHtml}</td>`;
                    }
                    if (cols.precio) {
                        html += `<td style="border:1px solid #222; padding:6px; text-align:center; vertical-align:middle; font-weight:700; color:#111;">$ ${Number(p.precio_final || 0).toFixed(2)}</td>`;
                    }
                    if (cols.cantidad) {
                        html += `<td style="border:1px solid #222; padding:6px; text-align:center; vertical-align:middle; font-weight:700; color:#111;">${p.cantidad || 1}</td>`;
                    }
                    html += `</tr>`;
                }
            }

            html += `</tbody></table>`;
            if (total > mostrados) {
                html += `<div style="margin-top:10px; text-align:center; font-size:12px; color:#4b5563;">Mostrando ${mostrados} de ${total} productos filtrados. Cambia el selector superior para ver más.</div>`;
            }
            contenedor.innerHTML = html;
        };

        let debounceTimer = null;
        const programarActualizacion = () => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(renderizarVistaPrevia, 150);
        };

        window.addEventListener("trentuno:productos-listos", renderizarVistaPrevia);
        document.addEventListener("change", programarActualizacion);
        document.addEventListener("click", (e) => {
            if (e.target && (e.target.tagName === "OPTION" || e.target.type === "checkbox")) {
                programarActualizacion();
            }
        });

        if (obtenerProductosMemoria().length > 0) {
            renderizarVistaPrevia();
        }
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", iniciarPrevisualizacion);
    } else {
        iniciarPrevisualizacion();
    }
})();
