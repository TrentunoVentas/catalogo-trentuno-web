// Motor de filtrado, cálculo de kits y generación de PDF idéntico a plantilla original Trentuno
const PDFGenerator = {
    filtrarYAgrupar(productos, opciones) {
        const {
            listaPrecio,
            almacenes,
            omitirStock,
            marcas,
            categorias,
            subcategoria,
            soloNuevo,
            soloReposicion,
            soloPorLlegar
        } = opciones;

        const stockMap = new Map();
        const itemsConStock = productos.map(p => {
            let suma = 0;
            if (almacenes.includes("Almacen Mcbo")) suma += Number(p.almacen_mcbo || 0);
            if (almacenes.includes("Almacen Ccs")) suma += Number(p.almacen_ccs || 0);
            if (almacenes.includes("Almacen Gua")) suma += Number(p.almacen_gua || 0);
            stockMap.set(String(p.codigo).trim(), suma);
            return { ...p, inventario_sumado: suma };
        });

        itemsConStock.forEach(p => {
            if (p.es_compuesto && p.receta) {
                const partes = p.receta.split(",").map(x => x.trim()).filter(Boolean);
                const disponibles = partes.map(parte => {
                    if (parte.includes(":")) {
                        const [codHijo, cantStr] = parte.split(":");
                        const cantReq = parseFloat(cantStr) || 1;
                        const stockHijo = stockMap.get(codHijo.trim()) || 0;
                        return cantReq > 0 ? Math.floor(stockHijo / cantReq) : 0;
                    } else {
                        return stockMap.get(parte) || 0;
                    }
                });
                if (disponibles.length > 0) {
                    p.inventario_sumado = Math.min(...disponibles);
                }
            }
        });

        const filtrados = itemsConStock.filter(p => {
            if (p.ocultar_stock) return false;
            if (!omitirStock && almacenes.length > 0 && p.inventario_sumado <= 0) return false;

            if (marcas.length > 0 && !marcas.includes("Todas")) {
                const mProd = String(p.marca || "").trim().toLowerCase();
                if (!marcas.some(m => m.trim().toLowerCase() === mProd)) return false;
            }

            if (categorias.length > 0 && !categorias.includes("Todas")) {
                const cProd = String(p.categoria || "").trim().toLowerCase();
                if (!categorias.some(c => c.trim().toLowerCase() === cProd)) return false;
            }

            if (subcategoria && subcategoria !== "Todas") {
                if (String(p.subcategoria || "").trim().toLowerCase() !== subcategoria.trim().toLowerCase()) return false;
            }

            if (soloNuevo && !p.nuevo) return false;
            if (soloReposicion && !p.reposicion) return false;
            if (soloPorLlegar && !p.por_llegar) return false;

            return true;
        });

        filtrados.sort((a, b) => {
            const cA = (a.categoria || "").localeCompare(b.categoria || "");
            if (cA !== 0) return cA;
            const sA = (a.subcategoria || "").localeCompare(b.subcategoria || "");
            if (sA !== 0) return sA;
            return (a.codigo || "").localeCompare(b.codigo || "");
        });

        const agrupado = {};
        filtrados.forEach(p => {
            const cat = p.categoria || "SIN CATEGORÍA";
            if (!agrupado[cat]) agrupado[cat] = [];
            
            let precio = 0;
            if (listaPrecio === "SF") precio = Number(p.sf || 0);
            else if (listaPrecio === "Fermaca") precio = Number(p.fermaca || 0);
            else precio = Number(p.general || 0);

            agrupado[cat].push({
                ...p,
                precio_final: precio
            });
        });

        return { agrupado, total: filtrados.length };
    },

    generarNombreArchivo(opciones) {
        const hoy = new Date();
        const dd = String(hoy.getDate()).padStart(2, "0");
        const mm = String(hoy.getMonth() + 1).padStart(2, "0");
        const yy = String(hoy.getFullYear()).slice(-2);
        const fecha = `${dd}-${mm}-${yy}`;

        let prefijo = "(1) LISTA DE PRECIOS";
        if (opciones.listaPrecio === "SF") prefijo = "(2) LISTA DE PRECIOS";
        else if (opciones.listaPrecio === "Fermaca") prefijo = "(4) LISTA DE PRECIOS";

        let centro = "";
        if (opciones.soloNuevo) centro = "PRODUCTOS NUEVOS";
        else if (opciones.soloReposicion) centro = "REPOSICIÓN";
        else if (opciones.soloPorLlegar) centro = "POR LLEGAR";
        else if (opciones.marcas.length > 1 && !opciones.marcas.includes("Todas")) centro = "MULTIPLES-MARCAS";
        else if (opciones.marcas.length === 1 && opciones.marcas[0] !== "Todas") centro = opciones.marcas[0].replace(/\.[^/.]+$/, "").toUpperCase();

        return centro ? `${prefijo} ${centro} (${fecha}).pdf` : `${prefijo} (${fecha}).pdf`;
    },

    resolverUrlMarca(marca) {
        if (!marca) return "";
        const m = String(marca).trim();
        if (m.match(/\.(jpg|jpeg|png|webp)$/i)) return SupabaseService.getImageUrl(m);
        return SupabaseService.getImageUrl(`${m}.jpg`);
    },

    construirHTML(agrupado, cols) {
        const totalCols = Object.values(cols).filter(Boolean).length;

        let html = `
        <div class="pdf-container" style="width: 184mm; margin: 0 auto; box-sizing: border-box;">
            <div style="background-color: #435b34; color: white; padding: 20px 25px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; box-sizing: border-box;">
                <div style="font-size: 22px; font-weight: bold; letter-spacing: 1px;">LISTA DE PRODUCTOS</div>
                <div style="font-size: 20px; font-weight: bold; letter-spacing: 2px;">TRENTUNO</div>
            </div>
            <table class="pdf-table" style="width: 100%; table-layout: fixed; border-collapse: collapse; border: 1.5px solid #222; box-sizing: border-box;">
                <thead style="display: table-header-group;">
                    <tr>
                        ${cols.marca ? '<th style="width: 12%; background:#111; color:#fff; padding:6px; font-size:11px; border: 1px solid #222;">Marca</th>' : ''}
                        ${cols.codigo ? '<th style="width: 15%; background:#111; color:#fff; padding:6px; font-size:11px; border: 1px solid #222;">Código</th>' : ''}
                        ${cols.imagen ? '<th style="width: 24%; background:#111; color:#fff; padding:6px; font-size:11px; border: 1px solid #222;">Imagen</th>' : ''}
                        ${cols.descripcion ? '<th style="width: 31%; background:#111; color:#fff; padding:6px; font-size:11px; border: 1px solid #222;">Descripción</th>' : ''}
                        ${cols.precio ? '<th style="width: 10%; background:#111; color:#fff; padding:6px; font-size:11px; border: 1px solid #222;">Precio</th>' : ''}
                        ${cols.cantidad ? '<th style="width: 8%; background:#111; color:#fff; padding:6px; font-size:11px; border: 1px solid #222;">Cantidad</th>' : ''}
                    </tr>
                </thead>
                <tbody>`;

        Object.entries(agrupado).forEach(([categoria, productos]) => {
            html += `
                <tr class="pdf-cat-row" style="page-break-after: avoid; break-after: avoid;">
                    <td colspan="${totalCols}" style="background-color: #0b131a; color: white; font-weight: bold; padding: 6px 12px; font-size: 12px; letter-spacing: 0.5px; border: 1px solid #222;">
                        ${categoria.toUpperCase()} <span style="font-weight: normal; font-size: 10px; color: #aaa;">| HERRAJES</span>
                    </td>
                </tr>`;

            productos.forEach(p => {
                const urlMarca = this.resolverUrlMarca(p.marca);
                const nombreMarcaLimpio = String(p.marca || "").replace(/\.[^/.]+$/, "").toUpperCase();
                const imgNombre = p.imagen || `${p.codigo}.jpg`;
                const urlImg = SupabaseService.getImageUrl(imgNombre);
                const descHtml = String(p.descripcion || "").replace(/\n/g, "<br>");

                html += `<tr class="pdf-item-row" style="page-break-inside: avoid; break-inside: avoid;">`;
                
                if (cols.marca) {
                    html += `<td style="text-align: center; vertical-align: middle; padding: 6px; border: 1px solid #222;">
                        ${urlMarca ? `
                            <img src="${urlMarca}" crossorigin="anonymous" style="max-width: 72px; max-height: 45px; object-fit: contain; margin: 0 auto;" onerror="this.style.display='none'; this.nextElementSibling.style.display='block';">
                            <span style="display:none; font-weight:bold; font-size:11px; color:#222;">${nombreMarcaLimpio}</span>
                        ` : ''}
                    </td>`;
                }

                if (cols.codigo) {
                    html += `<td style="text-align: center; vertical-align: middle; font-weight: bold; font-size: 11px; word-break: break-word; padding: 6px; color: #222; border: 1px solid #222;">${p.codigo}</td>`;
                }

                if (cols.imagen) {
                    html += `<td style="vertical-align: middle; text-align: center; padding: 5px; border: 1px solid #222;">
                        <div style="width: 100%; height: 110px; position: relative; display: flex; align-items: center; justify-content: center;">
                            <div style="position: absolute; top: 2px; left: 2px; display: flex; flex-direction: column; gap: 2px; z-index: 10; text-align: left;">
                                ${p.nuevo ? '<span style="background:#5DADE2; color:#fff; padding:2px 5px; border-radius:4px; font-size:6.5px; font-weight:bold;">NUEVO</span>' : ''}
                                ${p.reposicion ? '<span style="background:#A9DFBF; color:#145A32; padding:2px 5px; border-radius:4px; font-size:6.5px; font-weight:bold;">REPOSICIÓN</span>' : ''}
                                ${p.por_llegar ? '<span style="background:#5D6D7E; color:#fff; padding:2px 5px; border-radius:4px; font-size:6.5px; font-weight:bold;">POR LLEGAR</span>' : ''}
                            </div>
                            <img src="${urlImg}" crossorigin="anonymous" style="max-width: 110px; max-height: 104px; object-fit: contain; display: block;" onerror="this.style.display='none'">
                        </div>
                    </td>`;
                }

                if (cols.descripcion) {
                    html += `<td style="vertical-align: middle; padding: 6px 8px; font-size: 10.5px; line-height: 1.28; color: #333; border: 1px solid #222; word-wrap: break-word;">${descHtml}</td>`;
                }

                if (cols.precio) {
                    html += `<td style="text-align: center; vertical-align: middle; font-weight: bold; font-size: 11px; white-space: nowrap; padding: 6px; color: #222; border: 1px solid #222;">$ ${p.precio_final.toFixed(2)}</td>`;
                }

                if (cols.cantidad) {
                    html += `<td style="text-align: center; vertical-align: middle; font-weight: bold; font-size: 11px; padding: 6px; color: #222; border: 1px solid #222;">${p.cantidad || 1}</td>`;
                }

                html += `</tr>`;
            });
        });

        html += `</tbody></table></div>`;
        return html;
    },

    async exportarPDF(agrupado, opciones, cols) {
        const nombreArchivo = this.generarNombreArchivo(opciones);
        const fechaHoy = new Date().toLocaleDateString("es-VE");
        const contenedor = document.getElementById("pdf-render-area");
        contenedor.innerHTML = this.construirHTML(agrupado, cols);
        contenedor.classList.remove("hidden");

        const opt = {
            margin: [10, 12, 14, 12],
            filename: nombreArchivo,
            image: { type: "jpeg", quality: 1.0 },
            html2canvas: { scale: 3, useCORS: true, logging: false, imageTimeout: 15000 },
            jsPDF: { unit: "mm", format: "a4", orientation: "portrait", compress: false },
            pagebreak: { mode: ["css", "legacy"], avoid: [".pdf-item-row", ".pdf-cat-row"] }
        };

        const worker = html2pdf().set(opt).from(contenedor).toPdf();
        await worker.get("pdf").then((pdf) => {
            const totalPages = pdf.internal.getNumberOfPages();
            for (let i = 1; i <= totalPages; i++) {
                pdf.setPage(i);
                pdf.setFont("helvetica", "normal");
                pdf.setFontSize(8);
                pdf.setTextColor(85, 85, 85);
                pdf.text(`Trentuno Herrajes - Fecha: ${fechaHoy}`, 12, 290);
                pdf.text(`Pág. ${i} / ${totalPages}`, 198, 290, { align: "right" });
            }
        }).save();

        contenedor.classList.add("hidden");
        contenedor.innerHTML = "";
        return nombreArchivo;
    }
};
