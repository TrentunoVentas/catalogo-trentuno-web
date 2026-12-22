// Garantiza que Generar Catálogo PDF respete los checkboxes Solo Nuevos / Solo Reposición / Solo Por Llegar
(function () {
  function leerCheckboxesEtiquetas() {
    const cbs = Array.from(document.querySelectorAll("input[type='checkbox']"));
    const soloNuevos = Boolean(cbs.find(c => /Solo Nuevos/i.test(c.parentElement?.textContent || ""))?.checked);
    const soloRep = Boolean(cbs.find(c => /Solo Reposici/i.test(c.parentElement?.textContent || ""))?.checked);
    const soloPorLlegar = Boolean(cbs.find(c => /Solo Por Llegar/i.test(c.parentElement?.textContent || ""))?.checked);
    return { soloNuevos, soloRep, soloPorLlegar };
  }

  function filtrarListaPorEtiquetas(lista) {
    const { soloNuevos, soloRep, soloPorLlegar } = leerCheckboxesEtiquetas();
    if (!soloNuevos && !soloRep && !soloPorLlegar) return lista;

    return lista.filter(p => {
      if (soloNuevos && p.nuevo) return true;
      if (soloRep && p.reposicion) return true;
      if (soloPorLlegar && p.por_llegar) return true;
      return false;
    });
  }

  // Interceptar el clic en "Generar Catálogo PDF" en fase capture para filtrar App.productos temporalmente durante la exportación
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn || !/Generar Cat[áa]logo PDF/i.test(btn.textContent || "")) return;

    const { soloNuevos, soloRep, soloPorLlegar } = leerCheckboxesEtiquetas();
    if (!soloNuevos && !soloRep && !soloPorLlegar) return;
    if (typeof App === "undefined" || !Array.isArray(App.productos)) return;

    const respaldo = App.productos;
    App.productos = filtrarListaPorEtiquetas(respaldo);

    // Restaurar la lista completa justo después de que el generador PDF termine de leer App.productos
    setTimeout(() => {
      App.productos = respaldo;
    }, 2500);
  }, true);
})();
