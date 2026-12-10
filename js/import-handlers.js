// Manejadores independientes con detección automática de conexión Supabase y barra flotante de progreso
window.addEventListener("load", () => {
    // Poblar los <select> de Marcas, Categorías y Subcategorías con TODOS los valores reales cargados en productos
    const refrescarSelectoresDesdeProductos = async () => {
        let prods = (typeof App !== "undefined" && Array.isArray(App.productos)) ? App.productos : [];
        if (prods.length === 0) {
            const cli = obtenerClienteSupabase();
            if (cli) {
                const { data } = await cli.from("productos").select("marca,categoria,subcategoria");
                prods = data || [];
            }
        }
        if (!prods.length) return;

        const marcasUnicas = [...new Set(
            prods.map(p => String(p.marca || "").replace(/\.[^/.]+$/, "").trim()).filter(Boolean)
        )].sort((a, b) => a.localeCompare(b));

        const catsUnicas = [...new Set(
            prods.map(p => String(p.categoria || "").trim()).filter(Boolean)
        )].sort((a, b) => a.localeCompare(b));

        const subcatsUnicas = [...new Set(
            prods.map(p => String(p.subcategoria || "").trim()).filter(Boolean)
        )].sort((a, b) => a.localeCompare(b));

        // Detectar los dos <select multiple> (Marcas y Categorías)
        const selectsMulti = Array.from(document.querySelectorAll("select[multiple]"));
        if (selectsMulti[0] && marcasUnicas.length > 0) {
            selectsMulti[0].innerHTML = `<option value="Todas" selected>Todas las marcas (${marcasUnicas.length})</option>` +
                marcasUnicas.map(m => `<option value="${m}">${m}</option>`).join("");
        }
        if (selectsMulti[1] && catsUnicas.length > 0) {
            selectsMulti[1].innerHTML = `<option value="Todas" selected>Todas las categorías (${catsUnicas.length})</option>` +
                catsUnicas.map(c => `<option value="${c}">${c}</option>`).join("");
        }

        // Detectar el select de Subcategoría (el que empieza con opción "Todas")
        const selectsSimples = Array.from(document.querySelectorAll("select:not([multiple])"));
        const selSub = selectsSimples.find(s => s.options[0] && s.options[0].text.trim().startsWith("Todas"));
        if (selSub && subcatsUnicas.length > 0) {
            selSub.innerHTML = `<option value="Todas">Todas (${subcatsUnicas.length})</option>` +
                subcatsUnicas.map(sc => `<option value="${sc}">${sc}</option>`).join("");
        }
    };

    setTimeout(refrescarSelectoresDesdeProductos, 900);
    const crearWidgetProgreso = () => {
        let box = document.getElementById("upload-progress-toast");
        if (!box) {
            box = document.createElement("div");
            box.id = "upload-progress-toast";
            box.className = "fixed bottom-4 right-4 z-50 w-80 bg-[#2b2825] text-white border border-stone-600 rounded-xl shadow-2xl p-3.5 transition-all duration-300 hidden";
            box.innerHTML = `
                <div class="flex items-center justify-between mb-1.5">
                    <span id="toast-titulo" class="text-xs font-bold text-[#B3D2B5] truncate">Cargando datos...</span>
                    <span id="toast-porcentaje" class="text-xs font-mono font-bold text-[#F1C1AA]">0%</span>
                </div>
                <div class="w-full bg-stone-700 rounded-full h-2 overflow-hidden mb-1.5">
                    <div id="toast-barra" class="bg-[#B3D2B5] h-2 rounded-full transition-all duration-200" style="width: 0%"></div>
                </div>
                <div id="toast-detalle" class="text-[11px] text-stone-300 truncate">Preparando archivo...</div>
            `;
            document.body.appendChild(box);
        }
        return box;
    };

    const actualizarProgreso = (titulo, porcentaje, detalle, esError = false) => {
        const box = crearWidgetProgreso();
        box.classList.remove("hidden");
        const tTitulo = document.getElementById("toast-titulo");
        const tPorc = document.getElementById("toast-porcentaje");
        const tBarra = document.getElementById("toast-barra");
        const tDet = document.getElementById("toast-detalle");

        tTitulo.textContent = titulo;
        tTitulo.className = esError ? "text-xs font-bold text-[#BC5E58] truncate" : "text-xs font-bold text-[#B3D2B5] truncate";
        tPorc.textContent = `${porcentaje}%`;
        tBarra.style.width = `${porcentaje}%`;
        tBarra.className = esError ? "bg-[#BC5E58] h-2 rounded-full transition-all duration-200" : "bg-[#B3D2B5] h-2 rounded-full transition-all duration-200";
        tDet.textContent = detalle;
    };

    const ocultarProgresoDespues = (ms = 5000) => {
        setTimeout(() => {
            const box = document.getElementById("upload-progress-toast");
            if (box) box.classList.add("hidden");
        }, ms);
    };

    // Detector inteligente del objeto cliente de Supabase dentro de window o SupabaseService
        const obtenerClienteSupabase = () => {
        if (typeof SupabaseService !== "undefined") {
            if (SupabaseService.client && typeof SupabaseService.client.from === "function") return SupabaseService.client;
            if (SupabaseService.db && typeof SupabaseService.db.from === "function") return SupabaseService.db;
            if (SupabaseService.supabase && typeof SupabaseService.supabase.from === "function") return SupabaseService.supabase;
            for (const key of Object.keys(SupabaseService)) {
                const val = SupabaseService[key];
                if (val && typeof val === "object" && typeof val.from === "function") return val;
            }
        }
        if (window.supabase && typeof window.supabase.createClient === "function" && "" && "") {
            if (!window._trentunoSupaClient) {
                window._trentunoSupaClient = window.supabase.createClient("", "");
            }
            return window._trentunoSupaClient;
        }
        return null;
    };

    const btnPlantilla = document.getElementById("btn-descargar-plantilla");
    if (btnPlantilla) {
        btnPlantilla.addEventListener("click", async () => {
            try {
                let lista = (typeof App !== "undefined" && Array.isArray(App.productos)) ? App.productos : [];
                if (lista.length === 0) {
                    const cli = obtenerClienteSupabase();
                    if (cli) {
                        const { data } = await cli.from("productos").select("*");
                        lista = data || [];
                    }
                }
                ExcelSync.descargarPlantillaEstructura(lista || []);
            } catch (err) {
                alert("Error generando plantilla: " + err.message);
            }
        });
    }

    const guardarEnNubeConProgreso = async (productos, nombreArchivo) => {
        const total = productos.length;
        const TAM_LOTE = 50;
        let procesados = 0;

        // 1. Buscar método masivo nativo en SupabaseService
        let metodoMasivo = null;
        if (typeof SupabaseService !== "undefined") {
            for (const key of Object.keys(SupabaseService)) {
                if (typeof SupabaseService[key] === "function" && /masivo|lote|upsert|importar|bulk/i.test(key)) {
                    metodoMasivo = SupabaseService[key].bind(SupabaseService);
                    break;
                }
            }
        }

        const cliente = obtenerClienteSupabase();

        if (!metodoMasivo && !cliente) {
            // Último intento: instanciar directamente con window.supabase si existen las constantes globales
            if (window.supabase && typeof SUPABASE_URL !== "undefined" && typeof SUPABASE_ANON_KEY !== "undefined") {
                const tempCli = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
                for (let i = 0; i < total; i += TAM_LOTE) {
                    const lote = productos.slice(i, i + TAM_LOTE);
                    const { error } = await tempCli.from("productos").upsert(lote, { onConflict: "codigo" });
                    if (error) throw new Error(error.message);
                    procesados += lote.length;
                    const pct = Math.min(95, Math.round(15 + (procesados / total) * 80));
                    actualizarProgreso(`Subiendo: ${nombreArchivo}`, pct, `Guardados ${procesados} de ${total} productos...`);
                }
                return;
            }
            throw new Error("No se detectó el cliente de Supabase. Revisa js/supabase-client.js.");
        }

        for (let i = 0; i < total; i += TAM_LOTE) {
            const lote = productos.slice(i, i + TAM_LOTE);
            if (cliente) {
                const { error } = await cliente.from("productos").upsert(lote, { onConflict: "codigo" });
                if (error) throw new Error(error.message);
            } else {
                await metodoMasivo(lote);
            }

            procesados += lote.length;
            const pct = Math.min(95, Math.round(15 + (procesados / total) * 80));
            actualizarProgreso(
                `Subiendo: ${nombreArchivo}`,
                pct,
                `Guardados ${procesados} de ${total} productos en Supabase...`
            );
        }
    };

    const enlazarInputExcel = (inputId, metodoSync) => {
        const inp = document.getElementById(inputId);
        if (!inp) return;

        inp.addEventListener("change", async (e) => {
            const file = e.target.files[0];
            if (!file) return;

            try {
                actualizarProgreso(`Leyendo: ${file.name}`, 10, "Analizando filas y columnas del Excel...");

                let listaActual = (typeof App !== "undefined" && Array.isArray(App.productos)) ? App.productos : [];
                const { productos, resumen } = await ExcelSync[metodoSync](file, listaActual);

                if (!productos || productos.length === 0) {
                    actualizarProgreso("Sin coincidencias", 100, "No hubo códigos coincidentes para actualizar.", true);
                    ocultarProgresoDespues(4500);
                    return;
                }

                await guardarEnNubeConProgreso(productos, file.name);

                actualizarProgreso("Refrescando catálogo...", 98, "Sincronizando vista con la base de datos...");
                if (typeof App !== "undefined" && typeof App.cargarDatos === "function") {
                    await App.cargarDatos();
                    await refrescarSelectoresDesdeProductos();
                }

                actualizarProgreso("¡Carga completada!", 100, resumen);
                ocultarProgresoDespues(6000);
            } catch (err) {
                console.error("Error importando Excel:", err);
                actualizarProgreso("Error en carga", 100, err.message, true);
                ocultarProgresoDespues(7000);
            } finally {
                inp.value = "";
            }
        });
    };

    enlazarInputExcel("input-excel-estructura", "procesarEstructura");
    enlazarInputExcel("input-excel-stock", "procesarStockOdoo");
    enlazarInputExcel("input-excel-precios", "procesarPreciosOdoo");
        // Subida masiva de imágenes al bucket IMAGENES (vía SupabaseService o REST API directa)
    const inpFotos = document.getElementById("input-imagenes-masivo");
    if (inpFotos) {
        inpFotos.addEventListener("change", async (e) => {
            const archivos = Array.from(e.target.files || []).filter(f => f.type.startsWith("image/"));
            if (archivos.length === 0) return;

            const cliente = obtenerClienteSupabase();
            const supaUrl = "";
            const supaKey = "";

            let metodoSubidaNativo = null;
            if (typeof SupabaseService !== "undefined") {
                for (const k of Object.keys(SupabaseService)) {
                    if (typeof SupabaseService[k] === "function" && /subir|upload|imagen|image|foto/i.test(k) && !/url/i.test(k)) {
                        metodoSubidaNativo = SupabaseService[k].bind(SupabaseService);
                        break;
                    }
                }
            }

            if ((!cliente || !cliente.storage) && !metodoSubidaNativo && (!supaUrl || !supaKey)) {
                actualizarProgreso("Error de conexión", 100, "No se encontraron credenciales de Supabase Storage.", true);
                ocultarProgresoDespues(6000);
                inpFotos.value = "";
                return;
            }

            const total = archivos.length;
            let subidas = 0;
            let errores = 0;
            let ultimoError = "";
            const LOTE = 8;

            actualizarProgreso("Subiendo imágenes...", 5, `Preparando ${total} imágenes para Supabase...`);

            for (let i = 0; i < total; i += LOTE) {
                const grupo = archivos.slice(i, i + LOTE);
                await Promise.all(grupo.map(async (file) => {
                    const nombreLimpio = file.name.trim();
                    try {
                        if (cliente && cliente.storage) {
                            const { error } = await cliente.storage
                                .from("IMAGENES")
                                .upload(nombreLimpio, file, {
                                    cacheControl: "3600",
                                    upsert: true,
                                    contentType: file.type || "image/jpeg"
                                });
                            if (error) throw new Error(error.message);
                        } else if (supaUrl && supaKey) {
                            const endpoint = `${supaUrl}/storage/v1/object/IMAGENES/${encodeURIComponent(nombreLimpio)}`;
                            const resp = await fetch(endpoint, {
                                method: "POST",
                                headers: {
                                    "Authorization": `Bearer ${supaKey}`,
                                    "apikey": supaKey,
                                    "Content-Type": file.type || "image/jpeg",
                                    "x-upsert": "true"
                                },
                                body: file
                            });
                            if (!resp.ok) {
                                const errData = await resp.json().catch(() => ({}));
                                throw new Error(errData.message || errData.error || `HTTP ${resp.status}`);
                            }
                        } else {
                            await metodoSubidaNativo(file, nombreLimpio);
                        }
                        subidas++;
                    } catch (err) {
                        console.error("Error subiendo", nombreLimpio, err.message);
                        ultimoError = err.message;
                        errores++;
                    }
                }));

                const pct = Math.min(99, Math.round(((i + grupo.length) / total) * 100));
                const txtErrores = errores > 0 ? ` (${errores} fallidas)` : "";
                actualizarProgreso(
                    "Subiendo fotos a la nube...",
                    pct,
                    `Completadas ${subidas} de ${total} imágenes${txtErrores}...`
                );
            }

            if (errores === 0) {
                actualizarProgreso("¡Fotos cargadas!", 100, `${subidas} imágenes subidas/actualizadas en IMAGENES.`);
            } else {
                actualizarProgreso("Carga con advertencias", 100, `Subidas: ${subidas} | Fallidas: ${errores} (${ultimoError})`, true);
            }
            ocultarProgresoDespues(8000);
            inpFotos.value = "";
        });
    }
});




