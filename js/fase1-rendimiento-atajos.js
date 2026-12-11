// Fase 1: Rendimiento Local-First (IndexedDB), Compresión WebP Automática,
// Sincronización en Vivo y Atajos de Teclado (Esc, Flechas, Espacio, Enter, Ctrl+K)
(function () {
    const SUPA_URL = "https://swexkkkysjfsitkregyw.supabase.co";
    const SUPA_KEY = "sb_publishable_GwIKu20Vwze4IEZ1TqmOzA_0ZAVmLPu";

    // =========================================================================
    // 1. CACHÉ LOCAL-FIRST EN INDEXEDDB (STALE-WHILE-REVALIDATE)
    // =========================================================================
    const DB_NAME = "TrentunoCatalogoCacheDB";
    const STORE_NAME = "kv_store";
    const CACHE_KEY = "productos_v1";

    const abrirDB = () => new Promise((resolve) => {
        if (!window.indexedDB) return resolve(null);
        try {
            const req = indexedDB.open(DB_NAME, 1);
            req.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME);
                }
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => resolve(null);
        } catch (_) {
            resolve(null);
        }
    });

    const leerCacheProductos = async () => {
        const db = await abrirDB();
        if (!db) return null;
        return new Promise((resolve) => {
            try {
                const tx = db.transaction(STORE_NAME, "readonly");
                const req = tx.objectStore(STORE_NAME).get(CACHE_KEY);
                req.onsuccess = () => resolve(req.result || null);
                req.onerror = () => resolve(null);
            } catch (_) {
                resolve(null);
            }
        });
    };

    const guardarCacheProductos = async (lista) => {
        if (!Array.isArray(lista) || lista.length === 0) return;
        const db = await abrirDB();
        if (!db) return;
        try {
            const tx = db.transaction(STORE_NAME, "readwrite");
            tx.objectStore(STORE_NAME).put({
                ts: Date.now(),
                items: lista
            }, CACHE_KEY);
        } catch (_) {}
    };

    // Interceptar fetch a /rest/v1/productos para servir caché instantánea y actualizar en segundo plano
    const origFetch = window.fetch.bind(window);
    window.fetch = async function (input, init) {
        const urlStr = typeof input === "string" ? input : (input && input.url) || "";
        const method = ((init && init.method) || "GET").toUpperCase();

        // Guardar en IndexedDB cada vez que se consulte el listado de productos
        if (method === "GET" && urlStr.includes("/rest/v1/productos") && urlStr.includes("select=")) {
            const resp = await origFetch(input, init);
            try {
                const clon = resp.clone();
                clon.json().then(data => {
                    if (Array.isArray(data) && data.length > 50) {
                        window._productosPreviewCaptura = data;
                        guardarCacheProductos(data);
                        window.dispatchEvent(new Event("trentuno:productos-listos"));
                    }
                }).catch(() => {});
            } catch (_) {}
            return resp;
        }

        // Compresión automática a WebP al subir imágenes a Supabase Storage
        if ((method === "POST" || method === "PUT") && urlStr.includes("/storage/v1/object/") && init && init.body instanceof Blob) {
            const blob = init.body;
            if (blob.type && blob.type.startsWith("image/") && blob.type !== "image/svg+xml" && !blob._yaComprimidoWebp) {
                try {
                    const esLogo = /logo/i.test(urlStr);
                    const webpBlob = await comprimirImagenAWebP(blob, esLogo ? 600 : 800, esLogo ? 300 : 800, 0.84);
                    if (webpBlob && webpBlob.size < blob.size) {
                        const nuevosHeaders = new Headers(init.headers || {});
                        nuevosHeaders.set("Content-Type", "image/webp");
                        init = { ...init, headers: nuevosHeaders, body: webpBlob };
                    }
                } catch (_) {}
            }
        }

        return origFetch(input, init);
    };

    // Precargar caché local en < 50ms al arrancar la app
    (async () => {
        const cached = await leerCacheProductos();
        if (cached && Array.isArray(cached.items) && cached.items.length > 0) {
            if (!Array.isArray(window._productosPreviewCaptura) || window._productosPreviewCaptura.length === 0) {
                window._productosPreviewCaptura = cached.items;
                window.dispatchEvent(new Event("trentuno:productos-listos"));
            }
        }
    })();

    // =========================================================================
    // 2. COMPRESIÓN AUTOMÁTICA A WEBP (<CANVAS>)
    // =========================================================================
    const comprimirImagenAWebP = (blob, maxW = 800, maxH = 800, quality = 0.84) => new Promise((resolve) => {
        const img = new Image();
        const urlObj = URL.createObjectURL(blob);
        img.onload = () => {
            URL.revokeObjectURL(urlObj);
            let w = img.naturalWidth || img.width;
            let h = img.naturalHeight || img.height;
            if (!w || !h) return resolve(blob);

            const ratio = Math.min(maxW / w, maxH / h, 1);
            const targetW = Math.round(w * ratio);
            const targetH = Math.round(h * ratio);

            const canvas = document.createElement("canvas");
            canvas.width = targetW;
            canvas.height = targetH;
            const ctx = canvas.getContext("2d");

            // Fondo blanco limpio para evitar fondos negros al convertir PNG con transparencia
            ctx.fillStyle = "#FFFFFF";
            ctx.fillRect(0, 0, targetW, targetH);
            ctx.drawImage(img, 0, 0, targetW, targetH);

            canvas.toBlob((outBlob) => {
                if (!outBlob) return resolve(blob);
                outBlob._yaComprimidoWebp = true;
                resolve(outBlob);
            }, "image/webp", quality);
        };
        img.onerror = () => {
            URL.revokeObjectURL(urlObj);
            resolve(blob);
        };
        img.src = urlObj;
    });

    // También comprimir archivos seleccionados en <input type="file"> antes de que app.js los lea
    document.addEventListener("change", async (e) => {
        const inp = e.target;
        if (!inp || inp.tagName !== "INPUT" || inp.type !== "file" || inp.dataset.webpProcesado === "1") return;
        const file = inp.files && inp.files[0];
        if (!file || !file.type.startsWith("image/") || file.type === "image/svg+xml") return;

        const esLogo = inp.classList.contains("inp-file-logo-marca");
        const webpBlob = await comprimirImagenAWebP(file, esLogo ? 600 : 800, esLogo ? 300 : 800, 0.84);
        if (webpBlob && webpBlob.size < file.size) {
            const nuevoNombre = file.name.replace(/\.[^.]+$/, "") + ".webp";
            const nuevoFile = new File([webpBlob], nuevoNombre, { type: "image/webp", lastModified: Date.now() });
            const dt = new DataTransfer();
            dt.items.add(nuevoFile);
            inp.files = dt.files;
            inp.dataset.webpProcesado = "1";
            inp.dispatchEvent(new Event("change", { bubbles: true }));
            setTimeout(() => { delete inp.dataset.webpProcesado; }, 200);
        }
    }, true);

    // =========================================================================
    // 3. SINCRONIZACIÓN EN VIVO (SUPABASE REALTIME / POLLING INTELIGENTE)
    // =========================================================================
    let ultimoHashInventario = "";
    const sincronizarCambiosRemotos = async () => {
        if (!SUPA_URL || !SUPA_KEY || document.hidden) return;
        // No interrumpir mientras hay un modal abierto editando un producto
        if (obtenerModalSuperiorAbierto()) return;

        try {
            const resp = await origFetch(`${SUPA_URL}/rest/v1/productos?select=codigo,nuevo,reposicion,por_llegar,ocultar_stock,general,sf,fermaca,mcbo,ccs,gua`, {
                headers: {
                    "apikey": SUPA_KEY,
                    "Authorization": `Bearer ${SUPA_KEY}`
                }
            });
            if (!resp.ok) return;
            const resumen = await resp.json();
            if (!Array.isArray(resumen) || resumen.length === 0) return;

            const hash = JSON.stringify(resumen);
            if (!ultimoHashInventario) {
                ultimoHashInventario = hash;
                return;
            }
            if (hash !== ultimoHashInventario) {
                ultimoHashInventario = hash;
                const respFull = await origFetch(`${SUPA_URL}/rest/v1/productos?select=*&order=codigo.asc`, {
                    headers: {
                        "apikey": SUPA_KEY,
                        "Authorization": `Bearer ${SUPA_KEY}`
                    }
                });
                if (respFull.ok) {
                    const frescos = await respFull.json();
                    if (Array.isArray(frescos) && frescos.length > 0) {
                        window._productosPreviewCaptura = frescos;
                        guardarCacheProductos(frescos);
                        actualizarTarjetasInicio(frescos);
                        window.dispatchEvent(new Event("trentuno:productos-listos"));
                    }
                }
            }
        } catch (_) {}
    };

    const actualizarTarjetasInicio = (lista) => {
        const actualizarTarjeta = (tituloRegex, valor) => {
            const lbl = Array.from(document.querySelectorAll("div, span, p")).find(el =>
                tituloRegex.test(el.textContent.trim()) && el.children.length === 0
            );
            const card = lbl ? lbl.parentElement : null;
            if (!card) return;
            const numEl = Array.from(card.querySelectorAll("div, span, h2, h3, p")).find(el =>
                el !== lbl && /^\d+$/.test(el.textContent.trim())
            );
            if (numEl) numEl.textContent = String(valor);
        };
        actualizarTarjeta(/^TOTAL$/i, lista.length);
        actualizarTarjeta(/^NUEVOS$/i, lista.filter(p => p && p.nuevo).length);
        actualizarTarjeta(/^REPOSICI[ÓO]N$/i, lista.filter(p => p && p.reposicion).length);
        actualizarTarjeta(/^POR LLEGAR$/i, lista.filter(p => p && p.por_llegar).length);
    };

    setInterval(sincronizarCambiosRemotos, 25000);

    // =========================================================================
    // 4. ATAJOS DE TECLADO (ESC, ARRIBA/ABAJO, ESPACIO, ENTER, CTRL+K, ?)
    // =========================================================================
    let indiceFilaActiva = -1;

    const obtenerFilasGestorVisibles = () => {
        const tabla = Array.from(document.querySelectorAll("table")).find(t =>
            !t.closest("#seccion-preview-catalogo") && t.offsetParent !== null
        );
        if (!tabla) return [];
        return Array.from(tabla.querySelectorAll("tbody tr")).filter(tr =>
            tr.offsetParent !== null && tr.querySelector("td")
        );
    };

    const resaltarFilaTeclado = (nuevoIndice) => {
        const filas = obtenerFilasGestorVisibles();
        if (filas.length === 0) {
            indiceFilaActiva = -1;
            return;
        }
        filas.forEach(tr => {
            tr.style.outline = "";
            tr.style.outlineOffset = "";
        });

        if (nuevoIndice < 0) nuevoIndice = 0;
        if (nuevoIndice >= filas.length) nuevoIndice = filas.length - 1;
        indiceFilaActiva = nuevoIndice;

        const fila = filas[indiceFilaActiva];
        if (fila) {
            fila.style.outline = "2px solid #435B34";
            fila.style.outlineOffset = "-2px";
            fila.scrollIntoView({ block: "nearest", behavior: "smooth" });
        }
    };

    const obtenerModalSuperiorAbierto = () => {
        // 1. Guía de atajos si está abierta
        const guia = document.getElementById("modal-guia-atajos");
        if (guia && guia.style.display !== "none") return guia;

        // 2. Modales internos (Editar Producto, Crear Producto, Gestionar Marcas, Gestionar Categorías)
        const titulosModal = Array.from(document.querySelectorAll("h1, h2, h3, div, span")).filter(el =>
            el.offsetParent !== null && el.children.length === 0 &&
            /^(Editar Producto|Nuevo Producto|Crear Producto|Gestionar Categor[íi]as|Gestionar Marcas y Logos|Crear Nueva Marca|Nueva Marca)$/i.test(el.textContent.trim())
        );
        if (titulosModal.length > 0) {
            const t = titulosModal[titulosModal.length - 1];
            return t.closest("div.bg-white, div.rounded-xl, div.rounded-lg, [role='dialog']") || t.parentElement.parentElement;
        }
        return null;
    };

    const cerrarModalSuperior = () => {
        const guia = document.getElementById("modal-guia-atajos");
        if (guia && guia.style.display !== "none") {
            guia.style.display = "none";
            return true;
        }

        const modal = obtenerModalSuperiorAbierto();
        if (modal) {
            const btnCerrar = Array.from(modal.querySelectorAll("button")).find(b => {
                const txt = b.textContent.trim();
                return txt === "×" || txt === "✕" || /^X$/i.test(txt) || /Cancelar|Cerrar/i.test(txt) ||
                    (b.querySelector("svg") && b.getBoundingClientRect().width < 46);
            });
            if (btnCerrar) {
                btnCerrar.click();
                return true;
            }
        }

        // Si no hay modal pequeño, cerrar el Gestor de Inventario Total si está abierto
        const btnCerrarGestor = Array.from(document.querySelectorAll("button")).find(b =>
            b.offsetParent !== null && /Cerrar/i.test(b.textContent.trim())
        );
        if (btnCerrarGestor) {
            btnCerrarGestor.click();
            return true;
        }

        return false;
    };

    const confirmarModalSuperior = (modal) => {
        if (!modal) return false;
        const btnGuardar = Array.from(modal.querySelectorAll("button")).find(b =>
            b.offsetParent !== null &&
            !b.closest("#panel-categorias-existentes, #panel-marcas-existentes") &&
            /Guardar|Crear|Confirmar|Aceptar/i.test(b.textContent.trim())
        );
        if (btnGuardar) {
            btnGuardar.click();
            return true;
        }
        return false;
    };

    const asegurarBotonYGuiaAtajos = () => {
        if (document.getElementById("btn-flotante-atajos")) return;

        const btn = document.createElement("button");
        btn.id = "btn-flotante-atajos";
        btn.type = "button";
        btn.title = "Ver atajos de teclado (?)";
        btn.innerHTML = `<span style="font-weight:800; background:#435B34; color:#fff; padding:1px 6px; border-radius:4px; font-size:11px;">?</span><span>Atajos</span>`;
        btn.style.cssText = "position:fixed; bottom:18px; right:18px; z-index:9998; background:#1F2421; color:#ffffff; border:1px solid #435B34; border-radius:8px; padding:6px 11px; font-size:12px; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; gap:6px; box-shadow:0 4px 12px rgba(0,0,0,0.25); font-family:Arial,sans-serif;";
        document.body.appendChild(btn);

        const overlay = document.createElement("div");
        overlay.id = "modal-guia-atajos";
        overlay.style.cssText = "display:none; position:fixed; inset:0; z-index:100000; background:rgba(0,0,0,0.55); align-items:center; justify-content:center; font-family:Arial,sans-serif;";
        overlay.innerHTML = `
            <div style="background:#ffffff; color:#1F2421; width:min(92vw, 480px); border-radius:12px; padding:20px 22px; box-shadow:0 20px 40px rgba(0,0,0,0.35);">
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e5e7eb; padding-bottom:10px; margin-bottom:14px;">
                    <strong style="font-size:15px;">Atajos de Teclado — TRENTUNO</strong>
                    <button type="button" id="cerrar-guia-atajos" style="background:none; border:none; font-size:18px; cursor:pointer; color:#6b7280;">✕</button>
                </div>
                <div style="display:flex; flex-direction:column; gap:9px; font-size:12.5px;">
                    <div style="display:flex; justify-content:space-between;"><span>Cerrar ventana o limpiar selección</span><kbd style="background:#f3f4f6; border:1px solid #d1d5db; padding:2px 7px; border-radius:4px; font-weight:700;">Esc</kbd></div>
                    <div style="display:flex; justify-content:space-between;"><span>Navegar filas en el Gestor</span><div><kbd style="background:#f3f4f6; border:1px solid #d1d5db; padding:2px 7px; border-radius:4px; font-weight:700;">↑</kbd> <kbd style="background:#f3f4f6; border:1px solid #d1d5db; padding:2px 7px; border-radius:4px; font-weight:700;">↓</kbd></div></div>
                    <div style="display:flex; justify-content:space-between;"><span>Marcar / desmarcar fila activa</span><kbd style="background:#f3f4f6; border:1px solid #d1d5db; padding:2px 7px; border-radius:4px; font-weight:700;">Espacio</kbd></div>
                    <div style="display:flex; justify-content:space-between;"><span>Editar fila activa / Guardar modal</span><kbd style="background:#f3f4f6; border:1px solid #d1d5db; padding:2px 7px; border-radius:4px; font-weight:700;">Enter</kbd></div>
                    <div style="display:flex; justify-content:space-between;"><span>Ir directo al buscador de productos</span><kbd style="background:#f3f4f6; border:1px solid #d1d5db; padding:2px 7px; border-radius:4px; font-weight:700;">Ctrl + K</kbd></div>
                    <div style="display:flex; justify-content:space-between;"><span>Mostrar / ocultar esta ayuda</span><kbd style="background:#f3f4f6; border:1px solid #d1d5db; padding:2px 7px; border-radius:4px; font-weight:700;">?</kbd></div>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);

        btn.addEventListener("click", () => {
            overlay.style.display = overlay.style.display === "flex" ? "none" : "flex";
        });
        overlay.querySelector("#cerrar-guia-atajos").addEventListener("click", () => {
            overlay.style.display = "none";
        });
        overlay.addEventListener("click", (e) => {
            if (e.target === overlay) overlay.style.display = "none";
        });
    };

    document.addEventListener("keydown", (e) => {
        const tag = (document.activeElement && document.activeElement.tagName) || "";
        const enInputTexto = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
        const tipoInput = tag === "INPUT" ? (document.activeElement.type || "text").toLowerCase() : "";
        const escribiendoTexto = (tag === "INPUT" && !["checkbox", "radio", "button", "submit", "file"].includes(tipoInput)) || tag === "TEXTAREA";

        // 1. Ctrl + K -> Enfocar buscador o abrir Gestor
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
            e.preventDefault();
            const inputBusq = Array.from(document.querySelectorAll("input[type='text'], input[type='search'], input:not([type])")).find(inp =>
                /buscar código|buscar codigo/i.test(inp.placeholder || "") && inp.offsetParent !== null
            );
            if (inputBusq) {
                inputBusq.focus();
                inputBusq.select();
            } else {
                const btnGestor = Array.from(document.querySelectorAll("button")).find(b =>
                    /Gestionar Inventario/i.test(b.textContent.trim())
                );
                if (btnGestor) btnGestor.click();
            }
            return;
        }

        // 2. Escape -> Cerrar modal superior o limpiar selección masiva
        if (e.key === "Escape") {
            if (escribiendoTexto && document.activeElement) {
                document.activeElement.blur();
            }
            const cerroAlgo = cerrarModalSuperior();
            if (!cerroAlgo) {
                const btnLimpiar = document.getElementById("btn-limpiar-seleccion-masiva");
                if (btnLimpiar && btnLimpiar.offsetParent !== null) {
                    btnLimpiar.click();
                }
            }
            return;
        }

        // 3. Ayuda rápida con "?" fuera de campos de texto
        if (e.key === "?" && !escribiendoTexto) {
            e.preventDefault();
            const overlay = document.getElementById("modal-guia-atajos");
            if (overlay) overlay.style.display = overlay.style.display === "flex" ? "none" : "flex";
            return;
        }

        const modalAbierto = obtenerModalSuperiorAbierto();

        // 4. Enter -> Confirmar modal (si no es textarea) o abrir Editar en la fila activa
        if (e.key === "Enter") {
            if (tag === "TEXTAREA") return; // Permitir saltos de línea en descripción

            if (modalAbierto) {
                // Si está en el input de "Nueva Categoría" o "Nueva Subcategoría", dejar que su botón "+" actúe
                const contenedorCercano = document.activeElement?.parentElement;
                const btnMas = contenedorCercano?.querySelector("button");
                if (btnMas && btnMas.textContent.trim() === "+") {
                    e.preventDefault();
                    btnMas.click();
                    return;
                }
                if (confirmarModalSuperior(modalAbierto)) {
                    e.preventDefault();
                }
                return;
            }

            // Si estamos en el Gestor con una fila navegada con flechas, abrir Editar Producto
            const filas = obtenerFilasGestorVisibles();
            if (filas.length > 0 && indiceFilaActiva >= 0 && indiceFilaActiva < filas.length && !escribiendoTexto) {
                const btnEditar = Array.from(filas[indiceFilaActiva].querySelectorAll("button")).find(b =>
                    /Editar/i.test(b.textContent.trim())
                );
                if (btnEditar) {
                    e.preventDefault();
                    btnEditar.click();
                }
            }
            return;
        }

        // 5. Flechas Arriba / Abajo -> Navegar filas en el Gestor de Inventario Total
        if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !modalAbierto && tag !== "SELECT" && tag !== "TEXTAREA") {
            const filas = obtenerFilasGestorVisibles();
            if (filas.length > 0) {
                e.preventDefault();
                if (escribiendoTexto && document.activeElement) document.activeElement.blur();
                const delta = e.key === "ArrowDown" ? 1 : -1;
                resaltarFilaTeclado(indiceFilaActiva + delta);
            }
            return;
        }

        // 6. Barra Espaciadora -> Marcar / desmarcar checkbox de la fila activa
        if (e.key === " " && !modalAbierto && !enInputTexto) {
            const filas = obtenerFilasGestorVisibles();
            if (filas.length > 0 && indiceFilaActiva >= 0 && indiceFilaActiva < filas.length) {
                const chk = filas[indiceFilaActiva].querySelector("input.chk-masiva-prod");
                if (chk) {
                    e.preventDefault();
                    chk.click();
                }
            }
        }
    });

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", asegurarBotonYGuiaAtajos);
    } else {
        asegurarBotonYGuiaAtajos();
    }
})();
