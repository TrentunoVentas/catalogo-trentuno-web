// Gestión de interfaz de inventario, modales de producto, kits, marcas y categorías
const InventarioUI = {
    filtroChip: "Todos",
    paginaActual: 1,
    porPagina: 50,
    recetaActual: [],
    imagenBlobPendiente: null,
    imagenNombrePendiente: null,

    renderizarTabla(productos) {
        const busqueda = (document.getElementById("inv-buscar").value || "").toLowerCase();
        
        // Contadores de chips
        document.getElementById("chip-todos").textContent = `Todos (${productos.length})`;
        document.getElementById("chip-nuevo").textContent = `Nuevos (${productos.filter(p => p.nuevo).length})`;
        document.getElementById("chip-reposicion").textContent = `Reposición (${productos.filter(p => p.reposicion).length})`;
        document.getElementById("chip-llegar").textContent = `Por Llegar (${productos.filter(p => p.por_llegar).length})`;
        document.getElementById("chip-ocultar").textContent = `Ocultos (${productos.filter(p => p.ocultar_stock).length})`;
        document.getElementById("chip-compuesto").textContent = `Compuestos (${productos.filter(p => p.es_compuesto).length})`;

        const filtrados = productos.filter(p => {
            if (this.filtroChip === "Nuevo" && !p.nuevo) return false;
            if (this.filtroChip === "Reposicion" && !p.reposicion) return false;
            if (this.filtroChip === "PorLlegar" && !p.por_llegar) return false;
            if (this.filtroChip === "Ocultar" && !p.ocultar_stock) return false;
            if (this.filtroChip === "Compuesto" && !p.es_compuesto) return false;

            const texto = `${p.codigo} ${p.marca} ${p.categoria} ${p.subcategoria} ${p.descripcion}`.toLowerCase();
            return texto.includes(busqueda);
        });

        const maxPag = Math.max(1, Math.ceil(filtrados.length / this.porPagina));
        if (this.paginaActual > maxPag) this.paginaActual = maxPag;

        const inicio = (this.paginaActual - 1) * this.porPagina;
        const paginaItems = filtrados.slice(inicio, inicio + this.porPagina);

        const tbody = document.getElementById("inv-tbody");
        tbody.innerHTML = paginaItems.map(p => {
            const tags = [];
            if (p.nuevo) tags.push('<span class="bg-[#BC5E58] text-white text-[10px] px-2 py-0.5 rounded font-semibold tracking-wide">NUEVO</span>');
            if (p.reposicion) tags.push('<span class="bg-[#B3D2B5] text-[#3D441E] text-[10px] px-2 py-0.5 rounded font-semibold tracking-wide">REPOSICIÓN</span>');
            if (p.por_llegar) tags.push('<span class="bg-[#F1C1AA] text-[#3D3935] text-[10px] px-2 py-0.5 rounded font-semibold tracking-wide">POR LLEGAR</span>');
            if (p.ocultar_stock) tags.push('<span class="bg-[#3D3935] text-white text-[10px] px-2 py-0.5 rounded font-semibold tracking-wide">OCULTO</span>');
            if (p.es_compuesto) tags.push('<span class="border border-[#3D441E] text-[#3D441E] text-[10px] px-2 py-0.5 rounded font-semibold tracking-wide">KIT</span>');

            const imgUrl = SupabaseService.getImageUrl(p.imagen || `${p.codigo}.jpg`);

            return `
            <tr class="border-b border-stone-200 hover:bg-stone-100/70 transition">
                <td class="p-2.5">
                    <img src="${imgUrl}" class="w-10 h-10 object-contain rounded border border-stone-200 bg-white" onerror="this.src='https://placehold.co/40x40/f6f6f4/3D3935?text=N/A'">
                </td>
                <td class="p-2.5 font-mono font-bold text-[#3D3935] text-xs">${p.codigo}</td>
                <td class="p-2.5 text-stone-600 text-xs">${p.marca || '-'}</td>
                <td class="p-2.5 text-stone-700 text-xs font-medium">${p.categoria || '-'}</td>
                <td class="p-2.5 text-stone-500 text-xs">${p.subcategoria || '-'}</td>
                <td class="p-2.5"><div class="flex flex-wrap gap-1">${tags.join('')}</div></td>
                <td class="p-2.5 text-stone-700 text-xs max-w-md truncate" title="${p.descripcion || ''}">${p.descripcion || ''}</td>
                <td class="p-2.5 font-bold text-[#3D441E] text-xs">$${Number(p.general || 0).toFixed(2)}</td>
                <td class="p-2.5 text-right whitespace-nowrap space-x-1">
                    <button onclick="App.abrirModalProducto('${p.codigo}', false)" class="inline-flex items-center gap-1 bg-[#3D441E] hover:bg-[#2d3316] text-white px-2.5 py-1 rounded text-xs transition" title="Editar">
                        <i data-lucide="pencil" class="w-3 h-3"></i> Editar
                    </button>
                    <button onclick="App.abrirModalProducto('${p.codigo}', true)" class="inline-flex items-center gap-1 bg-stone-200 hover:bg-stone-300 text-[#3D3935] px-2.5 py-1 rounded text-xs transition" title="Duplicar">
                        <i data-lucide="copy" class="w-3 h-3"></i>
                    </button>
                </td>
            </tr>`;
        }).join("");

        document.getElementById("inv-paginacion-info").textContent = `Pág. ${this.paginaActual} de ${maxPag} (${filtrados.length} productos)`;
        if (window.lucide) lucide.createIcons();
    },

    renderizarTablaReceta() {
        const tbody = document.getElementById("receta-tbody");
        tbody.innerHTML = this.recetaActual.map((item, idx) => `
            <tr class="border-b border-stone-200">
                <td class="p-1.5 font-mono text-xs text-[#3D3935]">${item.codigo}</td>
                <td class="p-1.5 text-center text-xs font-bold">${item.cantidad}</td>
                <td class="p-1.5 text-right">
                    <button type="button" onclick="InventarioUI.quitarComponente(${idx})" class="text-[#BC5E58] hover:text-red-800 text-xs font-bold px-1">✕</button>
                </td>
            </tr>
        `).join("");
    },

    quitarComponente(idx) {
        this.recetaActual.splice(idx, 1);
        this.renderizarTablaReceta();
    }
};
