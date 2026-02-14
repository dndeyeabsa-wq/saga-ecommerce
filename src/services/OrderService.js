// src/services/OrderService.js

const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');

class OrderService {
    constructor(database) {
        this.db = database;
    }

    /**
     * Crée une nouvelle commande
     */
    async createOrder({ customerId, items, totalAmount, sagaId }) {
        // Validation
        if (!customerId || !items || items.length === 0 || !totalAmount) {
            throw new Error('Invalid order data');
        }

        const orderId = uuidv4();

        const order = {
            id: orderId,
            customerId,
            items,
            totalAmount,
            status: 'PENDING',
            sagaId,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        await this.db.insert('orders', order);

        logger.info(`📝 Order created: ${orderId}`, {
            customerId,
            itemsCount: items.length,
            totalAmount
        });

        return order;
    }

    /**
     * Confirme une commande
     */
    async confirmOrder(orderId) {
        const order = await this.db.findById('orders', orderId);

        if (!order) {
            throw new Error(`Order ${orderId} not found`);
        }

        await this.db.update('orders', orderId, {
            status: 'CONFIRMED',
            confirmedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        });

        logger.success(`✓ Order confirmed: ${orderId}`);

        return { orderId, status: 'CONFIRMED' };
    }

    /**
     * Annule une commande (compensation)
     */
    async cancelOrder(orderId) {
        const order = await this.db.findById('orders', orderId);

        if (!order) {
            logger.warn(`Order ${orderId} not found for cancellation`);
            return;
        }

        await this.db.update('orders', orderId, {
            status: 'CANCELLED',
            cancelledAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        });

        logger.warn(`✗ Order cancelled: ${orderId}`);

        return { orderId, status: 'CANCELLED' };
    }

    /**
     * Récupère une commande
     */
    async getOrder(orderId) {
        return await this.db.findById('orders', orderId);
    }

    /**
     * Liste toutes les commandes
     */
    async getAllOrders(filter = {}) {
        let orders = await this.db.getAll('orders');

        if (filter.status) {
            orders = orders.filter(o => o.status === filter.status);
        }

        if (filter.customerId) {
            orders = orders.filter(o => o.customerId === filter.customerId);
        }

        return orders;
    }
}

module.exports = OrderService;