// Inicializar cliente Supabase (usando el CDN cargado en index.html)
const db = supabase.createClient(SUPABASE_CONFIG.URL, SUPABASE_CONFIG.ANON_KEY);

const SupabaseService = {
    // Obtener URL pública de una imagen en Storage
    getImageUrl(nombreArchivo) {
        if (!nombreArchivo) return "";
        if (nombreArchivo.startsWith("http")) return nombreArchivo;
        const { data } = db.storage
            .from(SUPABASE_CONFIG.BUCKET_IMAGENES)
            .getPublicUrl(nombreArchivo);
        return data.publicUrl;
    },

    // Subir imagen (Archivo o Blob del portapapeles)
    async subirImagen(fileOrBlob, nombreDestino) {
        const { data, error } = await db.storage
            .from(SUPABASE_CONFIG.BUCKET_IMAGENES)
            .upload(nombreDestino, fileOrBlob, {
                cacheControl: '3600',
                upsert: true
            });
        if (error) throw error;
        return nombreDestino;
    },

    // Cargar todos los productos
    async obtenerProductos() {
        const { data, error } = await db
            .from('productos')
            .select('*')
            .order('categoria', { ascending: true })
            .order('subcategoria', { ascending: true })
            .order('codigo', { ascending: true });
        if (error) throw error;
        return data || [];
    },

    // Guardar o actualizar un producto
    async guardarProducto(producto) {
        const { data, error } = await db
            .from('productos')
            .upsert(producto, { onConflict: 'codigo' })
            .select();
        if (error) throw error;
        return data;
    },

    // Carga masiva desde Excel (Upsert en lotes de 200 para máxima velocidad)
    async importarLoteProductos(listaProductos) {
        const batchSize = 200;
        for (let i = 0; i < listaProductos.length; i += batchSize) {
            const lote = listaProductos.slice(i, i + batchSize);
            const { error } = await db
                .from('productos')
                .upsert(lote, { onConflict: 'codigo' });
            if (error) throw error;
        }
    },

    // Obtener marcas y categorías
    async obtenerConfiguracion() {
        const { data, error } = await db
            .from('configuracion')
            .select('*');
        if (error) throw error;
        
        const config = { marcas: [], categorias: {} };
        (data || []).forEach(row => {
            if (row.clave === 'marcas') config.marcas = row.datos || [];
            if (row.clave === 'categorias') config.categorias = row.datos || {};
        });
        return config;
    },

    // Guardar marcas o categorías
    async guardarConfiguracion(clave, datos) {
        const { error } = await db
            .from('configuracion')
            .upsert({ clave, datos }, { onConflict: 'clave' });
        if (error) throw error;
    }
};
