// Módulo independiente de Previsualización en Vivo del Catálogo (no altera pdf-generator.js ni app.js)
(function () {
    const iniciarPrevisualizacion = () => {
        const btnGenerar = document.getElementById("btn-generar-pdf") || Array.from(document.querySelectorAll("button")).find(b => /Generar Catálogo PDF/i.test(b.textContent));
        if (!btnGenerar) return;

        // Buscar el contenedor principal del panel de configuración
        const panelConfig = btnGenerar.closest("section, .bg-white, .rounded-xl, .shadow") || btnGenerar.parentElement.parentElement;
        if (!panelConfig || document.getElementById("seccion-preview-catalogo")) return;

        // 1. Agregar botón "Previsualizar PDF Real" junto a "Generar Catálogo PDF" sin alterar el botón original
        const btnPreviewModal = document.createElement("button");
        btnPreviewModal.type = "button";
        btnPreviewModal.id = "btn-preview-pdf-modal";
        btnPreviewModal.innerHTML = `👁️ Previsualizar PDF`;
        btnPreviewModal.style.cssText = "background:#2C3E50; color:white; font-weight:600; padding:10px 18px; border-radius:8px; font-size:13px; cursor:pointer; border:none; margin-right:10px; display:inline-flex; align-items:center; gap:6px; transition:opacity 0.2s;";
        btnPreviewModal.onmouseover = () => btnPreviewModal.style.opacity = "0.9";
        btnPreviewModal.onmouseout = () => btnPreviewModal.style.opacity = "1";
        btnGenerar.parentNode.insertBefore(btnPreviewModal, btnGenerar);

        // 2. Crear sección de Previsualización en Vivo debajo del panel de exportación
        const seccion = document.createElement("div");
        seccion.id = "seccion-preview-catalogo";
        seccion.style.cssText = "margin-top:20px; background:#ffffff; border-radius:12px; box-shadow:0 2px 10px rgba(0,0,0,0.06); border:1px solid #e5e7eb; overflow:hidden; font-family:Arial, sans-serif;";
        seccion.innerHTML = `
            <div style="background:#1F2421; color:white; padding:12px 18px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px;">
                <div style="display:flex; align-items:center; gap:10px;">
                    <span style="font-size:14px; font-weight:700; letter-spacing:0.3px;">👁️ VISTA PREVIA EN VIVO DEL CATÁLOGO</span>
                    <span id="preview-contador-badge" style="background:#435B34; color:#fff; font-size:12px; font-weight:700; padding:3px 10px; border-radius:999px;">0 productos</span>
                </div>
                <div style="display:flex; align-items:center; gap:8px; font-size:12px; color:#d1d5db;">
                    <span>Mostrando primeros</span>
                    <select id="preview-limite-select" style="background:#2d332f; color:white; border:1px solid #4b5563; border-radius:6px; padding:3px 8px; font-size:12px;">
                        <option value="25">25 productos</option>
                        <option value="50" selected>50 productos</option>
                        <option value="100">100 productos</option>
                        <option value="9999">Todos</option>
                    </select>
                </div>
            </div>
            <div id="preview-hoja-a4" style="padding:20px; background:#f3f4f6; max-height:680px; overflow-y:auto;">
                <div style="max-width:860px; margin:0 auto; background:white; padding:22px; box-shadow:0 4px 16px rgba(0,0,0,0.1); border-radius:4px;">
                    <div style="background:#435B34; color:white; padding:14px 20px; display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
                        <span style="font-size:20px; font-weight:800; letter-spacing:0.5px;">LISTA DE PRODUCTOS</span>
                        <span style="font-size:18px; font-weight:800; letter-spacing:1px;">TRENTUNO</span>
                    </div>
                    <div id="preview-tabla-contenedor"></div>
                </div>
            </div>
        `;
        panelConfig.parentNode.insertBefore(seccion, panelConfig.nextSibling);

        // 3. Leer exactamente el estado actual de los controles de la interfaz
        const leerEstadoUI = () => {
            const selects = Array.from(document.querySelectorAll("select"));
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
                    if (regex.test(lbl.textContent)) {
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
                marca: getCheckByLabel(/^\s*Marca\s*$/i),
                codigo: getCheckByLabel(/^\s*Código\s*$/i),
                imagen: getCheckByLabel(/^\s*Imagen\s*$/i),
                descripcion: getCheckByLabel(/^\s*Descripción\s*$/i),
                precio: getCheckByLabel(/^\s*Precio\s*$/i),
                cantidad: getCheckByLabel(/^\s*Cant/i)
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

        // 4. Obtener lista de productos cargados en memoria por la app
        const obtenerProductosMemoria = () => {
            if (Array.isArray(window.productosGlobal) && window.productosGlobal.length > 0) return window.productosGlobal;
            if (Array.isArray(window.allProducts) && window.allProducts.length > 0) return window.allProducts;
            if (Array.isArray(window.productos) && window.productos.length > 0) return window.productos;
            for (const key of Object.keys(window)) {
                try {
                    const val = window[key];
                    if (Array.isArray(val) && val.length > 10 && val[0] && typeof val[0] === "object" && "codigo" in val[0] && "categoria" in val[0]) {
                        return val;
                    }
                } catch (_) {}
            }
            return [];
        };

        let mapaBucketCache = null;

        const resolverImgPreview = (nombreBase) => {
            if (!nombreBase || typeof SupabaseService === "undefined") return "";
            const clean = String(nombreBase).trim();
            if (!clean) return "";
            if (mapaBucketCache && mapaBucketCache.size > 0) {
                const lower = clean.toLowerCase();
                if (mapaBucketCache.has(lower)) return SupabaseService.getImageUrl(mapaBucketCache.get(lower));
                const sinExt = lower.replace(/\.[^/.]+$/, "");
                for (const [k, real] of mapaBucketCache.entries()) {
                    if (k.replace(/\.[^/.]+$/, "") === sinExt) return SupabaseService.getImageUrl(real);
                }
            }
            if (/\.(jpg|jpeg|png|webp)$/i.test(clean)) return SupabaseService.getImageUrl(clean);
            return SupabaseService.getImageUrl(`${clean}.jpg`);
        };

        const renderizarVistaPrevia = async () => {
            const contenedor = document.getElementById("preview-tabla-contenedor");
            const badge = document.getElementById("preview-contador-badge");
            if (!contenedor || typeof PDFGenerator === "undefined") return;

            const productos = obtenerProductosMemoria();
            if (productos.length === 0) {
                contenedor.innerHTML = `<div style="padding:30px; text-align:center; color:#6b7280; font-size:13px;">Cargando inventario para la vista previa...</div>`;
                return;
            }

            if (!mapaBucketCache && typeof PDFGenerator.obtenerInventarioBucket === "function") {
                mapaBucketCache = await PDFGenerator.obtenerInventarioBucket();
            }

            const { opciones, cols } = leerEstadoUI();
            const { agrupado, total } = PDFGenerator.filtrarYAgrupar(productos, opciones);
            const limite = parseInt(document.getElementById("preview-limite-select")?.value || "50", 10);

            if (badge) badge.textContent = `${total} producto${total === 1 ? "" : "s"}`;

            if (total === 0) {
                contenedor.innerHTML = `<div style="padding:30px; text-align:center; color:#6b7280; font-size:13px;">Ningún producto coincide con los filtros actuales.</div>`;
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
                    const urlMarca = resolverImgPreview(marcaClean);
                    const urlProd = resolverImgPreview(p.imagen || cod);

                    html += `<tr style="background:#ffffff;">`;
                    if (cols.marca) {
                        html += `<td style="border:1px solid #222; padding:6px; text-align:center; vertical-align:middle;">
                            ${urlMarca ? `<img src="${urlMarca}" style="max-width:68px; max-height:36px; object-fit:contain; margin:0 auto; display:block;" onerror="this.style.display='none'; this.nextElementSibling.style.display='inline';">` : ""}
                            <span style="font-weight:700; font-size:11px; color:#1f2937; ${urlMarca ? "display:none;" : ""}">${marcaClean.toUpperCase()}</span>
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
                            ${urlProd ? `<img src="${urlProd}" style="max-width:95px; max-height:85px; object-fit:contain; margin:0 auto; display:block;" onerror="this.style.display='none';">` : ""}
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

        // Escuchar cualquier cambio en filtros, checkboxes o selectores
        let debounceTimer = null;
        const programarActualizacion = () => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(renderizarVistaPrevia, 180);
        };

        document.addEventListener("change", programarActualizacion);
        document.addEventListener("click", (e) => {
            if (e.target && (e.target.tagName === "OPTION" || e.target.type === "checkbox")) {
                programarActualizacion();
            }
        });

        // 5. Modal de Previsualización del PDF Real antes de descargar
        btnPreviewModal.addEventListener("click", async () => {
            const productos = obtenerProductosMemoria();
            if (!productos.length) return;
            const { opciones, cols } = leerEstadoUI();
            const { agrupado } = PDFGenerator.filtrarYAgrupar(productos, opciones);

            // Interceptar temporalmente doc.save solo durante esta vista previa
            const JsPDFClass = (window.jspdf && window.jspdf.jsPDF) ? window.jspdf.jsPDF : window.jsPDF;
            const originalSave = JsPDFClass.prototype.save;
            let blobUrlGenerado = null;

            JsPDFClass.prototype.save = function () {
                const blob = this.output("blob");
                blobUrlGenerado = URL.createObjectURL(blob);
            };

            try {
                await PDFGenerator.exportarPDF(agrupado, opciones, cols);
            } finally {
                JsPDFClass.prototype.save = originalSave;
            }

            if (blobUrlGenerado) {
                let modal = document.getElementById("modal-visor-pdf-real");
                if (!modal) {
                    modal = document.createElement("div");
                    modal.id = "modal-visor-pdf-real";
                    modal.style.cssText = "position:fixed; inset:0; background:rgba(0,0,0,0.82); z-index:10000; display:flex; flex-direction:column; padding:20px;";
                    modal.innerHTML = `
                        <div style="background:#1F2421; color:white; padding:10px 16px; border-radius:8px 8px 0 0; display:flex; justify-content:space-between; align-items:center;">
                            <span style="font-weight:700; font-size:14px;">📄 Previsualización del PDF Final</span>
                            <button id="cerrar-modal-pdf-real" style="background:#ef4444; color:white; border:none; border-radius:6px; padding:5px 12px; font-weight:700; cursor:pointer;">✕ Cerrar</button>
                        </div>
                        <iframe id="iframe-visor-pdf-real" style="flex:1; width:100%; border:none; background:white; border-radius:0 0 8px 8px;"></iframe>
                    `;
                    document.body.appendChild(modal);
                    document.getElementById("cerrar-modal-pdf-real").onclick = () => {
                        modal.style.display = "none";
                    };
                }
                document.getElementById("iframe-visor-pdf-real").src = blobUrlGenerado;
                modal.style.display = "flex";
            }
        });

        // Esperar a que los productos terminen de cargar desde Supabase para pintar la primera vista
        const intervaloInicial = setInterval(() => {
            if (obtenerProductosMemoria().length > 0) {
                clearInterval(intervaloInicial);
                renderizarVistaPrevia();
            }
        }, 500);
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", iniciarPrevisualizacion);
    } else {
        iniciarPrevisualizacion();
    }
})();
