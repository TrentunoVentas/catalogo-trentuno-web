// Manejadores independientes para Plantilla, Estructura, Stock Odoo y Precios Odoo
window.addEventListener("load", () => {
    const btnPlantilla = document.getElementById("btn-descargar-plantilla");
    if (btnPlantilla) {
        btnPlantilla.addEventListener("click", async () => {
            try {
                let lista = (typeof App !== "undefined" && Array.isArray(App.productos)) ? App.productos : [];
                if (lista.length === 0 && typeof SupabaseService !== "undefined") {
                    lista = await SupabaseService.obtenerProductos();
                }
                ExcelSync.descargarPlantillaEstructura(lista || []);
            } catch (err) {
                alert("Error generando plantilla: " + err.message);
            }
        });
    }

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

                await SupabaseService.guardarProductosMasivo(productos);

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
