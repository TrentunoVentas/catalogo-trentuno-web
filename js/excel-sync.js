// Motor inteligente de importación desde Odoo (Precios, Disponibilidad y Plantilla Completa)
const ExcelSync = {
    normalizarClave(texto) {
        return String(texto || "")
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-z0-9]/g, "");
    },

    parsearBooleano(valor) {
        if (typeof valor === "boolean") return valor;
        const v = String(valor || "").trim().toLowerCase();
        return ["si", "sí", "true", "1", "x", "nuevo", "reposicion", "por llegar"].includes(v);
    },

    parsearNumero(valor, defecto = 0) {
        if (typeof valor === "number" && !isNaN(valor)) return valor;
        const limpio = String(valor || "").replace(/[^0-9.,-]/g, "").replace(",", ".");
        const num = parseFloat(limpio);
        return isNaN(num) ? defecto : num;
    },

    async procesarArchivoExcel(file, productosExistentes = []) {
        return await this.leerArchivo(file, productosExistentes);
    },

    async leerArchivo(file, productosExistentes = []) {
        let listaBase = Array.isArray(productosExistentes) ? productosExistentes : [];
        if (listaBase.length === 0 && typeof SupabaseService !== "undefined") {
            try {
                const desdeNube = await SupabaseService.obtenerProductos();
                if (Array.isArray(desdeNube)) listaBase = desdeNube;
            } catch (e) {}
        }
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const data = new Uint8Array(e.target.result);
                    const workbook = XLSX.read(data, { type: "array" });
                    const sheetName = workbook.SheetNames[0];
                    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: "" });

                    if (!rows || rows.length === 0) {
                        reject(new Error("El archivo Excel está vacío."));
                        return;
                    }

                    // Mapa rápido de productos ya guardados en Supabase por código
                    const mapaExistentes = new Map();
                    listaBase.forEach(p => {
                        mapaExistentes.set(String(p.codigo || "").trim().toUpperCase(), p);
                    });

                    const columnas = Object.keys(rows[0]).map(c => this.normalizarClave(c));

                    // CASO A: Reporte de Listas de Precios de Odoo (product.pricelist)
                    if (columnas.some(c => c.includes("nombredelalistadeprecios")) || columnas.some(c => c.includes("reglasdelistadeprecios"))) {
                        const resultado = this.procesarListasPreciosOdoo(rows, mapaExistentes);
                        resolve(resultado);
                        return;
                    }

                    // CASO B: Reporte de Disponibilidad de Odoo (product.product)
                    if (columnas.includes("referencia") && columnas.some(c => c.includes("cantidadalamano"))) {
                        const resultado = this.procesarDisponibilidadOdoo(rows, mapaExistentes);
                        resolve(resultado);
                        return;
                    }

                    // CASO C: Plantilla Completa de Catálogo
                    const resultado = this.procesarPlantillaCompleta(rows, mapaExistentes);
                    resolve(resultado);
                } catch (err) {
                    reject(err);
                }
            };
            reader.onerror = () => reject(new Error("No se pudo leer el archivo seleccionado."));
            reader.readAsArrayBuffer(file);
        });
    },

    procesarListasPreciosOdoo(rows, mapaExistentes) {
        let listaActual = "";
        const acumulador = new Map();

        rows.forEach(row => {
            const rawLista = String(row["Nombre de la lista de precios"] || "").trim();
            if (rawLista) listaActual = rawLista;

            const codigo = String(
                row["Reglas de lista de precios/Producto/Referencia interna"] ||
                row["Referencia interna"] || ""
            ).trim();
            if (!codigo) return;

            const codigoKey = codigo.toUpperCase();
            const nombreOdoo = String(
                row["Reglas de lista de precios/Producto/Nombre"] ||
                row["Nombre"] || ""
            ).trim();
            const precio = this.parsearNumero(
                row["Reglas de lista de precios/Precio fijo"] ?? row["Precio fijo"], 0
            );

            if (!acumulador.has(codigoKey)) {
                const previo = mapaExistentes.get(codigoKey);
                acumulador.set(codigoKey, previo ? { ...previo } : {
                    codigo: codigo,
                    marca: "",
                    descripcion: nombreOdoo,
                    categoria: "SIN CATEGORÍA",
                    subcategoria: "",
                    general: 0,
                    sf: 0,
                    fermaca: 0,
                    cantidad: 1,
                    almacen_mcbo: 0,
                    almacen_ccs: 0,
                    almacen_gua: 0,
                    nuevo: true,
                    reposicion: false,
                    por_llegar: false,
                    ocultar_stock: false,
                    es_compuesto: false,
                    receta: "",
                    imagen: `${codigo}.jpg`
                });
            }

            const item = acumulador.get(codigoKey);
            const listaNorm = this.normalizarClave(listaActual);

            if (listaNorm.includes("distribuidor") || listaNorm.includes("sf")) {
                item.sf = precio;
            } else if (listaNorm.includes("fermaca")) {
                item.fermaca = precio;
            } else {
                item.general = precio;
            }
        });

        const productos = Array.from(acumulador.values());
        return {
            productos,
            resumen: `Listas de Precios Odoo (${productos.length} productos)`
        };
    },

    procesarDisponibilidadOdoo(rows, mapaExistentes) {
        const acumulador = new Map();

        rows.forEach(row => {
            const codigo = String(row["Referencia"] || "").trim();
            if (!codigo) return;

            const codigoKey = codigo.toUpperCase();
            const nombreOdoo = String(row["Nombre"] || "").trim();
            const stock = this.parsearNumero(row["Cantidad a la mano"], 0);

            const previo = mapaExistentes.get(codigoKey);
            const item = previo ? { ...previo } : {
                codigo: codigo,
                marca: "",
                descripcion: nombreOdoo,
                categoria: "SIN CATEGORÍA",
                subcategoria: "",
                general: 0,
                sf: 0,
                fermaca: 0,
                cantidad: 1,
                almacen_mcbo: 0,
                almacen_ccs: 0,
                almacen_gua: 0,
                nuevo: true,
                reposicion: false,
                por_llegar: false,
                ocultar_stock: false,
                es_compuesto: false,
                receta: "",
                imagen: `${codigo}.jpg`
            };

            // Actualiza stock disponible sin borrar fotos ni descripciones técnicas
            item.almacen_mcbo = stock;
            acumulador.set(codigoKey, item);
        });

        const productos = Array.from(acumulador.values());
        return {
            productos,
            resumen: `Disponibilidad Odoo (${productos.length} productos)`
        };
    },

    procesarPlantillaCompleta(rows, mapaExistentes) {
        const productos = rows.map(row => {
            const map = {};
            Object.keys(row).forEach(k => { map[this.normalizarClave(k)] = row[k]; });

            const codigo = String(map.codigo || map.referencia || "").trim();
            if (!codigo) return null;

            const previo = mapaExistentes.get(codigo.toUpperCase()) || {};

            return {
                codigo: codigo,
                marca: String(map.marca ?? previo.marca ?? "").trim(),
                descripcion: String(map.descripcion ?? map.nombre ?? previo.descripcion ?? "").trim(),
                categoria: String(map.categoria ?? previo.categoria ?? "SIN CATEGORÍA").trim(),
                subcategoria: String(map.subcategoria ?? previo.subcategoria ?? "").trim(),
                general: map.general !== undefined && map.general !== "" ? this.parsearNumero(map.general, 0) : (previo.general || 0),
                sf: map.sf !== undefined && map.sf !== "" ? this.parsearNumero(map.sf, 0) : (previo.sf || 0),
                fermaca: map.fermaca !== undefined && map.fermaca !== "" ? this.parsearNumero(map.fermaca, 0) : (previo.fermaca || 0),
                cantidad: map.cantidad !== undefined && map.cantidad !== "" ? parseInt(this.parsearNumero(map.cantidad, 1)) : (previo.cantidad || 1),
                almacen_mcbo: map.almacenmcbo !== undefined && map.almacenmcbo !== "" ? this.parsearNumero(map.almacenmcbo, 0) : (previo.almacen_mcbo || 0),
                almacen_ccs: map.almacenccs !== undefined && map.almacenccs !== "" ? this.parsearNumero(map.almacenccs, 0) : (previo.almacen_ccs || 0),
                almacen_gua: map.almacengua !== undefined && map.almacengua !== "" ? this.parsearNumero(map.almacengua, 0) : (previo.almacen_gua || 0),
                nuevo: map.nuevo !== undefined && map.nuevo !== "" ? this.parsearBooleano(map.nuevo) : Boolean(previo.nuevo),
                reposicion: map.reposicion !== undefined && map.reposicion !== "" ? this.parsearBooleano(map.reposicion) : Boolean(previo.reposicion),
                por_llegar: map.porllegar !== undefined && map.porllegar !== "" ? this.parsearBooleano(map.porllegar) : Boolean(previo.por_llegar),
                ocultar_stock: map.ocultarstock !== undefined && map.ocultarstock !== "" ? this.parsearBooleano(map.ocultarstock) : Boolean(previo.ocultar_stock),
                es_compuesto: map.escompuesto !== undefined && map.escompuesto !== "" ? this.parsearBooleano(map.escompuesto) : Boolean(previo.es_compuesto),
                receta: String(map.receta ?? previo.receta ?? "").trim(),
                imagen: String(map.imagen ?? previo.imagen ?? `${codigo}.jpg`).trim()
            };
        }).filter(Boolean);

        return {
            productos,
            resumen: `Plantilla Completa (${productos.length} productos)`
        };
    }
};


