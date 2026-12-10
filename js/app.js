// Controlador principal de la aplicación web Trentuno
const App = {
    productos: [],
    config: { marcas: [], categorias: {} },
    modoEdicion: false,

    async init() {
        if (window.lucide) lucide.createIcons();
        this.bindEvents();
        await this.cargarDatosNube();
    },

    setEstado(texto, colorClass = "text-[#B3D2B5]") {
        const el = document.getElementById("lbl-estado");
        el.textContent = texto;
        el.className = `text-xs font-semibold ${colorClass}`;
    },

    async cargarDatosNube() {
        try {
            this.setEstado("Conectando con base de datos en la nube...", "text-stone-200");
            const [prods, cfg] = await Promise.all([
                SupabaseService.obtenerProductos(),
                SupabaseService.obtenerConfiguracion()
            ]);
            this.productos = prods;
            this.config = cfg;
            this.poblarSelectores();
            this.actualizarKPIs();
            this.setEstado(`Sincronizado (${this.productos.length} productos activos)`, "text-[#B3D2B5]");
        } catch (err) {
            console.error(err);
            this.setEstado("Pendiente: Configura tus credenciales de Supabase en js/config.js", "text-[#F1C1AA]");
        }
    },

    actualizarKPIs() {
        document.getElementById("kpi-total").textContent = this.productos.length;
        document.getElementById("kpi-nuevos").textContent = this.productos.filter(p => p.nuevo).length;
        document.getElementById("kpi-reposicion").textContent = this.productos.filter(p => p.reposicion).length;
        document.getElementById("kpi-llegar").textContent = this.productos.filter(p => p.por_llegar).length;
    },

    poblarSelectores() {
        const selMarca = document.getElementById("filtro-marca");
        selMarca.innerHTML = `<option value="Todas" selected>Todas las marcas</option>` +
            (this.config.marcas || []).map(m => `<option value="${m}">${m.replace(/\.[^/.]+$/, "")}</option>`).join("");

        const selCat = document.getElementById("filtro-categoria");
        const cats = Object.keys(this.config.categorias || {});
        selCat.innerHTML = `<option value="Todas" selected>Todas las categorías</option>` +
            cats.map(c => `<option value="${c}">${c}</option>`).join("");

        const modalCat = document.getElementById("prod-categoria");
        modalCat.innerHTML = `<option value="">-- Seleccionar --</option>` +
            cats.map(c => `<option value="${c}">${c}</option>`).join("");

        const modalMarca = document.getElementById("prod-marca");
        modalMarca.innerHTML = `<option value="">-- Sin Marca --</option>` +
            (this.config.marcas || []).map(m => `<option value="${m}">${m.replace(/\.[^/.]+$/, "")}</option>`).join("");

        const comboPadre = document.getElementById("cat-padre-select");
        comboPadre.innerHTML = cats.map(c => `<option value="${c}">${c}</option>`).join("");

        const comboComp = document.getElementById("receta-prod-select");
        comboComp.innerHTML = this.productos.map(p => `<option value="${p.codigo}">${p.codigo} - ${(p.descripcion || "").slice(0, 35)}</option>`).join("");
    },

    bindEvents() {
        const btnPlantilla = document.getElementById("btn-descargar-plantilla");
        if (btnPlantilla) {
            btnPlantilla.addEventListener("click", () => {
                ExcelSync.descargarPlantillaEstructura(this.productos || []);
            });
        }

        const vincularBotonExcel = (btnId, inputId, metodoSync) => {
            const btn = document.getElementById(btnId);
            const inp = document.getElementById(inputId);
            if (!btn || !inp) return;

            btn.addEventListener("click", () => inp.click());
            inp.addEventListener("change", async (e) => {
                const file = e.target.files[0];
                if (!file) return;
                try {
                    this.setEstado(`Procesando ${file.name}...`, "text-[#F1C1AA]");
                    const { productos, resumen } = await ExcelSync[metodoSync](file, this.productos || []);
                    if (productos.length === 0) {
                        alert("No se encontraron códigos coincidentes con tu catálogo actual para actualizar.");
                        this.setEstado("Sin cambios aplicados", "text-stone-300");
                        inp.value = "";
                        return;
                    }
                    await SupabaseService.guardarProductosMasivo(productos);
                    await this.cargarDatos();
                    this.setEstado(`✅ ${resumen}`, "text-[#B3D2B5]");
                    alert(`Importación completada con éxito:\n${resumen}`);
                } catch (err) {
                    console.error(err);
                    alert("Error: " + err.message);
                    this.setEstado("Error en importación", "text-[#F1C1AA]");
                } finally {
                    inp.value = "";
                }
            });
        };

        vincularBotonExcel("btn-importar-estructura", "input-excel-estructura", "procesarEstructura");
        vincularBotonExcel("btn-importar-stock", "input-excel-stock", "procesarStockOdoo");
        vincularBotonExcel("btn-importar-precios", "input-excel-precios", "procesarPreciosOdoo");
        document.getElementById("filtro-categoria")?.addEventListener("change", (e) => {
            const seleccionados = Array.from(e.target.selectedOptions).map(o => o.value);
            const selSub = document.getElementById("filtro-subcategoria");
            if (seleccionados.length === 1 && seleccionados[0] !== "Todas") {
                const subs = this.config.categorias[seleccionados[0]] || [];
                selSub.innerHTML = `<option value="Todas">Todas</option>` + subs.map(s => `<option value="${s}">${s}</option>`).join("");
            } else {
                selSub.innerHTML = `<option value="Todas">Todas</option>`;
            }
        });

        

        document.getElementById("btn-generar-pdf")?.addEventListener("click", async () => {
            const almacenes = [];
            if (document.getElementById("alm-mcbo").checked) almacenes.push("Almacen Mcbo");
            if (document.getElementById("alm-ccs").checked) almacenes.push("Almacen Ccs");
            if (document.getElementById("alm-gua").checked) almacenes.push("Almacen Gua");

            const omitirStock = document.getElementById("chk-sin-stock").checked;
            if (!almacenes.length && !omitirStock) {
                return alert("Selecciona al menos un almacén o marca 'Bajar sin importar stock'.");
            }

            const opciones = {
                listaPrecio: document.getElementById("select-precio").value,
                almacenes,
                omitirStock,
                marcas: Array.from(document.getElementById("filtro-marca").selectedOptions).map(o => o.value),
                categorias: Array.from(document.getElementById("filtro-categoria").selectedOptions).map(o => o.value),
                subcategoria: document.getElementById("filtro-subcategoria").value,
                soloNuevo: document.getElementById("flt-nuevo").checked,
                soloReposicion: document.getElementById("flt-reposicion").checked,
                soloPorLlegar: document.getElementById("flt-llegar").checked
            };

            const cols = {
                marca: document.getElementById("col-marca").checked,
                codigo: document.getElementById("col-codigo").checked,
                imagen: document.getElementById("col-imagen").checked,
                descripcion: document.getElementById("col-desc").checked,
                precio: document.getElementById("col-precio").checked,
                cantidad: document.getElementById("col-cant").checked
            };

            try {
                this.setEstado("Filtrando productos y calculando kits...", "text-stone-200");
                const { agrupado, total } = PDFGenerator.filtrarYAgrupar(this.productos, opciones);
                if (total === 0) {
                    this.setEstado("Sin resultados para los filtros seleccionados", "text-[#F1C1AA]");
                    return alert("No hay productos que cumplan con los filtros seleccionados.");
                }

                this.setEstado(`Renderizando catálogo PDF (${total} productos)...`, "text-[#B3D2B5]");
                const nombrePdf = await PDFGenerator.exportarPDF(agrupado, opciones, cols);
                this.setEstado(`Catálogo generado: ${nombrePdf}`, "text-[#B3D2B5]");
            } catch (err) {
                console.error(err);
                this.setEstado("Error generando el archivo PDF", "text-[#F1C1AA]");
                alert("Error generando PDF: " + err.message);
            }
        });

        document.getElementById("btn-abrir-inventario")?.addEventListener("click", () => {
            document.getElementById("modal-inventario").classList.remove("hidden");
            InventarioUI.renderizarTabla(this.productos);
        });

        document.getElementById("inv-buscar")?.addEventListener("input", () => {
            InventarioUI.paginaActual = 1;
            InventarioUI.renderizarTabla(this.productos);
        });

        window.addEventListener("paste", (e) => {
            const modalProd = document.getElementById("modal-producto");
            if (modalProd.classList.contains("hidden")) return;
            const items = e.clipboardData?.items || [];
            for (const item of items) {
                if (item.type.startsWith("image/")) {
                    const blob = item.getAsFile();
                    InventarioUI.imagenBlobPendiente = blob;
                    document.getElementById("prod-img-preview").src = URL.createObjectURL(blob);
                }
            }
        });

        document.getElementById("prod-img-file")?.addEventListener("change", (e) => {
            const file = e.target.files[0];
            if (file) {
                InventarioUI.imagenBlobPendiente = file;
                document.getElementById("prod-img-preview").src = URL.createObjectURL(file);
            }
        });

        document.getElementById("prod-categoria")?.addEventListener("change", (e) => {
            const subs = this.config.categorias[e.target.value] || [];
            document.getElementById("prod-subcategoria").innerHTML = `<option value="">-- Ninguna --</option>` +
                subs.map(s => `<option value="${s}">${s}</option>`).join("");
        });
    },

    filtrarChip(tipo) {
        InventarioUI.filtroChip = tipo;
        InventarioUI.paginaActual = 1;
        InventarioUI.renderizarTabla(this.productos);
    },

    cambiarPagina(delta) {
        InventarioUI.paginaActual += delta;
        if (InventarioUI.paginaActual < 1) InventarioUI.paginaActual = 1;
        InventarioUI.renderizarTabla(this.productos);
    },

    abrirModalProducto(codigo = null, duplicar = false) {
        const modal = document.getElementById("modal-producto");
        InventarioUI.imagenBlobPendiente = null;
        InventarioUI.recetaActual = [];
        document.getElementById("form-producto").reset();

        const p = codigo ? this.productos.find(x => x.codigo === codigo) : null;
        this.modoEdicion = Boolean(p && !duplicar);

        document.getElementById("modal-prod-titulo").textContent = duplicar
            ? "Duplicar Producto"
            : (this.modoEdicion ? "Editar Producto" : "Nuevo Producto");

        const inputCod = document.getElementById("prod-codigo");
        if (p) {
            inputCod.value = duplicar ? `${p.codigo}-COPIA` : p.codigo;
            inputCod.disabled = this.modoEdicion;
            document.getElementById("prod-descripcion").value = p.descripcion || "";
            document.getElementById("prod-categoria").value = p.categoria || "";
            document.getElementById("prod-categoria").dispatchEvent(new Event("change"));
            document.getElementById("prod-subcategoria").value = p.subcategoria || "";
            document.getElementById("prod-marca").value = p.marca || "";
            document.getElementById("prod-general").value = p.general || 0;
            document.getElementById("prod-sf").value = p.sf || 0;
            document.getElementById("prod-fermaca").value = p.fermaca || 0;
            document.getElementById("prod-mcbo").value = p.almacen_mcbo || 0;
            document.getElementById("prod-ccs").value = p.almacen_ccs || 0;
            document.getElementById("prod-gua").value = p.almacen_gua || 0;
            document.getElementById("prod-cantidad").value = p.cantidad || 1;
            document.getElementById("prod-nuevo").checked = Boolean(p.nuevo);
            document.getElementById("prod-reposicion").checked = Boolean(p.reposicion);
            document.getElementById("prod-llegar").checked = Boolean(p.por_llegar);
            document.getElementById("prod-ocultar").checked = Boolean(p.ocultar_stock);
            document.getElementById("prod-compuesto").checked = Boolean(p.es_compuesto);

            if (p.receta) {
                p.receta.split(",").forEach(par => {
                    if (par.includes(":")) {
                        const [c, q] = par.split(":");
                        InventarioUI.recetaActual.push({ codigo: c.trim(), cantidad: parseFloat(q) || 1 });
                    }
                });
            }

            const imgName = p.imagen || `${p.codigo}.jpg`;
            InventarioUI.imagenNombrePendiente = imgName;
            document.getElementById("prod-img-preview").src = SupabaseService.getImageUrl(imgName);
        } else {
            inputCod.disabled = false;
            document.getElementById("prod-img-preview").src = "https://placehold.co/200x200/f6f6f4/3D3935?text=Sin+Imagen";
        }

        InventarioUI.renderizarTablaReceta();
        modal.classList.remove("hidden");
        if (window.lucide) lucide.createIcons();
    },

    agregarComponente() {
        const cod = document.getElementById("receta-prod-select").value;
        const cant = parseFloat(document.getElementById("receta-cant-input").value) || 1;
        if (!cod) return;
        InventarioUI.recetaActual.push({ codigo: cod, cantidad: cant });
        InventarioUI.renderizarTablaReceta();
    },

    async guardarProductoForm(e) {
        e.preventDefault();
        const codigo = document.getElementById("prod-codigo").value.trim();
        const categoria = document.getElementById("prod-categoria").value.trim();
        if (!codigo || !categoria) return alert("Código y Categoría son obligatorios.");

        try {
            this.setEstado("Guardando cambios en la nube...", "text-stone-200");
            let nombreImagen = `${codigo}.jpg`;
            if (InventarioUI.imagenBlobPendiente) {
                await SupabaseService.subirImagen(InventarioUI.imagenBlobPendiente, nombreImagen);
            } else if (InventarioUI.imagenNombrePendiente) {
                nombreImagen = InventarioUI.imagenNombrePendiente;
            }

            const recetaStr = InventarioUI.recetaActual.map(r => `${r.codigo}:${r.cantidad}`).join(", ");

            const payload = {
                codigo,
                descripcion: document.getElementById("prod-descripcion").value.trim(),
                categoria,
                subcategoria: document.getElementById("prod-subcategoria").value.trim(),
                marca: document.getElementById("prod-marca").value.trim(),
                general: parseFloat(document.getElementById("prod-general").value) || 0,
                sf: parseFloat(document.getElementById("prod-sf").value) || 0,
                fermaca: parseFloat(document.getElementById("prod-fermaca").value) || 0,
                almacen_mcbo: parseFloat(document.getElementById("prod-mcbo").value) || 0,
                almacen_ccs: parseFloat(document.getElementById("prod-ccs").value) || 0,
                almacen_gua: parseFloat(document.getElementById("prod-gua").value) || 0,
                cantidad: parseInt(document.getElementById("prod-cantidad").value) || 1,
                nuevo: document.getElementById("prod-nuevo").checked,
                reposicion: document.getElementById("prod-reposicion").checked,
                por_llegar: document.getElementById("prod-llegar").checked,
                ocultar_stock: document.getElementById("prod-ocultar").checked,
                es_compuesto: document.getElementById("prod-compuesto").checked,
                receta: recetaStr,
                imagen: nombreImagen
            };

            await SupabaseService.guardarProducto(payload);
            document.getElementById("modal-producto").classList.add("hidden");
            await this.cargarDatosNube();
            if (!document.getElementById("modal-inventario").classList.contains("hidden")) {
                InventarioUI.renderizarTabla(this.productos);
            }
            alert(`Producto ${codigo} guardado correctamente.`);
        } catch (err) {
            alert("Error guardando: " + err.message);
        }
    },

    async guardarMarca() {
        const nombre = document.getElementById("marca-nombre").value.trim();
        const file = document.getElementById("marca-logo").files[0];
        if (!nombre) return alert("Ingresa el nombre de la marca.");

        const archivoNombre = `${nombre}.jpg`;
        try {
            if (file) await SupabaseService.subirImagen(file, archivoNombre);
            if (!this.config.marcas.includes(archivoNombre)) {
                this.config.marcas.push(archivoNombre);
                await SupabaseService.guardarConfiguracion("marcas", this.config.marcas);
            }
            document.getElementById("marca-nombre").value = "";
            document.getElementById("modal-marca").classList.add("hidden");
            this.poblarSelectores();
            alert(`Marca '${nombre}' guardada.`);
        } catch (err) {
            alert("Error: " + err.message);
        }
    },

    async guardarCategoria() {
        const nuevaCat = document.getElementById("cat-nueva").value.trim();
        if (!nuevaCat) return;
        if (!this.config.categorias[nuevaCat]) {
            this.config.categorias[nuevaCat] = [];
            await SupabaseService.guardarConfiguracion("categorias", this.config.categorias);
            document.getElementById("cat-nueva").value = "";
            this.poblarSelectores();
            alert("Categoría creada.");
        }
    },

    async guardarSubcategoria() {
        const padre = document.getElementById("cat-padre-select").value;
        const nuevaSub = document.getElementById("subcat-nueva").value.trim();
        if (!padre || !nuevaSub) return;
        if (!this.config.categorias[padre].includes(nuevaSub)) {
            this.config.categorias[padre].push(nuevaSub);
            await SupabaseService.guardarConfiguracion("categorias", this.config.categorias);
            document.getElementById("subcat-nueva").value = "";
            this.poblarSelectores();
            alert("Subcategoría creada.");
        }
    }
};

document.addEventListener("DOMContentLoaded", () => App.init());










// === INICIO BOTONES ESPECIALIZADOS ===
document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
        const btnPlantilla = document.getElementById("btn-descargar-plantilla");
        if (btnPlantilla) {
            btnPlantilla.onclick = () => {
                const lista = (typeof App !== "undefined" && Array.isArray(App.productos)) ? App.productos : [];
                ExcelSync.descargarPlantillaEstructura(lista);
            };
        }

        const configurarBoton = (btnId, inputId, metodo) => {
            const btn = document.getElementById(btnId);
            const inp = document.getElementById(inputId);
            if (!btn || !inp) return;

            btn.onclick = () => {
                inp.value = "";
                inp.click();
            };

            inp.onchange = async (e) => {
                const file = e.target.files[0];
                if (!file) return;
                try {
                    if (typeof App !== "undefined" && App.setEstado) {
                        App.setEstado(`Procesando ${file.name}...`, "text-[#F1C1AA]");
                    }
                    const listaActual = (typeof App !== "undefined" && Array.isArray(App.productos)) ? App.productos : [];
                    const { productos, resumen } = await ExcelSync[metodo](file, listaActual);

                    if (!productos || productos.length === 0) {
                        alert("No se encontraron códigos coincidentes con tu catálogo actual.");
                        if (typeof App !== "undefined" && App.setEstado) {
                            App.setEstado("Sin cambios aplicados", "text-stone-300");
                        }
                        return;
                    }

                    await SupabaseService.guardarProductosMasivo(productos);
                    if (typeof App !== "undefined" && App.cargarDatos) {
                        await App.cargarDatos();
                    }
                    if (typeof App !== "undefined" && App.setEstado) {
                        App.setEstado(`✅ ${resumen}`, "text-[#B3D2B5]");
                    }
                    alert(`Importación completada:\n${resumen}`);
                } catch (err) {
                    console.error("Error importando Excel:", err);
                    alert("Error al importar Excel: " + err.message);
                    if (typeof App !== "undefined" && App.setEstado) {
                        App.setEstado("Error en importación", "text-[#F1C1AA]");
                    }
                } finally {
                    inp.value = "";
                }
            };
        };

        configurarBoton("btn-importar-estructura", "input-excel-estructura", "procesarEstructura");
        configurarBoton("btn-importar-stock", "input-excel-stock", "procesarStockOdoo");
        configurarBoton("btn-importar-precios", "input-excel-precios", "procesarPreciosOdoo");
    }, 300);
});
// === FIN BOTONES ESPECIALIZADOS ===
