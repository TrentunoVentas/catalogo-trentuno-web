window._cacheFotosPDF = window._cacheFotosPDF || new Map();
window._cacheImagenesTrentuno = window._cacheImagenesTrentuno || new Map();
window._urlsFallidasTrentuno = window._urlsFallidasTrentuno || new Set();

const PDFGenerator = {
    filtrarYAgrupar(productos, opciones) {
        const {
            listaPrecio, almacenes, omitirStock, marcas, categorias,
            subcategoria, soloNuevo, soloReposicion, soloPorLlegar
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
                    }
                    return stockMap.get(parte) || 0;
                });
                if (disponibles.length > 0) p.inventario_sumado = Math.min(...disponibles);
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
            if (soloPorLlegar && !p.por_llegar && !p.nuevo && !p.reposicion) return false;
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
            let precio = Number(p.general || 0);
            if (listaPrecio === "SF") precio = Number(p.sf || 0);
            else if (listaPrecio === "Fermaca") precio = Number(p.fermaca || 0);
            agrupado[cat].push({ ...p, precio_final: precio });
        });

        return { agrupado, total: filtrados.length };
    },

    generarNombreArchivo(opciones) {
        const hoy = new Date();
        const fecha = `${String(hoy.getDate()).padStart(2, "0")}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getFullYear()).slice(-2)}`;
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

    async obtenerInventarioBucket(forzar = false) {
        if (!forzar && window._mapaBucketTrentuno instanceof Map && window._mapaBucketTrentuno.size > 0) {
            return window._mapaBucketTrentuno;
        }
        if (!forzar) {
            try {
                const guardado = sessionStorage.getItem("trentuno_bucket_map_v1");
                if (guardado) {
                    const pares = JSON.parse(guardado);
                    if (Array.isArray(pares) && pares.length > 0) {
                        window._mapaBucketTrentuno = new Map(pares);
                        return window._mapaBucketTrentuno;
                    }
                }
            } catch (_) {}
        }
        const supaUrl = "https://swexkkkysjfsitkregyw.supabase.co";
        const supaKey = "sb_publishable_GwIKu20Vwze4IEZ1TqmOzA_0ZAVmLPu";
        const mapa = new Map();
        if (!supaUrl || !supaKey) return mapa;
        try {
            let offset = 0;
            const limit = 1000;
            while (true) {
                const resp = await fetch(`${supaUrl}/storage/v1/object/list/IMAGENES`, {
                    method: "POST",
                    headers: {
                        "Authorization": `Bearer ${supaKey}`,
                        "apikey": supaKey,
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ prefix: "", limit, offset })
                });
                if (!resp.ok) break;
                const lista = await resp.json();
                if (!Array.isArray(lista) || lista.length === 0) break;
                lista.forEach(item => {
                    if (item && item.name && item.id) mapa.set(item.name.trim().toLowerCase(), item.name.trim());
                });
                if (lista.length < limit) break;
                offset += limit;
            }
        } catch (_) {}
        if (mapa.size > 0) {
            window._mapaBucketTrentuno = mapa;
            try { sessionStorage.setItem("trentuno_bucket_map_v1", JSON.stringify(Array.from(mapa.entries()))); } catch (_) {}
        }
        return mapa;
    },

    cargarImagenBase64(url) {
        if (!url) return Promise.resolve(null);
        if (window._cacheImagenesTrentuno.has(url)) return Promise.resolve(window._cacheImagenesTrentuno.get(url));

        return new Promise((resolve) => {
            const img = new Image();
            img.crossOrigin = "anonymous";
            const timer = setTimeout(() => {
                resolve(null);
            }, 4000);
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
                    const res = { dataUrl: canvas.toDataURL("image/jpeg", 0.9), w: canvas.width, h: canvas.height };
                    window._cacheImagenesTrentuno.set(url, res);
                    resolve(res);
                } catch (_) {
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
        return String(texto || "").replace(/\r\n/g, "\n").split("\n").map(l => l.trim()).filter(Boolean).join("\n");
    },

    async resolverPrimeraImagen(urlsCandidatas) {
        for (const u of urlsCandidatas) {
            if (!u) continue;
            if (window._cacheImagenesTrentuno.has(u)) {
                const cached = window._cacheImagenesTrentuno.get(u);
                if (cached && cached.dataUrl) return u;
                continue;
            }
            const loaded = await this.cargarImagenBase64(u);
            if (loaded && loaded.dataUrl) return u;
        }
        return null;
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
        overlay.innerHTML = `<div style="font-size:16px; font-weight:bold; margin-bottom:8px; color:#B3D2B5;">Generando Catálogo Vectorial...</div><div id="pdf-step-txt" style="font-size:13px; color:#ddd;">Consultando bucket IMAGENES...</div>`;

        try {
            window._urlsFallidasTrentuno.clear();
            const archivosReales = await this.obtenerInventarioBucket();
            const mapaSinExt = new Map();
            archivosReales.forEach((realName, lowerName) => {
                const sinExt = lowerName.replace(/\.[^/.]+$/, "");
                if (!mapaSinExt.has(sinExt)) mapaSinExt.set(sinExt, realName);
            });

            const exts = (() => {
  const obj = (typeof p !== "undefined" && p) ||
              (typeof prod !== "undefined" && prod) ||
              (typeof item !== "undefined" && item) ||
              (typeof producto !== "undefined" && producto) ||
              (typeof row !== "undefined" && row) || null;
  if (!obj) return [];
  if (window.StorageIndex && window.StorageIndex.cargado) {
    const u = window.StorageIndex.resolverUrl(obj);
    return u ? [u] : [];
  }
  const raw = String(obj.imagen || "").trim();
  const cod = String(obj.codigo || "").trim();
  const base = `${SUPABASE_CONFIG.URL}/storage/v1/object/public/${SUPABASE_CONFIG.BUCKET_IMAGENES}`;
  if (raw) return [/^https?:\/\//i.test(raw) ? raw : `${base}/${encodeURIComponent(raw)}`];
  return [];
})();
            const candidatosMarcaPorProd = new Map();
            const candidatosImgPorProd = new Map();

            const construirCandidatosConExt = (rawVal) => {
                const clean = String(rawVal || "").trim();
                if (!clean) return [];
                const lower = clean.toLowerCase();
                const out = [];

                if (archivosReales.has(lower)) {
                    out.push(SupabaseService.getImageUrl(archivosReales.get(lower)));
                }
                const baseLower = lower.replace(/\.[^/.]+$/, "");
                if (mapaSinExt.has(baseLower)) {
                    out.push(SupabaseService.getImageUrl(mapaSinExt.get(baseLower)));
                }

                if (/\.(jpg|jpeg|png|webp)$/i.test(clean)) {
                    out.push(SupabaseService.getImageUrl(clean));
                    const sinE = clean.replace(/\.[^/.]+$/, "");
                    exts.forEach(ext => out.push(SupabaseService.getImageUrl(`${sinE}${ext}`)));
                } else {
                    exts.forEach(ext => out.push(SupabaseService.getImageUrl(`${clean}${ext}`)));
                }
                return Array.from(new Set(out));
            };

            Object.values(agrupado).forEach(lista => {
                lista.forEach(p => {
                    const cod = String(p.codigo || "").trim();
                    if (cols.marca && p.marca) {
                        const mClean = String(p.marca).trim().replace(/\.[^/.]+$/, "");
                        const mUpper = mClean.toUpperCase();
                        const mLower = mClean.toLowerCase();
                        const mCap = mLower.charAt(0).toUpperCase() + mLower.slice(1);
                        const variantesMarca = [mClean, mCap, mUpper, mLower];
                        const allMarca = variantesMarca.flatMap(v => construirCandidatosConExt(v));
                        candidatosMarcaPorProd.set(cod, Array.from(new Set(allMarca)));
                    }
                    if (cols.imagen) {
                        const listaCands = [
                            ...construirCandidatosConExt(p.imagen),
                            ...construirCandidatosConExt(cod)
                        ];
                        candidatosImgPorProd.set(cod, Array.from(new Set(listaCands)));
                    }
                });
            });

            const urlMarcaPorProd = new Map();
            const urlImagenPorProd = new Map();

            const tareasUnicas = new Map();
            Object.values(agrupado).forEach(lista => {
                lista.forEach(p => {
                    const cod = String(p.codigo || "").trim();
                    const cM = candidatosMarcaPorProd.get(cod) || [];
                    const cI = candidatosImgPorProd.get(cod) || [];
                    if (cM.length > 0) tareasUnicas.set(`marca:${cM[0]}`, { tipo: "marca", cod, cands: cM });
                    if (cI.length > 0) tareasUnicas.set(`img:${cod}`, { tipo: "imagen", cod, cands: cI });
                });
            });

            const listaTareas = Array.from(tareasUnicas.values());
            for (let i = 0; i < listaTareas.length; i += 25) {
                const lote = listaTareas.slice(i, i + 25);
                const stepEl = document.getElementById("pdf-step-txt");
                if (stepEl) stepEl.textContent = `Cargando fotos del catálogo (${Math.min(i + 25, listaTareas.length)} de ${listaTareas.length})...`;
                await Promise.all(lote.map(async item => {
                    const valida = await this.resolverPrimeraImagen(item.cands);
                    if (valida) {
                        if (item.tipo === "marca") urlMarcaPorProd.set(item.cands[0], valida);
                        if (item.tipo === "imagen") urlImagenPorProd.set(item.cod, valida);
                    }
                }));
            }

            Object.values(agrupado).forEach(lista => {
                lista.forEach(p => {
                    const cod = String(p.codigo || "").trim();
                    const cM = candidatosMarcaPorProd.get(cod) || [];
                    if (cM.length > 0 && urlMarcaPorProd.has(cM[0])) {
                        urlMarcaPorProd.set(cod, urlMarcaPorProd.get(cM[0]));
                    }
                });
            });

            const stepEl = document.getElementById("pdf-step-txt");
            if (stepEl) stepEl.textContent = "Construyendo páginas vectoriales...";

            const JsPDFClass = (window.jspdf && window.jspdf.jsPDF) ? window.jspdf.jsPDF : window.jsPDF;
            const doc = new JsPDFClass({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
            const pageWidth = 210, pageHeight = 297, margin = 10, usableWidth = pageWidth - margin * 2;

            doc.setFillColor(67, 91, 52);
            doc.rect(margin, margin, usableWidth, 18, "F");
            doc.setTextColor(255, 255, 255);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(17);
            doc.text("LISTA DE PRODUCTOS", margin + 7, margin + 11.5);
            doc.setFontSize(15);
            doc.text("TRENTUNO", pageWidth - margin - 7, margin + 11.5, { align: "right" });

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

            const bodyRows = [];
            Object.entries(agrupado).forEach(([categoria, items]) => {
                bodyRows.push([{
                    content: `${categoria.toUpperCase()}   | HERRAJES`,
                    colSpan: defCols.length,
                    styles: {
                        fillColor: [11, 19, 26], textColor: [255, 255, 255], fontStyle: "bold",
                        fontSize: 9.5, halign: "left", valign: "middle",
                        cellPadding: { top: 2.2, bottom: 2.2, left: 4, right: 4 }, minCellHeight: 7
                    }
                }]);
                items.forEach(p => {
                    bodyRows.push(defCols.map(c => {
                        if (c.key === "marca") return { content: "", rawProd: p, colKey: "marca" };
                        if (c.key === "codigo") return { content: String(p.codigo || ""), styles: { fontStyle: "bold", fontSize: 8.5, textColor: [20, 20, 20] } };
                        if (c.key === "imagen") return { content: "", rawProd: p, colKey: "imagen" };
                        if (c.key === "descripcion") {
                            return {
                                content: this.limpiarDescripcion(p.descripcion),
                                styles: { fontSize: 7.8, textColor: [40, 40, 40], cellPadding: { top: 2.5, bottom: 2.5, left: 2.8, right: 2.8 } }
                            };
                        }
                        if (c.key === "precio") return { content: `$ ${p.precio_final.toFixed(2)}`, styles: { fontStyle: "bold", fontSize: 8.5, textColor: [20, 20, 20] } };
                        if (c.key === "cantidad") return { content: String(p.cantidad || 1), styles: { fontStyle: "bold", fontSize: 8.5, textColor: [20, 20, 20] } };
                        return "";
                    }));
                });
            });

            doc.autoTable({
                startY: margin + 22,
                margin: { top: margin, left: margin, right: margin, bottom: 14 },
                head: [defCols.map(c => c.header)],
                body: bodyRows,
                theme: "grid",
                rowPageBreak: "avoid",
                showHead: "everyPage",
                headStyles: {
                    fillColor: [17, 17, 17], textColor: [255, 255, 255], fontStyle: "bold",
                    fontSize: 8.5, halign: "center", valign: "middle", lineColor: [34, 34, 34], lineWidth: 0.25, cellPadding: 2.2
                },
                bodyStyles: {
                    lineColor: [34, 34, 34], lineWidth: 0.25, minCellHeight: cols.imagen ? 33 : 12, valign: "middle", cellPadding: 2
                },
                columnStyles,
                didDrawCell: (data) => {
                    if (data.section !== "body" || !data.cell.raw || !data.cell.raw.rawProd) return;
                    const p = data.cell.raw.rawProd;
                    const cod = String(p.codigo || "").trim();
                    const colKey = data.cell.raw.colKey;
                    const cell = data.cell;

                    if (colKey === "marca") {
                        const uM = urlMarcaPorProd.get(cod);
                        const imgObj = uM ? window._cacheImagenesTrentuno.get(uM) : null;
                        if (imgObj && imgObj.dataUrl) {
                            const ratio = Math.min(Math.min(20, cell.width - 4) / imgObj.w, Math.min(12, cell.height - 4) / imgObj.h);
                            const drawW = imgObj.w * ratio, drawH = imgObj.h * ratio;
                            doc.addImage(imgObj.dataUrl, "JPEG", cell.x + (cell.width - drawW) / 2, cell.y + (cell.height - drawH) / 2, drawW, drawH);
                        } else {
                            const marcaTxt = String(p.marca || "").replace(/\.[^/.]+$/, "").toUpperCase();
                            if (marcaTxt) {
                                doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(30, 30, 30);
                                doc.text(marcaTxt, cell.x + cell.width / 2, cell.y + cell.height / 2 + 1, { align: "center" });
                            }
                        }
                    }

                    if (colKey === "imagen") {
                        const uI = urlImagenPorProd.get(cod);
                        const imgObj = uI ? window._cacheImagenesTrentuno.get(uI) : null;
                        if (imgObj && imgObj.dataUrl) {
                            const ratio = Math.min(Math.min(31, cell.width - 4) / imgObj.w, Math.min(29, cell.height - 4) / imgObj.h);
                            const drawW = imgObj.w * ratio, drawH = imgObj.h * ratio;
                            doc.addImage(imgObj.dataUrl, "JPEG", cell.x + (cell.width - drawW) / 2, cell.y + (cell.height - drawH) / 2, drawW, drawH);
                        }

                        let badgeY = cell.y + 1.5;
                        const badgeX = cell.x + 1.5;
                        const drawBadge = (texto, r, g, b, tr, tg, tb) => {
                            doc.setFont("helvetica", "bold"); doc.setFontSize(5.2);
                            const boxW = doc.getTextWidth(texto) + 2.6, boxH = 3.2;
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

            const totalPages = doc.internal.getNumberOfPages();
            for (let i = 1; i <= totalPages; i++) {
                doc.setPage(i);
                doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(85, 85, 85);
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








// Barra de progreso visual automática para la exportación de PDF
(function () {
  function asegurarBarraPDF() {
    const sub = Array.from(document.querySelectorAll("div, p, span")).find(el =>
      el.children.length === 0 && /Cargando fotos del catálogo|Renderizando catálogo|Generando páginas/i.test(el.textContent || "")
    );
    if (!sub || !sub.parentElement) return;

    let wrap = document.getElementById("pdf-progress-wrap");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "pdf-progress-wrap";
      wrap.className = "w-72 sm:w-80 mx-auto mt-3";
      wrap.innerHTML = `
        <div class="flex justify-between text-[11px] font-bold text-[#B3D2B5] mb-1">
          <span id="pdf-progress-etiqueta">Preparando fotos...</span>
          <span id="pdf-progress-pct">0%</span>
        </div>
        <div class="w-full h-2.5 bg-black/50 rounded-full overflow-hidden border border-white/15">
          <div id="pdf-progress-fill" class="h-full bg-gradient-to-r from-[#435B34] via-[#7da864] to-[#B3D2B5] rounded-full transition-all duration-150 ease-out" style="width: 4%"></div>
        </div>
      `;
      sub.parentElement.appendChild(wrap);
    }

    const txt = sub.textContent || "";
    const match = txt.match(/\((\d+)\s+de\s+(\d+)\)/i);
    const fill = document.getElementById("pdf-progress-fill");
    const pctEl = document.getElementById("pdf-progress-pct");
    const etqEl = document.getElementById("pdf-progress-etiqueta");

    if (match && fill && pctEl && etqEl) {
      const actual = Number(match[1]);
      const total = Math.max(1, Number(match[2]));
      // Las fotos representan del 5% al 85%, y el armado del PDF del 85% al 100%
      const pct = Math.min(85, Math.max(5, Math.round((actual / total) * 80) + 5));
      fill.style.width = `${pct}%`;
      pctEl.textContent = `${pct}%`;
      etqEl.textContent = actual >= total ? "Ensamblando páginas PDF..." : "Descargando imágenes...";
    } else if (/Renderizando|Ensamblando|Guardando/i.test(txt) && fill && pctEl && etqEl) {
      fill.style.width = "95%";
      pctEl.textContent = "95%";
      etqEl.textContent = "Finalizando archivo PDF...";
    }
  }

  const obs = new MutationObserver(() => asegurarBarraPDF());
  if (document.body) {
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  } else {
    document.addEventListener("DOMContentLoaded", () => {
      obs.observe(document.body, { childList: true, subtree: true, characterData: true });
    });
  }
})();
