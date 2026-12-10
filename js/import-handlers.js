// Manejadores independientes con barra de progreso flotante abajo a la derecha
window.addEventListener("load", () => {
    // Crear widget flotante de progreso abajo a la derecha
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

    const btnPlantilla = document.getElementById("btn-descargar-plantilla");
    if (btnPlantilla) {
        btnPlantilla.addEventListener("click", async () => {
            try {
                let lista = (typeof App !== "undefined" && Array.isArray(App.productos)) ? App.productos : [];
                if (lista.length === 0 && typeof SupabaseService !== "undefined" && SupabaseService.client) {
                    const { data } = await SupabaseService.client.from("productos").select("*");
                    lista = data || [];
                }
                ExcelSync.descargarPlantillaEstructura(lista || []);
            } catch (err) {
                alert("Error generando plantilla: " + err.message);
            }
        });
    }

    const guardarEnNubeConProgreso = async (productos, nombreArchivo) => {
        const cliente = (typeof SupabaseService !== "undefined")
            ? (SupabaseService.client || SupabaseService.supabase || window.supabaseClient)
            : null;

        if (!cliente || typeof cliente.from !== "function") {
            throw new Error("No se encontró conexión activa con Supabase.");
        }

        const total = productos.length;
        const TAM_LOTE = 50;
        let procesados = 0;

        for (let i = 0; i < total; i += TAM_LOTE) {
            const lote = productos.slice(i, i + TAM_LOTE);
            const { error } = await cliente.from("productos").upsert(lote, { onConflict: "codigo" });
            if (error) throw new Error(error.message);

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

            const statusText = document.getElementById("status-text");
            try {
                actualizarProgreso(`Leyendo: ${file.name}`, 10, "Analizando filas y columnas del Excel...");
                if (statusText) statusText.textContent = `Procesando ${file.name}...`;

                let listaActual = (typeof App !== "undefined" && Array.isArray(App.productos)) ? App.productos : [];
                const { productos, resumen } = await ExcelSync[metodoSync](file, listaActual);

                if (!productos || productos.length === 0) {
                    actualizarProgreso("Sin coincidencias", 100, "No hubo códigos coincidentes para actualizar.", true);
                    ocultarProgresoDespues(4500);
                    if (statusText) statusText.textContent = "Sin cambios aplicados";
                    return;
                }

                await guardarEnNubeConProgreso(productos, file.name);

                actualizarProgreso("Refrescando catálogo...", 98, "Sincronizando vista con la base de datos...");
                if (typeof App !== "undefined" && typeof App.cargarDatos === "function") {
                    await App.cargarDatos();
                }

                actualizarProgreso("¡Carga completada!", 100, resumen);
                if (statusText) statusText.textContent = `Sincronizado (${resumen})`;
                ocultarProgresoDespues(6000);
            } catch (err) {
                console.error("Error importando Excel:", err);
                actualizarProgreso("Error en carga", 100, err.message, true);
                ocultarProgresoDespues(7000);
                if (statusText) statusText.textContent = "Error en importación";
            } finally {
                inp.value = "";
            }
        });
    };

    enlazarInputExcel("input-excel-estructura", "procesarEstructura");
    enlazarInputExcel("input-excel-stock", "procesarStockOdoo");
    enlazarInputExcel("input-excel-precios", "procesarPreciosOdoo");
});
