// Resolutor automático de logotipos de marcas para Vista Previa y PDF
window.BrandLogos = {
  mapaUrls: new Map(),
  cargado: false,

  async cargarLogos() {
    if (this.cargado && this.mapaUrls.size > 0) return this.mapaUrls;
    const base = SUPABASE_CONFIG.URL.replace(/\/+$/, "");
    const headers = {
      "apikey": SUPABASE_CONFIG.ANON_KEY,
      "Authorization": `Bearer ${SUPABASE_CONFIG.ANON_KEY}`,
      "Content-Type": "application/json"
    };

    // Revisar tanto el bucket MARCAS como IMAGENES por si los logos están en cualquiera de los dos
    for (const bucket of ["MARCAS", "IMAGENES"]) {
      try {
        const res = await fetch(`${base}/storage/v1/object/list/${bucket}`, {
          method: "POST",
          headers,
          body: JSON.stringify({ prefix: "", limit: 1000, offset: 0 })
        });
        if (!res.ok) continue;
        const files = await res.json();
        if (!Array.isArray(files)) continue;

        for (const f of files) {
          if (!f || !f.name || !f.id) continue;
          const sinExt = f.name.replace(/\.[^/.]+$/, "").trim().toUpperCase();
          if (!sinExt) continue;
          const urlPublica = `${base}/storage/v1/object/public/${bucket}/${encodeURIComponent(f.name)}`;
          // Dar prioridad al bucket MARCAS si existe en ambos
          if (!this.mapaUrls.has(sinExt) || bucket === "MARCAS") {
            this.mapaUrls.set(sinExt, urlPublica);
          }
        }
      } catch {
        // Ignorar si un bucket no existe
      }
    }

    this.cargado = true;
    return this.mapaUrls;
  },

  obtenerUrlMarca(nombreMarca) {
    const clave = String(nombreMarca || "").trim().replace(/\.(jpe?g|png|webp|svg)$/i, "").toUpperCase();
    if (!clave) return "";
    return this.mapaUrls.get(clave) || "";
  },

  aplicarLogosEnVistaPrevia() {
    if (!this.mapaUrls.size) return;
    // Buscar las celdas de la primera columna (Marca) en las filas de la vista previa
    const filas = document.querySelectorAll("table tbody tr");
    filas.forEach(tr => {
      const primeraCelda = tr.querySelector("td:first-child");
      if (!primeraCelda || primeraCelda.querySelector("img")) return;

      const textoMarca = (primeraCelda.textContent || "").trim().toUpperCase();
      if (!textoMarca || textoMarca.length > 25) return;

      const urlLogo = this.obtenerUrlMarca(textoMarca);
      if (urlLogo) {
        primeraCelda.innerHTML = `
          <div class="flex flex-col items-center justify-center gap-0.5">
            <img src="${urlLogo}" alt="${textoMarca}" class="max-h-7 max-w-[78px] object-contain mx-auto"
              onerror="this.parentElement.innerHTML='<span class=\\'font-bold text-xs\\'>${textoMarca}</span>'">
          </div>
        `;
      }
    });
  },

  iniciar() {
    this.cargarLogos().then(() => {
      this.aplicarLogosEnVistaPrevia();
    });

    // Re-aplicar cada vez que cambie la vista previa (paginación o filtros)
    setInterval(() => {
      if (this.mapaUrls.size > 0) this.aplicarLogosEnVistaPrevia();
    }, 450);
  }
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => window.BrandLogos.iniciar());
} else {
  window.BrandLogos.iniciar();
}
