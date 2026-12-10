// Manejadores independientes para Plantilla, Estructura, Stock Odoo y Precios Odoo
window.addEventListener("load", () => {
    const btnPlantilla = document.getElementById("btn-descargar-plantilla");
    if (btnPlantilla) {
        btnPlantilla.addEventListener("click", async () => {
            try {
                let lista = (typeof App !== "undefined" && Array.isArray(App.productos)) ? App.productos : [];
                if (lista.length === 0 && typeof SupabaseService !== "undefined") {
                    if (typeof SupabaseService.obtenerProductos === "function") {
                        lista = await SupabaseService.obtenerProductos();
                    } else if (SupabaseService.client) {
                        const { data } = await SupabaseService.client.from("productos").select("*");
                        lista = data || [];
                    }
                }
                ExcelSync.descargarPlantillaEstructura(lista || []);
            } catch (err) {
                alert("Error generando plantilla: " + err.message);
            }
        });
    }

    const guardarEnNube = async (productos) => {
        if (typeof SupabaseService !== "undefined") {
            if (typeof SupabaseService.guardarProductosMasivo === "function") {
                return await SupabaseService.guardarProductosMasivo(productos);
            }
            if (typeof SupabaseService.upsertProductos === "function") {
                return await SupabaseService.upsertProductos(productos);
            }
            if (typeof SupabaseService.guardarLote === "function") {
                return await SupabaseService.guardarLote(productos);
            }
            if (typeof SupabaseService.importarProductos === "function") {
                return await SupabaseService.importarProductos(productos);
            }
            // Fallback directo al cliente Supabase (en lotes de 100 para máxima estabilidad)
            const cliente = SupabaseService.client || SupabaseService.supabase || window.supabaseClient;
            if (cliente && typeof cliente.from === "function") {
                for (let i = 0; i < productos.length; i += 100) {
                    const lote = productos.slice(i, i + 100);
                    const { error } = await cliente.from("productos").upsert(lote, { onConflict: "codigo" });
                    if (error) throw new Error(error.message);
                }
                return;
            }
            // Último recurso: guardar uno por uno si solo existe guardarProducto
            if (typeof SupabaseService.guardarProducto === "function") {
                for (const p of productos) {
                    await SupabaseService.guardarProducto(p);
                }
                return;
            }
        }
        throw new Error("No se encontró conexión activa con SupabaseService.");
    };

    const enlazarInputExcel = (inputId, metodoSync) => {
        const inp = document.getElementById(inputId);
        if (!inp) return;

        inp.addEventListener("change", async (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const statusText = document.getElementById("status-text");
            try {
                if (statusText) statusText.textContent = `Procesando ${file.name}...`;

                let listaActual = (typeof App !== "undefined" && Array.isArray(App.productos)) ? App.productos : [];
                const { productos, resumen } = await ExcelSync[metodoSync](file, listaActual);

                if (!productos || productos.length === 0) {
                    alert("No se encontraron códigos coincidentes con tu catálogo actual.");
                    if (statusText) statusText.textContent = "Sin cambios aplicados";
                    return;
                }

                if (statusText) statusText.textContent = `Guardando ${productos.length} productos en la nube...`;
                await guardarEnNube(productos);

                if (typeof App !== "undefined" && typeof App.cargarDatos === "function") {
                    await App.cargarDatos();
                } else {
                    window.location.reload();
                }

                if (statusText) statusText.textContent = `Sincronizado (${resumen})`;
                alert(`✅ Importación completada con éxito:\n\n${resumen}`);
            } catch (err) {
                console.error("Error importando Excel:", err);
                alert("❌ Error al importar Excel:\n" + err.message);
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
