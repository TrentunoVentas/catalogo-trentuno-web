// Importador y sincronizador desde Excel (inventario_herrajes.xlsx)
const ExcelSync = {
    normalizarTexto(str) {
        return String(str || "")
            .trim()
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");
    },

    esVerdadero(val) {
        const s = this.normalizarTexto(val);
        return ["si", "true", "1", "x"].includes(s);
    },

    async procesarArchivoExcel(file, onProgress) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = async (e) => {
                try {
                    if (onProgress) onProgress("Leyendo archivo Excel...");
                    const data = new Uint8Array(e.target.result);
                    const workbook = XLSX.read(data, { type: "array" });
                    const sheetName = workbook.SheetNames.includes("Sheet1") ? "Sheet1" : workbook.SheetNames[0];
                    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: "" });

                    if (!rows.length) throw new Error("El archivo Excel está vacío.");

                    const productosMap = new Map();
                    const marcasSet = new Set();
                    const categoriasObj = {};

                    rows.forEach(row => {
                        const obj = {};
                        Object.keys(row).forEach(col => {
                            const c = this.normalizarTexto(col);
                            const val = row[col];

                            if (c.includes("codigo")) obj.codigo = String(val).trim();
                            else if (c.includes("descripcion")) obj.descripcion = String(val).trim();
                            else if (c.includes("marca")) obj.marca = String(val).trim();
                            else if (c.includes("categoria") && !c.includes("sub")) obj.categoria = String(val).trim();
                            else if (c.includes("subcategoria")) obj.subcategoria = String(val).trim();
                            else if (c.includes("general")) obj.general = parseFloat(val) || 0;
                            else if (c === "sf") obj.sf = parseFloat(val) || 0;
                            else if (c.includes("fermaca")) obj.fermaca = parseFloat(val) || 0;
                            else if (c.includes("cantidad")) obj.cantidad = parseInt(val) || 1;
                            else if (c.includes("imagen")) obj.imagen = String(val).trim();
                            else if (c.includes("nuevo")) obj.nuevo = this.esVerdadero(val);
                            else if (c.includes("reposicion")) obj.reposicion = this.esVerdadero(val);
                            else if (c.includes("llegar")) obj.por_llegar = this.esVerdadero(val);
                            else if (c.includes("ocultar")) obj.ocultar_stock = this.esVerdadero(val);
                            else if (c.includes("compuesto")) obj.es_compuesto = this.esVerdadero(val);
                            else if (c.includes("receta")) obj.receta = String(val).trim();
                            else if (c.includes("mcbo") || c.includes("maracaibo")) obj.almacen_mcbo = parseFloat(val) || 0;
                            else if (c.includes("ccs") || c.includes("caracas")) obj.almacen_ccs = parseFloat(val) || 0;
                            else if (c.includes("gua") || c.includes("guatire") || c.includes("guaira")) obj.almacen_gua = parseFloat(val) || 0;
                        });

                        if (obj.codigo) {
                            if (!obj.imagen) obj.imagen = `${obj.codigo}.jpg`;
                            productosMap.set(obj.codigo, obj);

                            if (obj.marca) marcasSet.add(obj.marca);
                            if (obj.categoria) {
                                if (!categoriasObj[obj.categoria]) categoriasObj[obj.categoria] = [];
                                if (obj.subcategoria && !categoriasObj[obj.categoria].includes(obj.subcategoria)) {
                                    categoriasObj[obj.categoria].push(obj.subcategoria);
                                }
                            }
                        }
                    });

                    const listaFinal = Array.from(productosMap.values());
                    if (onProgress) onProgress(`Subiendo ${listaFinal.length} productos a la nube...`);
                    await SupabaseService.importarLoteProductos(listaFinal);

                    if (onProgress) onProgress("Sincronizando marcas y categorías...");
                    const configActual = await SupabaseService.obtenerConfiguracion();
                    
                    const marcasUnidas = Array.from(new Set([...(configActual.marcas || []), ...marcasSet]));
                    const catsUnidas = { ...(configActual.categorias || {}) };
                    Object.keys(categoriasObj).forEach(cat => {
                        if (!catsUnidas[cat]) catsUnidas[cat] = [];
                        categoriasObj[cat].forEach(sub => {
                            if (!catsUnidas[cat].includes(sub)) catsUnidas[cat].push(sub);
                        });
                    });

                    await SupabaseService.guardarConfiguracion("marcas", marcasUnidas);
                    await SupabaseService.guardarConfiguracion("categorias", catsUnidas);

                    resolve({ total: listaFinal.length });
                } catch (err) {
                    reject(err);
                }
            };
            reader.onerror = () => reject(new Error("Error leyendo el archivo."));
            reader.readAsArrayBuffer(file);
        });
    }
};
