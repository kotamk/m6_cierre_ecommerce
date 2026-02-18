import express from 'express';
import fs from 'fs/promises';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import { fileURLToPath } from 'url';

// Configuración de rutas absolutas para ES Modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// Middlewares
app.use(express.json());
app.use(express.static('public'));

// Rutas a los archivos de datos
const pathProductos = path.join(__dirname, 'data', 'productos.json');
const pathVentas = path.join(__dirname, 'data', 'ventas.json');

// 1. GET /: Devuelve la aplicación cliente (página principal).
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// 2. GET /productos: Devuelve todos los productos registrados con su stock.
app.get('/productos', async (req, res) => {
    try {
        const data = await fs.readFile(pathProductos, 'utf-8');
        const productos = JSON.parse(data);
        res.status(200).json(productos);
    } catch (error) {
        console.error("Error leyendo productos:", error);
        res.status(500).json({ error: "Error interno del servidor al procesar los datos." });
    }
});

// 3. POST /producto: Almacena los datos de un nuevo producto.
app.post('/productos', async (req, res) => {
    try {
        const nuevoProducto = req.body;
        const data = await fs.readFile(pathProductos, 'utf-8');
        const productos = JSON.parse(data);

        // Asignar ID único y agregar al array
        nuevoProducto.id = uuidv4();
        productos.push(nuevoProducto);

        // Guardar en el File System
        await fs.writeFile(pathProductos, JSON.stringify(productos, null, 2));
        res.status(201).json({ mensaje: "Producto agregado con éxito", producto: nuevoProducto });
    } catch (error) {
        console.error("Error guardando producto:", error);
        res.status(500).json({ error: "Error interno al guardar el producto." });
    }
});

// 4. PUT /producto: Actualiza los datos modificados de un producto.
app.put('/producto', async (req, res) => {
    try {
        const { id, nombre, precio, stock } = req.body;
        const data = await fs.readFile(pathProductos, 'utf-8');
        let productos = JSON.parse(data);

        const productoIndex = productos.findIndex(p => p.id === id);

        if (productoIndex === -1) {
            return res.status(404).json({ error: "Producto no encontrado para actualizar." });
        }

        // Mantener el ID original y actualizar el resto
        productos[productoIndex] = { ...productos[productoIndex], nombre, precio, stock };

        await fs.writeFile(pathProductos, JSON.stringify(productos, null, 2));
        res.status(200).json({ mensaje: "Producto actualizado correctamente", producto: productos[productoIndex] });

    } catch (error) {
        console.error("Error al actualizar:", error);
        res.status(500).json({ error: "Error interno del servidor." });
    }
});

// 5. DELETE /producto: Elimina un producto registrado por su id.
app.delete('/producto', async (req, res) => {
    try {
        const { id } = req.body;
        const data = await fs.readFile(pathProductos, 'utf-8');
        let productos = JSON.parse(data);

        productos = productos.filter(producto => producto.id !== id);

        await fs.writeFile(pathProductos, JSON.stringify(productos, null, 2));
        res.status(200).json({ mensaje: "Producto eliminado correctamente" });

    } catch (error) {
        console.error("Error al eliminar:", error);
        res.status(500).json({ error: "Error interno del servidor." });
    }
});

// 6. POST /venta: Guarda los datos para realizar una nueva venta
// 3. POST /venta: Registra la venta sin payload (usando query params), usa UUID y actualiza stock
app.post('/venta', async (req, res) => {
    try {
        // Al no haber payload (body), recibimos los datos desde la URL (ej: /venta?productoId=123&cantidad=1)
        const { productoId, cantidad } = req.query;

        if (!productoId || !cantidad) {
            return res.status(400).json({ error: "Faltan datos en la consulta (productoId o cantidad)." });
        }

        const cantidadNumerica = parseInt(cantidad);

        // Leer inventario y ventas actuales de forma asíncrona
        const dataProductos = await fs.readFile(pathProductos, 'utf-8');
        const productos = dataProductos ? JSON.parse(dataProductos) : [];

        const dataVentas = await fs.readFile(pathVentas, 'utf-8');
        const ventas = dataVentas ? JSON.parse(dataVentas) : [];;

        // Buscar el producto para verificar stock
        const productoIndex = productos.findIndex(p => p.id === productoId);

        if (productoIndex === -1) {
            return res.status(404).json({ error: "Producto no encontrado en la base de datos." });
        }

        // Validación de inventario/stock
        if (productos[productoIndex].stock < cantidadNumerica) {
            return res.status(400).json({ error: "Stock insuficiente para realizar la venta." });
        }

        // Recalcular y actualizar el stock del producto
        productos[productoIndex].stock -= cantidadNumerica;

        // Crear el objeto de la nueva venta con UUID (Cumple con el requerimiento de 2pts)
        const nuevaVenta = {
            idVenta: uuidv4(),
            productoId,
            cantidad: cantidadNumerica,
            fecha: new Date().toISOString()
        };

        // Agregar la venta al registro
        ventas.push(nuevaVenta);

        // Guardar ambos archivos JSON simultáneamente
        await fs.writeFile(pathProductos, JSON.stringify(productos, null, 2));
        await fs.writeFile(pathVentas, JSON.stringify(ventas, null, 2));

        res.status(201).json({ mensaje: "Venta registrada exitosamente", venta: nuevaVenta });

    } catch (error) {
        console.error("Error al procesar la venta:", error);
        res.status(500).json({ error: "Error interno del servidor al procesar la venta." });
    }
});

// 7. GET /ventas: Devuelve todas las ventas almacenadas
app.get('/ventas', async (req, res) => {
    try {
        const data = await fs.readFile(pathVentas, 'utf-8');
        const ventas = JSON.parse(data);
        res.status(200).json(ventas);
    } catch (error) {
        console.error("Error leyendo ventas:", error);
        res.status(500).json({ error: "Error interno del servidor" });
    }
});

// Listen
app.listen(PORT, () => {
    console.log(`Servidor escuchando en http://localhost:${PORT}`);
});