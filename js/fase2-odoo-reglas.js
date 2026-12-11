// Fase 2: Sincronización Inteligente con Odoo ERP y Motor de Reglas Automáticas de Etiquetas
(function () {
    const SUPA_URL = "https://swexkkkysjfsitkregyw.supabase.co";
    const SUPA_KEY = "sb_publishable_GwIKu20Vwze4IEZ1TqmOzA_0ZAVmLPu";
    const STORAGE_REGLAS_KEY = "trentuno_odoo_reglas_cfg_v1";

    const cfgDefault = {
        autoPorLlegarCero: true,
        autoReposicionEntrada: true,
        autoExpirarNuevoDias: 30,
        excluirOcultos: true,
        odooUrl: "",
        odooDb: "",
        odooUser: "",
        odooApiKey: ""
    };

    const cargarConfig = () => {
        try {
            const raw = localStorage.getItem(STORAGE_REGLAS_KEY);
            return raw ? { ...cfgDefault, ...JSON.parse(raw) } : { ...cfgDefault };
        } catch (_) {
            return { ...cfgDefault };
        }
    };

    const guardarConfig = (cfg) => {
        try {
            localStorage.setItem(STORAGE_REGLAS_KEY, JSON.stringify(cfg));
        } catch (_) {}
    };

    const normalizar = (v) => String(v || "").trim().toLowerCase();

    const obtenerProductos = () => {
        if (Array.isArray(window._productosPreviewCaptura) && window._productosPreviewCaptura.length > 0) return window._productosPreviewCaptura;
        if (Array.isArray(window.productosGlobal) && window.productosGlobal.length > 0) return window.productosGlobal;
        if (Array.isArray(window.allProducts) && window.allProducts.length > 0) return window.allProducts;
        if (Array.isArray(window.productos) && window.productos.length > 0) return window.productos;
        return [];
    };

    const fetchSupa = async (path, opts = {}) => {
        if (!SUPA_URL || !SUPA_KEY) return null;
        try {
            const resp = await fetch(`${SUPA_URL}/rest/v1/${path}`, {
                ...opts,
                headers: {
                    "apikey": SUPA_KEY,
                    "Authorization": `Bearer ${SUPA_KEY}`,
                    "Content-Type": "application/json",
                    ...(opts.headers || {})
                }
            });
            if (!resp.ok) return null;
            if (resp.status === 204) return [];
            const txt = await resp.text();
            return txt ? JSON.parse(txt) : [];
        } catch (_) {
            return null;
        }
    };

    const asegurarProductosFrescos = async () => {
        let prods = obtenerProductos();
        if (prods.length === 0) {
            const db = await fetchSupa("productos?select=*&order=codigo.asc");
            if (Array.isArray(db) && db.length > 0) {
                window._productosPreviewCaptura = db;
                prods = db;
            }
        }
        return prods;
    };

    // =========================================================================
    // 1. MOTOR DE REGLAS AUTOMÁTICAS DE ETIQUETAS POR STOCK Y ANTIGÜEDAD
    // =========================================================================
    const simularReglas = (productos, cfg, stockAnteriorMap = null) => {
        const ahora = Date.now();
        const msLimiteNuevo = Math.max(1, Number(cfg.autoExpirarNuevoDias || 30)) * 24 * 60 * 60 * 1000;
        const cambiosPendientes = [];

        productos.forEach(p => {
            if (!p || !p.codigo) return;
            if (cfg.excluirOcultos && p.ocultar_stock) return;

            const mcbo = Number(p.mcbo || 0);
            const ccs = Number(p.ccs || 0);
            const gua = Number(p.gua || 0);
            const stockActual = mcbo + ccs + gua;

            const codKey = normalizar(p.codigo);
            const stockPrevio = stockAnteriorMap && stockAnteriorMap.has(codKey)
                ? stockAnteriorMap.get(codKey)
                : stockActual;

            const patch = {};
            const motivos = [];

            // Regla A: Stock llegó a 0 -> Activar POR LLEGAR y quitar REPOSICIÓN
            if (cfg.autoPorLlegarCero && stockActual <= 0) {
                if (!p.por_llegar) {
                    patch.por_llegar = true;
                    motivos.push("Stock 0 → +POR LLEGAR");
                }
                if (p.reposicion) {
                    patch.reposicion = false;
                    motivos.push("Stock 0 → -REPOSICIÓN");
                }
            }

            // Regla B: Entró stock (antes era 0 o estaba en POR LLEGAR, ahora > 0) -> Activar REPOSICIÓN
            if (cfg.autoReposicionEntrada && stockActual > 0 && (stockPrevio <= 0 || p.por_llegar)) {
                if (!p.reposicion) {
                    patch.reposicion = true;
                    motivos.push("Entrada stock → +REPOSICIÓN");
                }
                if (p.por_llegar) {
                    patch.por_llegar = false;
                    motivos.push("Entrada stock → -POR LLEGAR");
                }
            }

            // Regla C: Expirar etiqueta NUEVO tras N días desde created_at
            if (cfg.autoExpirarNuevoDias > 0 && p.nuevo && p.created_at) {
                const creadoTs = Date.parse(p.created_at);
                if (!isNaN(creadoTs) && (ahora - creadoTs) > msLimiteNuevo) {
                    patch.nuevo = false;
                    motivos.push(`>${cfg.autoExpirarNuevoDias}d → -NUEVO`);
                }
            }

            if (Object.keys(patch).length > 0) {
                cambiosPendientes.push({
                    codigo: String(p.codigo).trim(),
                    descripcion: String(p.descripcion || "").slice(0, 52),
                    stockActual,
                    patch,
                    motivos: motivos.join(" | ")
                });
            }
        });

        return cambiosPendientes;
    };

    const aplicarLoteCambiosSupabase = async (listaCambios, onProgress = null) => {
        let aplicados = 0;
        const prods = obtenerProductos();
        const mapaMem = new Map();
        prods.forEach(p => { if (p && p.codigo) mapaMem.set(normalizar(p.codigo), p); });

        for (let i = 0; i < listaCambios.length; i++) {
            const item = listaCambios[i];
            const ok = await fetchSupa(`productos?codigo=eq.${encodeURIComponent(item.codigo)}`, {
                method: "PATCH",
                headers: { "Prefer": "return=minimal" },
                body: JSON.stringify(item.patch)
            });
            if (ok !== null) {
                aplicados++;
                const mem = mapaMem.get(normalizar(item.codigo));
                if (mem) Object.assign(mem, item.patch);
            }
            if (onProgress && (i % 5 === 0 || i === listaCambios.length - 1)) {
                onProgress(i + 1, listaCambios.length);
            }
        }

        // Actualizar tarjetas superiores y notificar vista previa
        actualizarTarjetasInicio(prods);
        window.dispatchEvent(new Event("trentuno:productos-listos"));
        return aplicados;
    };

    const actualizarTarjetasInicio = (lista) => {
        if (!Array.isArray(lista) || lista.length === 0) return;
        const setCard = (regex, val) => {
            const lbl = Array.from(document.querySelectorAll("div, span, p")).find(el =>
                regex.test(el.textContent.trim()) && el.children.length === 0
            );
            const card = lbl ? lbl.parentElement : null;
            if (!card) return;
            const num = Array.from(card.querySelectorAll("div, span, h2, h3, p")).find(el =>
                el !== lbl && /^\d+$/.test(el.textContent.trim())
            );
            if (num) num.textContent = String(val);
        };
        setCard(/^TOTAL$/i, lista.length);
        setCard(/^NUEVOS$/i, lista.filter(p => p && p.nuevo).length);
        setCard(/^REPOSICI[ÓO]N$/i, lista.filter(p => p && p.reposicion).length);
        setCard(/^POR LLEGAR$/i, lista.filter(p => p && p.por_llegar).length);
    };

    // =========================================================================
    // 2. PARSER INTELIGENTE DE EXPORTACIONES DE ODOO (CSV / TSV / EXCEL-CSV)
    // =========================================================================
    const parsearArchivoOdooTexto = (texto) => {
        const lineas = texto.split(/\r?\n/).filter(l => l.trim().length > 0);
        if (lineas.length < 2) return [];

        const sep = lineas[0].includes(";") ? ";" : (lineas[0].includes("\t") ? "\t" : ",");
        const parseLinea = (line) => {
            const res = [];
            let cur = "", inQuotes = false;
            for (let i = 0; i < line.length; i++) {
                const ch = line[i];
                if (ch === '"') {
                    inQuotes = !inQuotes;
                } else if (ch === sep && !inQuotes) {
                    res.push(cur.trim());
                    cur = "";
                } else {
                    cur += ch;
                }
            }
            res.push(cur.trim());
            return res;
        };

        const headers = parseLinea(lineas[0]).map(h => normalizar(h));
        const idxCodigo = headers.findIndex(h => /c[óo]digo|referencia interna|default_code|sku|ref/i.test(h));
        const idxMcbo = headers.findIndex(h => /mcbo|maracaibo/i.test(h));
        const idxCcs = headers.findIndex(h => /ccs|caracas/i.test(h));
        const idxGua = headers.findIndex(h => /gua|guarenas|guatire/i.test(h));
        const idxGeneral = headers.findIndex(h => /general|lista 1|precio venta|list_price|precio/i.test(h));
        const idxSf = headers.findIndex(h => /\bsf\b|santa fe/i.test(h));
        const idxFermaca = headers.findIndex(h => /fermaca/i.test(h));

        if (idxCodigo === -1) return [];

        const parseNum = (v) => {
            if (v === undefined || v === null || v === "") return null;
            const n = Number(String(v).replace(/[^0-9.,-]/g, "").replace(",", "."));
            return isNaN(n) ? null : n;
        };

        const filas = [];
        for (let i = 1; i < lineas.length; i++) {
            const cols = parseLinea(lineas[i]);
            const cod = (cols[idxCodigo] || "").trim();
            if (!cod) continue;
            filas.push({
                codigo: cod,
                mcbo: idxMcbo >= 0 ? parseNum(cols[idxMcbo]) : null,
                ccs: idxCcs >= 0 ? parseNum(cols[idxCcs]) : null,
                gua: idxGua >= 0 ? parseNum(cols[idxGua]) : null,
                general: idxGeneral >= 0 ? parseNum(cols[idxGeneral]) : null,
                sf: idxSf >= 0 ? parseNum(cols[idxSf]) : null,
                fermaca: idxFermaca >= 0 ? parseNum(cols[idxFermaca]) : null
            });
        }
        return filas;
    };

    // =========================================================================
    // 3. INTERFAZ MODAL "ODOO & REGLAS AUTOMÁTICAS"
    // =========================================================================
    const abrirModalOdooReglas = async () => {
        let modal = document.getElementById("modal-fase2-odoo-reglas");
        if (!modal) {
            modal = document.createElement("div");
            modal.id = "modal-fase2-odoo-reglas";
            modal.style.cssText = "display:none; position:fixed; inset:0; z-index:99995; background:rgba(0,0,0,0.58); align-items:center; justify-content:center; padding:16px; font-family:Arial,sans-serif;";
            document.body.appendChild(modal);
        }

        const cfg = cargarConfig();
        const productos = await asegurarProductosFrescos();
        const stockCritico = productos.filter(p =>
            p && !p.ocultar_stock && (Number(p.mcbo || 0) + Number(p.ccs || 0) + Number(p.gua || 0)) < Number(p.cant_minima || 1)
        );

        modal.innerHTML = `
            <div style="background:#ffffff; color:#1F2421; width:min(96vw, 820px); max-height:90vh; overflow-y:auto; border-radius:12px; box-shadow:0 22px 48px rgba(0,0,0,0.38); padding:20px 24px;">
                <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e5e7eb; padding-bottom:12px; margin-bottom:16px;">
                    <div>
                        <h3 style="margin:0; font-size:16px; font-weight:800; color:#1F2421;">Automatización Odoo ERP & Reglas de Inventario</h3>
                        <p style="margin:2px 0 0; font-size:12px; color:#6b7280;">Sincroniza saldos/tarifas de Odoo y actualiza etiquetas automáticamente según reglas de stock</p>
                    </div>
                    <button type="button" id="btn-cerrar-fase2" style="background:#f3f4f6; border:none; border-radius:6px; width:30px; height:30px; font-size:16px; cursor:pointer; color:#374151;">✕</button>
                </div>

                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:10px; margin-bottom:16px;">
                    <div style="background:#f9fafb; border:1px solid #e5e7eb; border-radius:8px; padding:10px 12px;">
                        <div style="font-size:11px; color:#6b7280; font-weight:700;">PRODUCTOS ACTIVOS</div>
                        <div style="font-size:20px; font-weight:800; color:#1F2421;">${productos.filter(p => !p.ocultar_stock).length}</div>
                    </div>
                    <div style="background:#fef2f2; border:1px solid #fecaca; border-radius:8px; padding:10px 12px;">
                        <div style="font-size:11px; color:#b91c1c; font-weight:700;">STOCK BAJO MÍNIMO</div>
                        <div style="font-size:20px; font-weight:800; color:#b91c1c;">${stockCritico.length}</div>
                    </div>
                    <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:8px; padding:10px 12px;">
                        <div style="font-size:11px; color:#15803d; font-weight:700;">CON EXISTENCIA TOTAL</div>
                        <div style="font-size:20px; font-weight:800; color:#15803d;">${productos.filter(p => (Number(p.mcbo||0)+Number(p.ccs||0)+Number(p.gua||0)) > 0).length}</div>
                    </div>
                </div>

                <!-- SECCIÓN 1: REGLAS AUTOMÁTICAS DE ETIQUETAS -->
                <div style="border:1px solid #e5e7eb; border-radius:10px; padding:14px 16px; margin-bottom:16px; background:#fcfdfc;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-wrap:wrap; gap:8px;">
                        <strong style="font-size:13.5px; color:#435B34;">1. Motor de Reglas Automáticas de Etiquetas</strong>
                        <div style="display:flex; gap:8px;">
                            <button type="button" id="btn-simular-reglas" style="background:#1F2421; color:#fff; border:none; border-radius:6px; padding:6px 12px; font-size:12px; font-weight:600; cursor:pointer;">Previsualizar Cambios</button>
                            <button type="button" id="btn-ejecutar-reglas" style="background:#435B34; color:#fff; border:none; border-radius:6px; padding:6px 12px; font-size:12px; font-weight:700; cursor:pointer;">Ejecutar Reglas Ahora</button>
                        </div>
                    </div>

                    <div style="display:flex; flex-direction:column; gap:8px; font-size:12.5px;">
                        <label style="display:flex; align-items:center; gap:8px; cursor:pointer;">
                            <input type="checkbox" id="cfg-regla-porllegar" ${cfg.autoPorLlegarCero ? "checked" : ""}>
                            <span>Si el stock total (<strong>Mcbo + Ccs + Gua</strong>) es <strong>0</strong> → activar <strong>POR LLEGAR</strong> y quitar <strong>REPOSICIÓN</strong>.</span>
                        </label>
                        <label style="display:flex; align-items:center; gap:8px; cursor:pointer;">
                            <input type="checkbox" id="cfg-regla-reposicion" ${cfg.autoReposicionEntrada ? "checked" : ""}>
                            <span>Si un producto estaba en <strong>POR LLEGAR</strong> o en <strong>0</strong> y entra mercancía → activar <strong>REPOSICIÓN</strong>.</span>
                        </label>
                        <label style="display:flex; align-items:center; gap:8px; cursor:pointer;">
                            <span>Desactivar etiqueta <strong>NUEVO</strong> automáticamente después de</span>
                            <input type="number" id="cfg-regla-dias-nuevo" value="${cfg.autoExpirarNuevoDias}" min="0" max="365" style="width:62px; padding:3px 6px; border:1px solid #d1d5db; border-radius:4px; text-align:center; font-weight:700;">
                            <span>días desde su creación (0 = no expirar).</span>
                        </label>
                    </div>
                </div>

                <!-- SECCIÓN 2: SINCRONIZACIÓN RÁPIDA ODOO (CSV / TSV) -->
                <div style="border:1px solid #e5e7eb; border-radius:10px; padding:14px 16px; margin-bottom:14px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-wrap:wrap; gap:8px;">
                        <strong style="font-size:13.5px; color:#1F2421;">2. Sincronización Rápida desde Odoo (Stock y Tarifas)</strong>
                        <label style="background:#2563eb; color:#ffffff; border-radius:6px; padding:6px 12px; font-size:12px; font-weight:700; cursor:pointer;">
                            Cargar CSV / TXT de Odoo
                            <input type="file" id="inp-archivo-odoo-csv" accept=".csv,.txt,.tsv" style="display:none;">
                        </label>
                    </div>
                    <p style="margin:0 0 8px; font-size:12px; color:#4b5563;">
                        Sube un CSV exportado de Odoo con columna <strong>Código / Referencia Interna</strong> y cualquiera de estas columnas: <strong>Mcbo, Ccs, Gua, General, SF, Fermaca</strong>. Se actualizarán los valores y se aplicarán las reglas de etiquetas automáticamente.
                    </p>
                </div>

                <div id="fase2-resultado-box" style="display:none; border:1px solid #d1d5db; border-radius:8px; background:#f9fafb; padding:12px; font-size:12px;"></div>
            </div>
        `;

        modal.style.display = "flex";

        const resBox = modal.querySelector("#fase2-resultado-box");
        const leerCfgActualUI = () => {
            const nueva = {
                ...cfg,
                autoPorLlegarCero: modal.querySelector("#cfg-regla-porllegar").checked,
                autoReposicionEntrada: modal.querySelector("#cfg-regla-reposicion").checked,
                autoExpirarNuevoDias: Number(modal.querySelector("#cfg-regla-dias-nuevo").value || 0)
            };
            guardarConfig(nueva);
            return nueva;
        };

        modal.querySelector("#btn-cerrar-fase2").addEventListener("click", () => {
            modal.style.display = "none";
        });
        modal.addEventListener("click", (e) => {
            if (e.target === modal) modal.style.display = "none";
        });

        // Botón Previsualizar Cambios de Reglas
        modal.querySelector("#btn-simular-reglas").addEventListener("click", () => {
            const actualCfg = leerCfgActualUI();
            const pendientes = simularReglas(productos, actualCfg);
            resBox.style.display = "block";
            if (pendientes.length === 0) {
                resBox.innerHTML = `<strong style="color:#15803d;">Todo está al día:</strong> Ningún producto requiere cambios de etiquetas según las reglas actuales.`;
                return;
            }
            resBox.innerHTML = `
                <div style="margin-bottom:8px; font-weight:700; color:#1F2421;">Se detectaron ${pendientes.length} producto(s) para actualizar:</div>
                <div style="max-height:190px; overflow-y:auto; background:#fff; border:1px solid #e5e7eb; border-radius:6px; padding:6px;">
                    ${pendientes.slice(0, 60).map(item => `
                        <div style="display:flex; justify-content:space-between; gap:8px; padding:4px 6px; border-bottom:1px solid #f3f4f6;">
                            <span><strong>${item.codigo}</strong> — ${item.descripcion}</span>
                            <span style="color:#435B34; font-weight:700; white-space:nowrap;">${item.motivos}</span>
                        </div>
                    `).join("")}
                    ${pendientes.length > 60 ? `<div style="padding:6px; color:#6b7280;">... y ${pendientes.length - 60} producto(s) más.</div>` : ""}
                </div>
            `;
        });

        // Botón Ejecutar Reglas Ahora
        modal.querySelector("#btn-ejecutar-reglas").addEventListener("click", async () => {
            const actualCfg = leerCfgActualUI();
            const pendientes = simularReglas(productos, actualCfg);
            resBox.style.display = "block";
            if (pendientes.length === 0) {
                resBox.innerHTML = `<strong style="color:#15803d;">Todo está al día:</strong> No hay etiquetas pendientes por cambiar.`;
                return;
            }
            resBox.innerHTML = `Aplicando reglas a <strong>${pendientes.length}</strong> producto(s)...`;
            const totalOk = await aplicarLoteCambiosSupabase(pendientes, (cur, tot) => {
                resBox.innerHTML = `Actualizando etiquetas en Supabase: <strong>${cur} / ${tot}</strong>...`;
            });
            resBox.innerHTML = `<strong style="color:#15803d;">¡Completado!</strong> Se actualizaron <strong>${totalOk}</strong> producto(s) según las reglas de stock.`;
        });

        // Carga y cruce de CSV de Odoo
        modal.querySelector("#inp-archivo-odoo-csv").addEventListener("change", async (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            const actualCfg = leerCfgActualUI();
            const txt = await file.text();
            const filasOdoo = parsearArchivoOdooTexto(txt);

            resBox.style.display = "block";
            if (filasOdoo.length === 0) {
                resBox.innerHTML = `<strong style="color:#b91c1c;">No se reconocieron columnas válidas.</strong> Asegúrate de incluir la columna <em>Código</em> o <em>Referencia Interna</em>.`;
                return;
            }

            const mapaProd = new Map();
            const stockAnteriorMap = new Map();
            productos.forEach(p => {
                if (!p || !p.codigo) return;
                const k = normalizar(p.codigo);
                mapaProd.set(k, p);
                stockAnteriorMap.set(k, Number(p.mcbo || 0) + Number(p.ccs || 0) + Number(p.gua || 0));
            });

            const actualizaciones = [];
            filasOdoo.forEach(row => {
                const p = mapaProd.get(normalizar(row.codigo));
                if (!p) return;
                const patch = {};
                if (row.mcbo !== null && row.mcbo !== Number(p.mcbo || 0)) patch.mcbo = row.mcbo;
                if (row.ccs !== null && row.ccs !== Number(p.ccs || 0)) patch.ccs = row.ccs;
                if (row.gua !== null && row.gua !== Number(p.gua || 0)) patch.gua = row.gua;
                if (row.general !== null && row.general !== Number(p.general || 0)) patch.general = row.general;
                if (row.sf !== null && row.sf !== Number(p.sf || 0)) patch.sf = row.sf;
                if (row.fermaca !== null && row.fermaca !== Number(p.fermaca || 0)) patch.fermaca = row.fermaca;

                if (Object.keys(patch).length > 0) {
                    actualizaciones.push({ codigo: p.codigo, patch });
                }
            });

            resBox.innerHTML = `Archivo leído (<strong>${filasOdoo.length}</strong> filas). Sincronizando <strong>${actualizaciones.length}</strong> producto(s) con cambios...`;
            await aplicarLoteCambiosSupabase(actualizaciones, (cur, tot) => {
                resBox.innerHTML = `Sincronizando datos Odoo: <strong>${cur} / ${tot}</strong>...`;
            });

            // Ejecutar reglas automáticas comparando stock previo vs nuevo
            const cambiosReglas = simularReglas(productos, actualCfg, stockAnteriorMap);
            let totalReglas = 0;
            if (cambiosReglas.length > 0) {
                totalReglas = await aplicarLoteCambiosSupabase(cambiosReglas);
            }

            resBox.innerHTML = `<strong style="color:#15803d;">¡Sincronización Odoo finalizada!</strong><br>
                • Productos actualizados en stock/precios: <strong>${actualizaciones.length}</strong><br>
                • Etiquetas ajustadas automáticamente por reglas: <strong>${totalReglas}</strong>`;
        });
    };

    const inyectarBotonOdooReglas = () => {
        if (document.getElementById("btn-fase2-odoo-reglas")) return;
        const botones = Array.from(document.querySelectorAll("button"));
        const btnAncla = botones.find(b => /Subir Fotos/i.test(b.textContent)) ||
                         botones.find(b => /Precios\s*\(Odoo\)/i.test(b.textContent)) ||
                         botones.find(b => /Gestionar Inventario/i.test(b.textContent));
        if (!btnAncla || !btnAncla.parentNode) return;

        const btn = document.createElement("button");
        btn.id = "btn-fase2-odoo-reglas";
        btn.type = "button";
        btn.textContent = "⚡ Odoo & Reglas";
        btn.title = "Sincronización rápida Odoo y reglas automáticas de etiquetas";
        btn.style.cssText = "background:#1F2421; color:#B3D2B5; border:1px solid #435B34; border-radius:8px; padding:7px 12px; font-size:12px; font-weight:700; cursor:pointer; display:inline-flex; align-items:center; gap:5px; white-space:nowrap;";
        btn.addEventListener("click", abrirModalOdooReglas);

        btnAncla.parentNode.insertBefore(btn, btnAncla.nextSibling);
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", inyectarBotonOdooReglas);
    } else {
        inyectarBotonOdooReglas();
    }
    setTimeout(inyectarBotonOdooReglas, 400);
    setTimeout(inyectarBotonOdooReglas, 1200);
})();

