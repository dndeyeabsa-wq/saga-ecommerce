// src/api/server.js - VERSION CORRIGÉE (Routes dans le bon ordre)

const express = require('express');
const colors = require('colors');
const cors = require('cors');
const InMemoryDB = require('../database/InMemoryDB');
const OrderService = require('../services/OrderService');
const PaymentService = require('../services/PaymentService');
const InventoryService = require('../services/InventoryService');
const ShippingService = require('../services/ShippingService');
const NotificationService = require('../services/NotificationService');
const OrderSagaOrchestrator = require('../orchestrator/OrderSagaOrchestrator');
const eventBus = require('../events/EventBus');
const logger = require('../utils/logger');



const app = express();
app.use(cors({ origin: 'http://localhost:3001' })); // 👈 AUTORISE REACT
app.options('*', cors()); // Pour les requêtes OPTIONS (preflight)
app.use(express.json());

// ============================================
// INITIALISATION
// ============================================

// Initialisation de la base de données
const database = new InMemoryDB();

// Initialisation des services
const services = {
    orderService: new OrderService(database),
    paymentService: new PaymentService(database),
    inventoryService: new InventoryService(database),
    shippingService: new ShippingService(database),
    notificationService: new NotificationService(database)
};

// Initialisation de l'orchestrateur Saga
const sagaOrchestrator = new OrderSagaOrchestrator(services);

// ============================================
// MIDDLEWARE DE LOGGING
// ============================================
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} 📍 ${req.method} ${req.path}`.gray);
    next();
});

// ============================================
// ROUTES API - ORDRE IMPORTANT !
// ============================================

/**
 * GET / - Welcome
 */
app.get('/', (req, res) => {
    res.json({
        name: 'Saga Orchestrator E-Commerce API',
        version: '1.0.0',
        status: 'running',
        endpoints: {
            orders: {
                create: 'POST /orders',
                list: 'GET /orders',
                detail: 'GET /orders/:id'
            },
            sagas: {
                list: 'GET /sagas',
                state: 'GET /sagas/:id',
                stats: 'GET /sagas/stats',
                retry: 'POST /sagas/:id/retry'
            },
            products: {
                list: 'GET /products',
                detail: 'GET /products/:id'
            },
            events: 'GET /events',
            database: {
                stats: 'GET /database/stats',
                reset: 'POST /database/reset'
            },
            health: 'GET /health'
        }
    });
});

/**
 * GET /health - Health check
 */
app.get('/health', (req, res) => {
    res.json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        database: database.getStats()
    });
});

// ============================================
// ROUTES PRODUITS
// ============================================

/**
 * GET /products - Liste des produits
 */
app.get('/products', async (req, res) => {
    try {
        console.log('📋 GET /products called'.cyan);
        const products = await database.getAll('products');
        console.log(`✅ Found ${products.length} products`.green);
        res.json(products || []);
    } catch (error) {
        console.error('❌ Error fetching products:'.red, error.message);
        const defaultProducts = [
            { id: 'PROD-001', name: 'Laptop Dell XPS', price: 850000, stock: 10 },
            { id: 'PROD-002', name: 'iPhone 14 Pro', price: 750000, stock: 15 },
            { id: 'PROD-003', name: 'Samsung Galaxy S23', price: 650000, stock: 20 },
            { id: 'PROD-004', name: 'MacBook Air M2', price: 1200000, stock: 8 },
            { id: 'PROD-005', name: 'iPad Pro', price: 550000, stock: 12 },
            { id: 'PROD-006', name: 'AirPods Pro', price: 85000, stock: 50 },
            { id: 'PROD-007', name: 'Sony WH-1000XM5', price: 120000, stock: 25 },
            { id: 'PROD-008', name: 'Apple Watch Series 9', price: 280000, stock: 18 }
        ];
        res.json(defaultProducts);
    }
});

/**
 * GET /products/:productId - Détails d'un produit
 */
app.get('/products/:productId', async (req, res) => {
    try {
        const productId = req.params.productId;
        const product = await services.inventoryService.getProduct(productId);

        if (!product) {
            return res.status(404).json({ error: 'Product not found' });
        }

        res.json(product);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ============================================
// ROUTES COMMANDES
// ============================================

/**
 * POST /orders - Créer une nouvelle commande
 */
app.post('/orders', async (req, res) => {
    try {
        const orderData = req.body;

        if (!orderData.customerId || !orderData.items || !orderData.totalAmount) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields',
                required: ['customerId', 'items', 'totalAmount']
            });
        }

        logger.info('📥 New order request', {
            customerId: orderData.customerId,
            items: orderData.items.length,
            amount: orderData.totalAmount
        });

        const result = await sagaOrchestrator.startSaga(orderData);
        res.status(result.success ? 201 : 400).json(result);

    } catch (error) {
        logger.error('Error creating order:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * GET /orders - Liste des commandes
 */
app.get('/orders', async (req, res) => {
    try {
        const orders = await services.orderService.getAllOrders(req.query);
        res.json(orders);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /orders/:orderId - Détails d'une commande
 */
app.get('/orders/:orderId', async (req, res) => {
    try {
        const orderId = parseInt(req.params.orderId);
        const order = await services.orderService.getOrder(orderId);

        if (!order) {
            return res.status(404).json({ error: 'Order not found' });
        }

        res.json(order);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ============================================
// ROUTES SAGAS - ORDRE CRITIQUE !
// ============================================

/**
 * [1] GET /sagas/stats - Statistiques des sagas
 * ⚠️ DOIT ÊTRE AVANT /sagas/:sagaId
 */
app.get('/sagas/stats', (req, res) => {
    console.log('📊 GET /sagas/stats called'.cyan);
    try {
        const stats = sagaOrchestrator.getStatistics();
        console.log('✅ Stats retrieved'.green);
        res.json(stats);
    } catch (error) {
        console.error('❌ Error in /sagas/stats:', error);
        res.status(500).json({
            error: 'Failed to get saga statistics',
            message: error.message
        });
    }
});

/**
 * [2] GET /sagas - Liste des sagas
 */
app.get('/sagas', (req, res) => {
    try {
        const { status } = req.query;

        if (status) {
            const active = sagaOrchestrator.getActiveSagas()
                .filter(s => s.status === status);
            const completed = sagaOrchestrator.getCompletedSagas()
                .filter(s => s.status === status);
            const failed = sagaOrchestrator.getFailedSagas()
                .filter(s => s.status === status);

            return res.json([...active, ...completed, ...failed]);
        }

        res.json({
            active: sagaOrchestrator.getActiveSagas(),
            completed: sagaOrchestrator.getCompletedSagas(),
            failed: sagaOrchestrator.getFailedSagas()
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * [3] GET /sagas/:sagaId - État d'une saga
 * ⚠️ DOIT ÊTRE APRÈS /sagas/stats
 */
app.get('/sagas/:sagaId', (req, res) => {
    try {
        const { sagaId } = req.params;
        console.log(`🔍 GET /sagas/${sagaId} called`.cyan);

        const sagaState = sagaOrchestrator.getSagaState(sagaId);

        if (!sagaState) {
            return res.status(404).json({ error: 'Saga not found' });
        }

        res.json(sagaState.getSummary());
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /sagas/:sagaId/retry - Réessayer une saga
 */
app.post('/sagas/:sagaId/retry', async (req, res) => {
    try {
        const { sagaId } = req.params;
        const result = await sagaOrchestrator.retrySaga(sagaId);
        res.json(result);
    } catch (error) {
        res.status(404).json({
            success: false,
            error: error.message
        });
    }
});

// ============================================
// ROUTES SYSTÈME
// ============================================

/**
 * GET /events - Historique des événements
 */
app.get('/events', (req, res) => {
    try {
        const history = eventBus.getEventHistory(req.query);
        res.json({
            total: history.length,
            events: history
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /database/stats - Statistiques DB
 */
app.get('/database/stats', (req, res) => {
    try {
        const stats = database.getStats();
        res.json(stats);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /database/reset - Réinitialiser DB
 */
app.post('/database/reset', async (req, res) => {
    try {
        await database.reset();
        eventBus.clearHistory();

        res.json({
            success: true,
            message: 'Database reset successfully',
            stats: database.getStats()
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// ============================================
// MIDDLEWARE 404
// ============================================
app.use((req, res) => {
    res.status(404).json({
        error: 'Route not found',
        method: req.method,
        path: req.path
    });
});

// ============================================
// MIDDLEWARE ERREURS
// ============================================
app.use((err, req, res, next) => {
    console.error('❌ Unhandled error:'.red, err.message);
    console.error(err.stack);

    res.status(500).json({
        error: 'Internal server error',
        message: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
});

// ============================================
// DÉMARRAGE DU SERVEUR
// ============================================

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
    console.log(colors.green(`
╔══════════════════════════════════════════════════════════╗
║                                                          ║
║         🚀 SAGA ORCHESTRATOR E-COMMERCE API 🚀          ║
║                                                          ║
║  Server running on: http://localhost:${PORT}              ║
║  Environment: ${process.env.NODE_ENV || 'development'}                     ║
║  Node version: ${process.version}                       ║
║                                                          ║
║  ✅ ROUTES CORRIGÉES:                                   ║
║     • /sagas/stats  (AVANT /sagas/:id)                 ║
║     • /sagas        (Liste des sagas)                  ║
║     • /sagas/:id    (Détail saga)                      ║
║                                                          ║
╚══════════════════════════════════════════════════════════╝
  `));

    // Afficher les produits au démarrage
    setTimeout(async () => {
        try {
            const products = await database.getAll('products');
            console.log(`\n📦 Products in database: ${products.length}`.cyan);
            products.slice(0, 3).forEach(p => {
                console.log(`   • ${p.id} - ${p.name} - ${p.stock} in stock`.gray);
            });
            if (products.length > 3) {
                console.log(`   ... and ${products.length - 3} more`.gray);
            }
        } catch (e) {
            console.log('⚠️  Could not fetch products'.yellow);
        }
    }, 100);
});

// ============================================
// GESTION ARRÊT GRACIEUX
// ============================================
process.on('SIGTERM', () => {
    console.log('\n🛑 SIGTERM received, closing server...'.yellow);
    server.close(() => {
        console.log('✅ Server closed'.green);
        process.exit(0);
    });
});

process.on('SIGINT', () => {
    console.log('\n🛑 SIGINT received, closing server...'.yellow);
    server.close(() => {
        console.log('✅ Server closed'.green);
        process.exit(0);
    });
});

module.exports = app;