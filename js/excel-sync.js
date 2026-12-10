// Motor especializado en 3 flujos independientes: Estructura Maestro, Stock Odoo (Cantidades / Ubicaciones) y Precios Odoo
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
        let s = String(valor || "").trim();
        if (!s || s.toUpperCase() === "#N/A" || s.toUpperCase() === "N/A" || s === "-") return defecto;

        if (s.includes(",") && s.includes(".")) {
            if (s.lastIndexOf(",") > s.lastIndexOf(".")) {
                s = s.replace(/\./g, "").replace(",", ".");
            } else {
                s = s.replace(/,/g, "");
            }
        } else if (s.includes(",")) {
            s = s.replace(",", ".");
        }
        s = s.replace(/[^0-9.-]/g, "");
        const num = parseFloat(s);
        return isNaN(num) ? defecto : num;
    },

    async obtenerMapaExistentes(productosExistentes = []) {
        let lista = Array.isArray(productosExistentes) ? productosExistentes : [];
        if (lista.length === 0 && typeof SupabaseService !== "undefined") {
            try {
                if (typeof SupabaseService.obtenerProductos === "function") {
                    const nube = await SupabaseService.obtenerProductos();
                    if (Array.isArray(nube)) lista = nube;
                } else if (SupabaseService.client) {
                    const { data } = await SupabaseService.client.from("productos").select("*");
                    if (Array.isArray(data)) lista = data;
                }
            } catch (e) {}
        }
        const mapa = new Map();
        lista.forEach(p => {
            const k = String(p.codigo || "").trim().toUpperCase();
            if (k) mapa.set(k, p);
        });
        return mapa;
    },

    leerExcelCrudo(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const data = new Uint8Array(e.target.result);
                    const wb = XLSX.read(data, { type: "array" });
                    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: "" });
                    if (!rows || rows.length === 0) {
                        reject(new Error("El archivo Excel está vacío."));
                        return;
                    }
                    resolve(rows);
                } catch (err) {
                    reject(err);
                }
            };
            reader.onerror = () => reject(new Error("Error leyendo el archivo Excel."));
            reader.readAsArrayBuffer(file);
        });
    },

    // MODO 1: ESTRUCTURA DE CÓDIGOS (Soporta inventario_herrajes.xlsx y Plantilla_Estructura_Trentuno.xlsx)
    async procesarEstructura(file, productosExistentes = []) {
        const mapaExistentes = await this.obtenerMapaExistentes(productosExistentes);
        const rows = await this.leerExcelCrudo(file);
        let creados = 0;
        let actualizados = 0;

        const productos = rows.map(row => {
            const map = {};
            Object.keys(row).forEach(k => { map[this.normalizarClave(k)] = row[k]; });

            const codigo = String(map.codigo || map.referencia || "").trim();
            if (!codigo) return null;

            const k = codigo.toUpperCase();
            const previo = mapaExistentes.get(k);
            if (previo) actualizados++; else creados++;

            const rawImg = String(map.nombreimagen || map.nombredelaimagen || map.imagen || previo?.imagen || `${codigo}.jpg`).trim();
            const imagenFinal = rawImg && !rawImg.match(/\.(jpg|jpeg|png|webp)$/i) ? `${rawImg}.jpg` : rawImg;

            const rawMarca = map.marca !== undefined && map.marca !== "" ? String(map.marca).trim() : (previo?.marca || "");
            const marcaLimpia = rawMarca.replace(/\.[^/.]+$/, "");

            return {
                codigo: codigo,
                marca: marcaLimpia,
                imagen: imagenFinal || `${codigo}.jpg`,
                descripcion: map.descripcion !== undefined && map.descripcion !== "" ? String(map.descripcion).trim() : (previo?.descripcion || ""),
                categoria: map.categoria !== undefined && map.categoria !== "" ? String(map.categoria).trim() : (previo?.categoria || "SIN CATEGORÍA"),
                subcategoria: map.subcategoria !== undefined ? String(map.subcategoria).trim() : (previo?.subcategoria || ""),
                cantidad: map.cantidad !== undefined && map.cantidad !== "" ? parseInt(this.parsearNumero(map.cantidad, 1)) : (previo?.cantidad || 1),
                nuevo: map.nuevo !== undefined && map.nuevo !== "" ? this.parsearBooleano(map.nuevo) : Boolean(previo?.nuevo),
                reposicion: map.reposicion !== undefined && map.reposicion !== "" ? this.parsearBooleano(map.reposicion) : Boolean(previo?.reposicion),
                por_llegar: map.porllegar !== undefined && map.porllegar !== "" ? this.parsearBooleano(map.porllegar) : Boolean(previo?.por_llegar),
                ocultar_stock: map.ocultarstock !== undefined && map.ocultarstock !== "" ? this.parsearBooleano(map.ocultarstock) : (map.ocultar !== undefined && map.ocultar !== "" ? this.parsearBooleano(map.ocultar) : Boolean(previo?.ocultar_stock)),
                es_compuesto: map.escompuesto !== undefined && map.escompuesto !== "" ? this.parsearBooleano(map.escompuesto) : Boolean(previo?.es_compuesto),
                receta: map.receta !== undefined ? String(map.receta).trim() : (previo?.receta || ""),
                general: map.general !== undefined && map.general !== "" ? this.parsearNumero(map.general, previo?.general || 0) : (previo?.general || 0),
                sf: map.sf !== undefined && map.sf !== "" ? this.parsearNumero(map.sf, previo?.sf || 0) : (previo?.sf || 0),
                fermaca: map.fermaca !== undefined && map.fermaca !== "" ? this.parsearNumero(map.fermaca, previo?.fermaca || 0) : (previo?.fermaca || 0),
                almacen_mcbo: map.almacenmcbo !== undefined && map.almacenmcbo !== "" ? this.parsearNumero(map.almacenmcbo, previo?.almacen_mcbo || 0) : (previo?.almacen_mcbo || 0),
                almacen_ccs: map.almacenccs !== undefined && map.almacenccs !== "" ? this.parsearNumero(map.almacenccs, previo?.almacen_ccs || 0) : (previo?.almacen_ccs || 0),
                almacen_gua: map.almacengua !== undefined && map.almacengua !== "" ? this.parsearNumero(map.almacengua, previo?.almacen_gua || 0) : (previo?.almacen_gua || 0)
            };
        }).filter(Boolean);

        return {
            productos,
            resumen: `Estructura: ${creados} nuevos creados, ${actualizados} actualizados`
        };
    },

    // MODO 2: STOCK ODOO (Soporta Cantidades (stock.quant) con MCB/Existencias, CS/Existencias, GTI/Existencias y Variante del producto)
    async procesarStockOdoo(file, productosExistentes = []) {
        const mapaExistentes = await this.obtenerMapaExistentes(productosExistentes);
        if (mapaExistentes.size === 0) {
            throw new Error("Primero debes cargar tu Estructura de Catálogo antes de actualizar el stock.");
        }

        const rows = await this.leerExcelCrudo(file);
        const columnasNorm = Object.keys(rows[0]).map(c => this.normalizarClave(c));
        const esStockQuant = columnasNorm.includes("codigodereferenciadeproducto") || columnasNorm.includes("nombreenpantalla");

        // Reiniciar a 0 los almacenes de los códigos en catálogo antes de sumar el reporte actual
        const actualizadosMap = new Map();
        mapaExistentes.forEach((prod, k) => {
            actualizadosMap.set(k, {
                ...prod,
                almacen_mcbo: 0,
                almacen_ccs: 0,
                almacen_gua: 0
            });
        });

        let coincidencias = 0;

        rows.forEach(row => {
            if (esStockQuant) {
                // Formato: Cantidades (stock.quant)
                const nombreProd = String(row["Producto/Nombre"] || "").trim();
                const codigo = String(row["Código de referencia de producto"] || "").trim();
                const ubicacion = String(row["Nombre en pantalla"] || "").trim().toUpperCase();

                // Saltar filas de cabecera de grupo (ej: "CARACAS (457)", "Indefinido (1272)") donde Producto/Nombre está vacío
                if (!nombreProd || !codigo) return;

                const k = codigo.toUpperCase();
                if (!actualizadosMap.has(k)) return;

                const cant = Math.max(0, this.parsearNumero(row["Cantidad en inventario"], 0));
                const item = actualizadosMap.get(k);

                if (ubicacion === "MCB/EXISTENCIAS") {
                    item.almacen_mcbo += cant;
                    coincidencias++;
                } else if (ubicacion === "CS/EXISTENCIAS") {
                    item.almacen_ccs += cant;
                    coincidencias++;
                } else if (ubicacion === "GTI/EXISTENCIAS") {
                    item.almacen_gua += cant;
                    coincidencias++;
                }
            } else {
                // Formato: Variante del producto (product.product)
                const codigo = String(row["Referencia"] || row["Código"] || "").trim();
                if (!codigo) return;
                const k = codigo.toUpperCase();
                if (!actualizadosMap.has(k)) return;

                const cant = Math.max(0, this.parsearNumero(row["Cantidad a la mano"], 0));
                const item = actualizadosMap.get(k);
                item.almacen_mcbo = cant;
                coincidencias++;
            }
        });

        const productos = Array.from(actualizadosMap.values());
        return {
            productos,
            resumen: esStockQuant
                ? `Stock Odoo (Mcbo/Ccs/Gua): ${coincidencias} registros aplicados en ${productos.length} productos`
                : `Stock Odoo General: ${coincidencias} productos actualizados`
        };
    },

    // MODO 3: PRECIOS ODOO (Soporta Lista de precios (product.pricelist) de Odoo)
    async procesarPreciosOdoo(file, productosExistentes = []) {
        const mapaExistentes = await this.obtenerMapaExistentes(productosExistentes);
        if (mapaExistentes.size === 0) {
            throw new Error("Primero debes cargar tu Estructura de Catálogo antes de actualizar los precios.");
        }

        const rows = await this.leerExcelCrudo(file);
        const columnas = Object.keys(rows[0]).map(c => this.normalizarClave(c));
        if (!columnas.some(c => c.includes("listadeprecios") || c.includes("preciofijo"))) {
            throw new Error("Este archivo no parece ser el reporte 'Lista de precios' de Odoo.");
        }

        let listaActual = "";
        const actualizadosMap = new Map();
        const codigosIgnorados = new Set();

        rows.forEach(row => {
            const rawLista = String(row["Nombre de la lista de precios"] || "").trim();
            if (rawLista) listaActual = rawLista;

            const codigo = String(
                row["Reglas de lista de precios/Producto/Referencia interna"] ||
                row["Referencia interna"] || ""
            ).trim();
            if (!codigo) return;

            const k = codigo.toUpperCase();
            if (!mapaExistentes.has(k)) {
                codigosIgnorados.add(k);
                return;
            }

            const previo = actualizadosMap.get(k) || { ...mapaExistentes.get(k) };
            const precio = this.parsearNumero(
                row["Reglas de lista de precios/Precio fijo"] ?? row["Precio fijo"], 0
            );
            const listaNorm = this.normalizarClave(listaActual);

            if (listaNorm.includes("distribuidor") || listaNorm.includes("sf")) {
                previo.sf = precio;
            } else if (listaNorm.includes("fermaca")) {
                previo.fermaca = precio;
            } else {
                previo.general = precio;
            }

            actualizadosMap.set(k, previo);
        });

        const productos = Array.from(actualizadosMap.values());
        return {
            productos,
            resumen: `Precios Odoo: ${productos.length} productos actualizados (${codigosIgnorados.size} fuera de catálogo ignorados)`
        };
    },

    descargarPlantillaEstructura(productosExistentes = []) {
        const filas = (productosExistentes.length > 0 ? productosExistentes : [{
            marca: "HOLZ",
            codigo: "EJEMPLO-01",
            imagen: "EJEMPLO-01.jpg",
            descripcion: "DESCRIPCIÓN TÉCNICA DEL HERRAJE.\nUnidad de medida: Unidad.",
            categoria: "Correderas",
            subcategoria: "Cierre Suave",
            cantidad: 1,
            nuevo: true,
            reposicion: false,
            por_llegar: false,
            ocultar_stock: false
        }]).map(p => ({
            "Marca": p.marca || "",
            "Codigo": p.codigo || "",
            "Nombre de Imagen": p.imagen || `${p.codigo}.jpg`,
            "Descripcion": p.descripcion || "",
            "Categoria": p.categoria || "",
            "Subcategoria": p.subcategoria || "",
            "Cantidad": p.cantidad || 1,
            "Nuevo": p.nuevo ? "SI" : "NO",
            "Reposicion": p.reposicion ? "SI" : "NO",
            "Por Llegar": p.por_llegar ? "SI" : "NO",
            "Ocultar": p.ocultar_stock ? "SI" : "NO"
        }));

        const ws = XLSX.utils.json_to_sheet(filas);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Estructura_Catalogo");
        XLSX.writeFile(wb, "Plantilla_Estructura_Trentuno.xlsx");
    }
};
