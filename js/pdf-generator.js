// Motor PDF 100% Vectorial (jsPDF + AutoTable) - Réplica exacta de plantilla.html sin pixelado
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
                const mProd = String(p.marca || "").replace(/\.[^/.]+$/, "").trim().toLowerCase();
                if (!marcas.some(m => m.replace(/\.[^/.]+$/, "").trim().toLowerCase() === mProd)) return false;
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

    // Cargar imagen en base64 conservando relación de aspecto real y alta calidad
    cargarImagenBase64(url) {
        return new Promise((resolve) => {
            if (!url) return resolve(null);
            const img = new Image();
            img.crossOrigin = "anonymous";
            const timer = setTimeout(() => resolve(null), 4000);
            img.onload = () => {
                clearTimeout(timer);
                try {
                    const canvas = document.createElement("canvas");
                    canvas.width = img.naturalWidth || img.width;
                    canvas.height = img.naturalHeight || img.height;
                    const ctx = canvas.getContext("2d");
                    ctx.fillStyle = "#FFFFFF";
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(img, 0, 0);
                    resolve({
                        dataUrl: canvas.toDataURL("image/jpeg", 0.92),
                        w: canvas.width,
                        h: canvas.height
                    });
                } catch (e) {
                    resolve(null);
                }
            };
            img.onerror = () => {
                clearTimeout(timer);
                resolve(null);
            };
            img.src = url;
        });
    },

    limpiarDescripcion(texto) {
        return String(texto || "")
            .replace(/\r\n/g, "\n")
            .split("\n")
            .map(linea => linea.trim())
            .filter(Boolean)
            .join("\n");
    },

    async exportarPDF(agrupado, opciones, cols) {
        const nombreArchivo = this.generarNombreArchivo(opciones);
        const fechaHoy = new Date().toLocaleDateString("es-VE");

        let overlay = document.getElementById("pdf-progress-overlay");
        if (!overlay) {
            overlay = document.createElement("div");
            overlay.id = "pdf-progress-overlay";
            overlay.style.cssText = "position:fixed; inset:0; background:rgba(25,23,21,0.88); z-index:9999; display:flex; flex-direction:column; align-items:center; justify-content:center; color:white; font-family:sans-serif;";
            document.body.appendChild(overlay);
        }
        overlay.style.display = "flex";
        overlay.innerHTML = `<div style="font-size:16px; font-weight:bold; margin-bottom:8px; color:#B3D2B5;">Generando Catálogo Vectorial...</div><div id="pdf-step-txt" style="font-size:13px; color:#ddd;">Precargando imágenes y logos...</div>`;

        try {
                        // 1. Precargar imágenes únicas con respaldo inteligente (Imagen del Excel -> Código.jpg -> Código.png)
            const urlsUnicas = new Set();
            const candidatosPorProducto = new Map();

            Object.values(agrupado).forEach(lista => {
                lista.forEach(p => {
                    if (cols.marca && p.marca) {
                        const uMarca = this.resolverUrlMarca(p.marca);
                        if (uMarca) urlsUnicas.add(uMarca);
                    }
                    if (cols.imagen) {
                        const cod = String(p.codigo || "").trim();
                        const imgExcel = String(p.imagen || "").trim();
                        const listaCandidatos = [];

                        if (imgExcel) listaCandidatos.push(SupabaseService.getImageUrl(imgExcel));
                        if (cod) {
                            [`${cod}.jpg`, `${cod}.png`, `${cod}.jpeg`, `${cod}.webp`].forEach(nombreAlt => {
                                const uAlt = SupabaseService.getImageUrl(nombreAlt);
                                if (!listaCandidatos.includes(uAlt)) listaCandidatos.push(uAlt);
                            });
                        }

                        candidatosPorProducto.set(cod, listaCandidatos);
                        listaCandidatos.forEach(u => urlsUnicas.add(u));
                    }
                });
            });

            const cacheImagenes = new Map();
            const urlsArr = Array.from(urlsUnicas);
            const LOTE_IMG = 20;
            for (let i = 0; i < urlsArr.length; i += LOTE_IMG) {
                const lote = urlsArr.slice(i, i + LOTE_IMG);
                const stepEl = document.getElementById("pdf-step-txt");
                if (stepEl) stepEl.textContent = `Verificando imágenes (${Math.min(i + LOTE_IMG, urlsArr.length)} de ${urlsArr.length})...`;
                const resultados = await Promise.all(lote.map(u => this.cargarImagenBase64(u)));
                lote.forEach((u, idx) => {
                    if (resultados[idx]) cacheImagenes.set(u, resultados[idx]);
                });
            }

            // Resolver la primera imagen válida encontrada para cada producto
            const imagenResueltaPorCodigo = new Map();
            candidatosPorProducto.forEach((listaUrls, cod) => {
                const valida = listaUrls.map(u => cacheImagenes.get(u)).find(Boolean);
                if (valida) imagenResueltaPorCodigo.set(cod, valida);
            });

                const stepEl = document.getElementById("pdf-step-txt");
                if (stepEl) stepEl.textContent = `Procesando imágenes (${Math.min(i + LOTE_IMG, urlsArr.length)} de ${urlsArr.length})...`;
                const resultados = await Promise.all(lote.map(u => this.cargarImagenBase64(u)));
                lote.forEach((u, idx) => cacheImagenes.set(u, resultados[idx]));
            }

            const stepEl = document.getElementById("pdf-step-txt");
            if (stepEl) stepEl.textContent = "Construyendo páginas vectoriales...";

            const JsPDFClass = (window.jspdf && window.jspdf.jsPDF) ? window.jspdf.jsPDF : window.jsPDF;
            // A4: 210mm x 297mm, márgenes de 10mm (igual que @page { margin: 1cm; })
            const doc = new JsPDFClass({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
            const pageWidth = 210;
            const pageHeight = 297;
            const margin = 10;
            const usableWidth = pageWidth - margin * 2; // 190mm

            // 2. Banner verde superior solo en Página 1 (exacto a .header-banner de plantilla.html)
            doc.setFillColor(67, 91, 52); // #435b34
            doc.rect(margin, margin, usableWidth, 18, "F");
            doc.setTextColor(255, 255, 255);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(17);
            doc.text("LISTA DE PRODUCTOS", margin + 7, margin + 11.5);
            doc.setFontSize(15);
            doc.text("TRENTUNO", pageWidth - margin - 7, margin + 11.5, { align: "right" });

            // 3. Configurar columnas proporcionales a plantilla.html (12%, 15%, 25%, 38%, 10%, 10%)
            const defCols = [];
            if (cols.marca) defCols.push({ key: "marca", header: "Marca", weight: 12 });
            if (cols.codigo) defCols.push({ key: "codigo", header: "Código", weight: 15 });
            if (cols.imagen) defCols.push({ key: "imagen", header: "Imagen", weight: 25 });
            if (cols.descripcion) defCols.push({ key: "descripcion", header: "Descripción", weight: 38 });
            if (cols.precio) defCols.push({ key: "precio", header: "Precio", weight: 10 });
            if (cols.cantidad) defCols.push({ key: "cantidad", header: "Cantidad", weight: 10 });

            const totalWeight = defCols.reduce((acc, c) => acc + c.weight, 0);
            const columnStyles = {};
            defCols.forEach((c, idx) => {
                columnStyles[idx] = {
                    cellWidth: (c.weight / totalWeight) * usableWidth,
                    halign: c.key === "descripcion" ? "left" : "center",
                    valign: "middle"
                };
            });

            // 4. Construir filas de categorías y productos con altura mínima uniforme (33mm ≈ 125px)
            const bodyRows = [];
            Object.entries(agrupado).forEach(([categoria, items]) => {
                bodyRows.push([
                    {
                        content: `${categoria.toUpperCase()}   | HERRAJES`,
                        colSpan: defCols.length,
                        styles: {
                            fillColor: [11, 19, 26], // #0b131a
                            textColor: [255, 255, 255],
                            fontStyle: "bold",
                            fontSize: 9.5,
                            halign: "left",
                            valign: "middle",
                            cellPadding: { top: 2.2, bottom: 2.2, left: 4, right: 4 },
                            minCellHeight: 7
                        }
                    }
                ]);

                items.forEach(p => {
                    const row = defCols.map(c => {
                        if (c.key === "marca") {
                            return { content: "", rawProd: p, colKey: "marca" };
                        }
                        if (c.key === "codigo") {
                            return { content: String(p.codigo || ""), styles: { fontStyle: "bold", fontSize: 8.5, textColor: [20, 20, 20] } };
                        }
                        if (c.key === "imagen") {
                            return { content: "", rawProd: p, colKey: "imagen" };
                        }
                        if (c.key === "descripcion") {
                            return {
                                content: this.limpiarDescripcion(p.descripcion),
                                styles: {
                                    fontSize: 7.8,
                                    textColor: [40, 40, 40],
                                    cellPadding: { top: 2.5, bottom: 2.5, left: 2.8, right: 2.8 }
                                }
                            };
                        }
                        if (c.key === "precio") {
                            return { content: `$ ${p.precio_final.toFixed(2)}`, styles: { fontStyle: "bold", fontSize: 8.5, textColor: [20, 20, 20] } };
                        }
                        if (c.key === "cantidad") {
                            return { content: String(p.cantidad || 1), styles: { fontStyle: "bold", fontSize: 8.5, textColor: [20, 20, 20] } };
                        }
                        return "";
                    });
                    bodyRows.push(row);
                });
            });

            // 5. Renderizar tabla vectorial con AutoTable (encabezado negro repetido en cada hoja y bordes cerrados)
            doc.autoTable({
                startY: margin + 22,
                margin: { top: margin, left: margin, right: margin, bottom: 14 },
                head: [defCols.map(c => c.header)],
                body: bodyRows,
                theme: "grid",
                rowPageBreak: "avoid",
                showHead: "everyPage",
                headStyles: {
                    fillColor: [17, 17, 17], // #111
                    textColor: [255, 255, 255],
                    fontStyle: "bold",
                    fontSize: 8.5,
                    halign: "center",
                    valign: "middle",
                    lineColor: [34, 34, 34],
                    lineWidth: 0.25,
                    cellPadding: 2.2
                },
                bodyStyles: {
                    lineColor: [34, 34, 34], // #222
                    lineWidth: 0.25,
                    minCellHeight: cols.imagen ? 33 : 12, // Altura uniforme exacta (~125px) cuando hay imagen
                    valign: "middle",
                    cellPadding: 2
                },
                columnStyles,
                didDrawCell: (data) => {
                    if (data.section !== "body" || !data.cell.raw || !data.cell.raw.rawProd) return;
                    const p = data.cell.raw.rawProd;
                    const colKey = data.cell.raw.colKey;
                    const cell = data.cell;

                    if (colKey === "marca") {
                        const urlM = this.resolverUrlMarca(p.marca);
                        const imgObj = cacheImagenes.get(urlM);
                        if (imgObj && imgObj.dataUrl) {
                            const maxW = Math.min(20, cell.width - 4);
                            const maxH = Math.min(12, cell.height - 4);
                            const ratio = Math.min(maxW / imgObj.w, maxH / imgObj.h);
                            const drawW = imgObj.w * ratio;
                            const drawH = imgObj.h * ratio;
                            const x = cell.x + (cell.width - drawW) / 2;
                            const y = cell.y + (cell.height - drawH) / 2;
                            doc.addImage(imgObj.dataUrl, "JPEG", x, y, drawW, drawH);
                        } else {
                            const marcaTxt = String(p.marca || "").replace(/\.[^/.]+$/, "").toUpperCase();
                            if (marcaTxt) {
                                doc.setFont("helvetica", "bold");
                                doc.setFontSize(8.5);
                                doc.setTextColor(30, 30, 30);
                                doc.text(marcaTxt, cell.x + cell.width / 2, cell.y + cell.height / 2 + 1, { align: "center" });
                            }
                        }
                    }

                    if (colKey === "imagen") {
                        const imgObj = imagenResueltaPorCodigo.get(String(p.codigo || "").trim());
                        if (imgObj && imgObj.dataUrl) {
                            const maxW = Math.min(31, cell.width - 4);
                            const maxH = Math.min(29, cell.height - 4);
                            const ratio = Math.min(maxW / imgObj.w, maxH / imgObj.h);
                            const drawW = imgObj.w * ratio;
                            const drawH = imgObj.h * ratio;
                            const x = cell.x + (cell.width - drawW) / 2;
                            const y = cell.y + (cell.height - drawH) / 2;
                            doc.addImage(imgObj.dataUrl, "JPEG", x, y, drawW, drawH);
                        }

                        // Dibujar badges vectoriales (NUEVO / REPOSICIÓN / POR LLEGAR) arriba a la izquierda sin recortes
                        let badgeY = cell.y + 1.5;
                        const badgeX = cell.x + 1.5;
                        const drawBadge = (texto, r, g, b, tr, tg, tb) => {
                            doc.setFont("helvetica", "bold");
                            doc.setFontSize(5.2);
                            const txtW = doc.getTextWidth(texto);
                            const boxW = txtW + 2.6;
                            const boxH = 3.2;
                            doc.setFillColor(r, g, b);
                            doc.roundedRect(badgeX, badgeY, boxW, boxH, 0.8, 0.8, "F");
                            doc.setTextColor(tr, tg, tb);
                            doc.text(texto, badgeX + 1.3, badgeY + 2.3);
                            badgeY += boxH + 0.8;
                        };

                        if (p.nuevo) drawBadge("NUEVO", 93, 173, 226, 255, 255, 255);
                        if (p.reposicion) drawBadge("REPOSICIÓN", 169, 223, 191, 20, 90, 50);
                        if (p.por_llegar) drawBadge("POR LLEGAR", 93, 109, 126, 255, 255, 255);
                    }
                }
            });

            // 6. Pie de página vectorial exacto en todas las hojas (Trentuno Herrajes - Fecha | Pág. X / Y)
            const totalPages = doc.internal.getNumberOfPages();
            for (let i = 1; i <= totalPages; i++) {
                doc.setPage(i);
                doc.setFont("helvetica", "normal");
                doc.setFontSize(7.5);
                doc.setTextColor(85, 85, 85);
                doc.text(`Trentuno Herrajes - Fecha: ${fechaHoy}`, margin, pageHeight - 6);
                doc.text(`Pág. ${i} / ${totalPages}`, pageWidth - margin, pageHeight - 6, { align: "right" });
            }

            doc.save(nombreArchivo);
            return nombreArchivo;
        } finally {
            overlay.style.display = "none";
        }
    }
};

