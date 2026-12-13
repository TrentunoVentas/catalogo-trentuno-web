// Gestor de Inventario Nativo Unificado: Rápido, Fluido y con Fallback Automático de Imágenes
const InventarioUI = {
  paginaActual: 1,
  itemsPorPagina: 10000,
  filtroChip: "Todos",
  imagenBlobPendiente: null,
  imagenNombrePendiente: null,
  recetaActual: [],
  seleccionados: new Set(),

  getBucketBaseUrl() {
    const url = (typeof SUPABASE_CONFIG !== "undefined" && SUPABASE_CONFIG.URL) || "https://swexkkkysjfsitkregyw.supabase.co";
    const bucket = (typeof SUPABASE_CONFIG !== "undefined" && SUPABASE_CONFIG.BUCKET_IMAGENES) || "IMAGENES";
    return `${url}/storage/v1/object/public/${bucket}`;
  },

  construirCandidatosImagen(p) {
    const base = this.getBucketBaseUrl();
    const cod = String(p.codigo || "").trim();
    const raw = String(p.imagen || "").trim();
    const candidatos = [];

    if (raw) {
      if (/^https?:\/\//i.test(raw)) {
        candidatos.push(raw);
      } else {
        candidatos.push(`${base}/${encodeURIComponent(raw)}`);
        const sinExt = raw.replace(/\.[^/.]+$/, "");
        ["jpg", "webp", "png", "JPG", "WEBP"].forEach(ext => {
          const u = `${base}/${encodeURIComponent(`${sinExt}.${ext}`)}`;
          if (!candidatos.includes(u)) candidatos.push(u);
        });
      }
    }

    if (cod) {
      ["jpg", "webp", "png", "JPG", "WEBP"].forEach(ext => {
        const u = `${base}/${encodeURIComponent(`${cod}.${ext}`)}`;
        if (!candidatos.includes(u)) candidatos.push(u);
      });
    }
    return candidatos;
  },

  manejarErrorImagen(imgEl) {
    try {
      const lista = JSON.parse(imgEl.dataset.fallbacks || "[]");
      const idx = Number(imgEl.dataset.fbIdx || "0") + 1;
      if (idx < lista.length) {
        imgEl.dataset.fbIdx = String(idx);
        imgEl.src = lista[idx];
      } else {
        imgEl.classList.remove("img-thumb-loading");
        imgEl.outerHTML = `<div class="w-9 h-9 rounded border border-stone-200 bg-stone-100 text-[10px] font-bold text-stone-400 flex items-center justify-center select-none">N/A</div>`;
      }
    } catch (_) {
      imgEl.style.display = "none";
    }
  },

  filtrarProductos(productos) {
    const q = (document.getElementById("inv-buscar")?.value || "").trim().toLowerCase();
    return (productos || []).filter(p => {
      if (!p) return false;
      if (this.filtroChip === "Nuevo" && !p.nuevo) return false;
      if (this.filtroChip === "Reposicion" && !p.reposicion) return false;
      if (this.filtroChip === "PorLlegar" && !p.por_llegar) return false;
      if (this.filtroChip === "Ocultar" && !p.ocultar_stock) return false;
      if (this.filtroChip === "Compuesto" && !p.es_compuesto) return false;

      if (q) {
        const texto = `${p.codigo || ""} ${p.marca || ""} ${p.categoria || ""} ${p.subcategoria || ""} ${p.descripcion || ""}`.toLowerCase();
        if (!texto.includes(q)) return false;
      }
      return true;
    });
  },

  actualizarContadoresChips(productos) {
    const lista = productos || [];
    const map = [
      ["chip-todos", `Todos (${lista.length})`],
      ["chip-nuevo", `Nuevos (${lista.filter(p => p.nuevo).length})`],
      ["chip-reposicion", `Reposición (${lista.filter(p => p.reposicion).length})`],
      ["chip-llegar", `Por Llegar (${lista.filter(p => p.por_llegar).length})`],
      ["chip-ocultar", `Ocultos (${lista.filter(p => p.ocultar_stock).length})`],
      ["chip-compuesto", `Compuestos (${lista.filter(p => p.es_compuesto).length})`],
    ];
    map.forEach(([id, txt]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    });
  },

  asegurarColumnaCheckboxHeader() {
    const tabla = document.querySelector("#modal-inventario table");
    const tr = tabla?.querySelector("thead tr");
    if (!tr || tr.querySelector("#th-inv-check")) return;

    const th = document.createElement("th");
    th.id = "th-inv-check";
    th.className = "p-2.5 w-9 text-center";
    th.innerHTML = `<input type="checkbox" id="chk-inv-all" title="Seleccionar página" class="w-3.5 h-3.5 accent-[#B3D2B5] cursor-pointer">`;
    tr.insertBefore(th, tr.firstChild);

    th.querySelector("#chk-inv-all").addEventListener("change", (e) => {
      const marcar = e.target.checked;
      document.querySelectorAll("#inv-tbody input.chk-inv-row").forEach(chk => {
        chk.checked = marcar;
        const cod = chk.value;
        if (marcar) this.seleccionados.add(cod);
        else this.seleccionados.delete(cod);
        chk.closest("tr").style.backgroundColor = marcar ? "#ecfdf5" : "";
      });
      this.actualizarBarraSeleccion();
    });
  },

  renderizarTabla(productos) {
    const tbody = document.getElementById("inv-tbody");
    if (!tbody) return;

    this.asegurarColumnaCheckboxHeader();
    this.actualizarContadoresChips(productos);

    const filtrados = this.filtrarProductos(productos);
    const totalItems = filtrados.length;
    const totalPaginas = Math.max(1, Math.ceil(totalItems / this.itemsPorPagina));
    if (this.paginaActual > totalPaginas) this.paginaActual = totalPaginas;

    const inicio = (this.paginaActual - 1) * this.itemsPorPagina;
    const visibles = filtrados.slice(inicio, inicio + this.itemsPorPagina);

    const infoPag = document.getElementById("inv-paginacion-info");
    if (infoPag) {
      infoPag.textContent = `Mostrando todos (${totalItems} productos)`;
    }

    if (visibles.length === 0) {
      tbody.innerHTML = `<tr><td colspan="10" class="p-8 text-center text-xs text-stone-400">No se encontraron productos con ese filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = visibles.map(p => {
      const cod = String(p.codigo || "").trim();
      const codEsc = cod.replace(/"/g, "&quot;");
      const marcado = this.seleccionados.has(cod);
      const candidatos = this.construirCandidatosImagen(p);
      const fbJson = JSON.stringify(candidatos).replace(/"/g, "&quot;");

      const badges = [];
      if (p.nuevo) badges.push(`<button type="button" data-inline-tag="nuevo" data-codigo="${p.codigo}" data-val="1" title="Clic para quitar Nuevo" class="bg-[#BC5E58] text-white text-[10px] font-bold px-1.5 py-0.5 rounded cursor-pointer hover:opacity-80">NUEVO</button>`);
      if (p.reposicion) badges.push(`<button type="button" data-inline-tag="reposicion" data-codigo="${p.codigo}" data-val="1" title="Clic para quitar Reposición" class="bg-[#3D441E] text-white text-[10px] font-bold px-1.5 py-0.5 rounded cursor-pointer hover:opacity-80">REPOSICIÓN</button>`);
      if (p.por_llegar) badges.push(`<button type="button" data-inline-tag="por_llegar" data-codigo="${p.codigo}" data-val="1" title="Clic para quitar Por Llegar" class="bg-amber-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded cursor-pointer hover:opacity-80">POR LLEGAR</button>`);
      if (p.ocultar_stock) badges.push(`<button type="button" data-inline-tag="ocultar_stock" data-codigo="${p.codigo}" data-val="1" title="Clic para mostrar producto" class="bg-stone-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded cursor-pointer hover:opacity-80">OCULTO</button>`);

      const stockTotal = Number(p.almacen_mcbo || 0) + Number(p.almacen_ccs || 0) + Number(p.almacen_gua || 0);

      return `
        <tr class="border-b border-stone-200 text-xs ${marcado ? "bg-emerald-50/70" : "bg-white"}">
          <td class="p-2 text-center">
            <input type="checkbox" class="chk-inv-row w-3.5 h-3.5 accent-[#3D441E] cursor-pointer" value="${codEsc}" ${marcado ? "checked" : ""}>
          </td>
          <td class="p-2">
            <img src="${candidatos[0] || ""}"
                 loading="lazy"
                 decoding="async"
                 data-fb-idx="0"
                 data-fallbacks="${fbJson}"
                 onload="this.classList.remove('img-thumb-loading')"
                 onerror="InventarioUI.manejarErrorImagen(this)"
                 class="w-9 h-9 object-contain rounded border border-stone-200 bg-white img-thumb-loading">
          </td>
          <td class="p-2 font-mono font-bold text-[#3D3935] whitespace-nowrap">${cod}</td>
          <td class="p-2 font-semibold text-stone-700">${String(p.marca || "").replace(/\.[^/.]+$/, "")}</td>
          <td class="p-2 text-stone-600">${p.categoria || ""}</td>
          <td class="p-2 text-stone-500">${p.subcategoria || ""}</td>
          <td class="p-2"><div class="flex flex-wrap gap-1">${badges.join("")}</div></td>
          <td class="p-2 text-stone-600 max-w-xs truncate" title="${String(p.descripcion || "").replace(/"/g, "&quot;")}">
            ${String(p.descripcion || "").replace(/\s+/g, " ")}
          </td>
          <td class="p-2 font-bold text-[#3D441E] whitespace-nowrap">
            $${Number(p.general || 0).toFixed(2)}
            <span class="block text-[10px] font-normal text-stone-400">Stock: ${stockTotal}</span>
          </td>
          <td class="p-2 text-right whitespace-nowrap">
            <button type="button" data-action="editar" data-codigo="${codEsc}"
              class="bg-[#3D441E] hover:bg-[#2c3215] text-white px-2.5 py-1 rounded text-[11px] font-semibold inline-flex items-center gap-1 mr-1">
              ✏️ Editar
            </button>
            <button type="button" data-action="duplicar" data-codigo="${codEsc}"
              title="Duplicar producto"
              class="bg-stone-200 hover:bg-stone-300 text-stone-700 px-2 py-1 rounded text-[11px] font-semibold">
              📋
            </button>
          </td>
        </tr>
      `;
    }).join("");

    // Delegación limpia de eventos (0 problemas de filas clonadas)
    tbody.onclick = (e) => {
      const btn = e.target.closest("button[data-action]");
      if (btn) {
        const cod = btn.dataset.codigo;
        const esDup = btn.dataset.action === "duplicar";
        if (typeof App !== "undefined") App.abrirModalProducto(cod, esDup);
        return;
      }
      const chk = e.target.closest("input.chk-inv-row");
      if (chk) {
        const cod = chk.value;
        if (chk.checked) this.seleccionados.add(cod);
        else this.seleccionados.delete(cod);
        chk.closest("tr").style.backgroundColor = chk.checked ? "#ecfdf5" : "";
        this.actualizarBarraSeleccion();
      }
    };

    this.actualizarBarraSeleccion();
  },

  actualizarBarraSeleccion() {
    let barra = document.getElementById("barra-masiva-nativa");
    if (!barra) {
      barra = document.createElement("div");
      barra.id = "barra-masiva-nativa";
      barra.className = "hidden fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-[#1F2421] text-white px-5 py-3 rounded-xl shadow-2xl border border-[#435B34] flex flex-wrap items-center gap-3 text-xs";
      barra.innerHTML = `
        <span id="bm-contador" class="bg-[#3D441E] px-2.5 py-1 rounded-full font-bold">0 seleccionados</span>
        <button type="button" data-tag="nuevo" data-val="1" class="bg-[#BC5E58] hover:opacity-90 px-2.5 py-1.5 rounded font-bold">+ Nuevo</button>
        <button type="button" data-tag="reposicion" data-val="1" class="bg-[#435B34] hover:opacity-90 px-2.5 py-1.5 rounded font-bold">+ Reposición</button>
        <button type="button" data-tag="por_llegar" data-val="1" class="bg-amber-600 hover:opacity-90 px-2.5 py-1.5 rounded font-bold">+ Por Llegar</button>
        <button type="button" data-tag="ocultar_stock" data-val="1" class="bg-stone-800 border border-stone-500 hover:bg-stone-700 px-2.5 py-1.5 rounded font-bold">👁️‍🗨️ + Ocultar</button>
        <button type="button" data-tag="ocultar_stock" data-val="1" class="bg-stone-800 border border-stone-500 hover:bg-stone-700 px-2.5 py-1.5 rounded font-bold">👁️‍🗨️ + Ocultar</button>
        <button type="button" data-tag="limpiar_tags" class="bg-stone-600 hover:bg-stone-500 px-2.5 py-1.5 rounded font-semibold">Quitar Etiquetas</button>
        <button type="button" id="bm-cancelar" class="text-stone-300 hover:text-white ml-2 font-bold">✕</button>
      `;
      document.body.appendChild(barra);

      barra.querySelector("#bm-cancelar").onclick = () => {
        this.seleccionados.clear();
        if (typeof App !== "undefined") this.renderizarTabla(App.productos);
      };

      barra.querySelectorAll("button[data-tag]").forEach(b => {
        b.onclick = async () => {
          const codigos = Array.from(this.seleccionados);
          if (!codigos.length) return;
          const tag = b.dataset.tag;
          const patch = tag === "limpiar_tags"
            ? { nuevo: false, reposicion: false, por_llegar: false, ocultar_stock: false }
            : { [tag]: true };

          b.disabled = true;
          try {
            const lotes = [];
            for (let i = 0; i < codigos.length; i += 40) {
              lotes.push(codigos.slice(i, i + 40));
            }
            const sb = (typeof SupabaseService !== "undefined" && (SupabaseService.db || SupabaseService.client)) || window.supabaseClient || window._supabase;
            for (const grupo of lotes) {
              if (sb && typeof sb.from === "function") {
                const { error } = await sb
                  .from("productos")
                  .update(patch)
                  .in("codigo", grupo);
                if (error) throw error;
              } else {
                const filtroIn = `(${grupo.map(c => `"${String(c).replace(/"/g, '\\"')}"`).join(",")})`;
                const res = await fetch(`${SUPABASE_CONFIG.URL}/rest/v1/productos?codigo=in.${encodeURIComponent(filtroIn)}`, {
                  method: "PATCH",
                  headers: {
                    "apikey": SUPABASE_CONFIG.ANON_KEY,
                    "Authorization": `Bearer ${SUPABASE_CONFIG.ANON_KEY}`,
                    "Content-Type": "application/json",
                    "Prefer": "return=minimal"
                  },
                  body: JSON.stringify(patch)
                });
                if (!res.ok) throw new Error(await res.text());
              }
            }
            this.seleccionados.clear();
            if (typeof App !== "undefined") {
              await App.cargarDatosNube();
              this.renderizarTabla(App.productos);
            }
          } catch (err) {
            alert("Error aplicando etiquetas: " + err.message);
          } finally {
            b.disabled = false;
          }
        };
      });
    }

    if (this.seleccionados.size === 0) {
      barra.classList.add("hidden");
    } else {
      barra.classList.remove("hidden");
      barra.querySelector("#bm-contador").textContent = `${this.seleccionados.size} seleccionado(s)`;
    }
  },

  renderizarTablaReceta() {
    const tbody = document.getElementById("receta-tbody");
    if (!tbody) return;
    tbody.innerHTML = this.recetaActual.map((r, idx) => `
      <tr class="border-b text-xs">
        <td class="p-1.5 font-mono font-bold">${r.codigo}</td>
        <td class="p-1.5">Cant: ${r.cantidad}</td>
        <td class="p-1.5 text-right">
          <button type="button" onclick="InventarioUI.recetaActual.splice(${idx},1); InventarioUI.renderizarTablaReceta();" class="text-red-600 font-bold px-2">✕</button>
        </td>
      </tr>
    `).join("");
  }
};




