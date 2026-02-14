// src/services/InventoryService.js

const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');

class InventoryService {
    constructor(database) {
        this.db = database;
        this.reservationTimeout = 15 * 60 * 1000; // 15 minutes
    }

    /**
     * Réserve des articles
     */
    async reserveItems({ orderId, items, sagaId }) {
        const reservationId = uuidv4();

        // Vérifier la disponibilité de chaque article
        for (const item of items) {
            const available = await this.checkAvailability(item.productId, item.quantity);

            if (!available) {
                const product = await this.db.findById('products', item.productId);
                throw new Error(
                    `Product ${item.productId} out of stock. Available: ${product?.stock || 0}, Requested: ${item.quantity}`
                );
            }
        }

        // Créer la réservation
        const reservation = {
            id: reservationId,
            orderId,
            items,
            status: 'RESERVED',
            sagaId,
            reservedAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + this.reservationTimeout).toISOString()
        };

        await this.db.insert('reservations', reservation);

        // Décrémenter le stock pour chaque article
        for (const item of items) {
            await this.decrementStock(item.productId, item.quantity);
        }

        logger.success(`📦 Inventory reserved: ${reservationId}`, {
            orderId,
            itemsCount: items.length
        });

        return reservation;
    }

    /**
     * Libère une réservation (compensation)
     */
    async releaseReservation(reservationId) {
        const reservation = await this.db.findById('reservations', reservationId);

        if (!reservation) {
            logger.warn(`Reservation ${reservationId} not found`);
            return;
        }

        if (reservation.status === 'RELEASED') {
            logger.warn(`Reservation ${reservationId} already released`);
            return;
        }

        // Réincrémenter le stock pour chaque article
        for (const item of reservation.items) {
            await this.incrementStock(item.productId, item.quantity);
        }

        await this.db.update('reservations', reservationId, {
            status: 'RELEASED',
            releasedAt: new Date().toISOString()
        });

        logger.warn(`↩️  Inventory released: ${reservationId}`, {
            itemsCount: reservation.items.length
        });

        return { reservationId, status: 'RELEASED' };
    }

    /**
     * Vérifie la disponibilité d'un produit
     */
    async checkAvailability(productId, quantity) {
        const product = await this.db.findById('products', productId);

        if (!product) {
            return false;
        }

        return product.stock >= quantity;
    }

    /**
     * Décrémente le stock d'un produit
     */
    async decrementStock(productId, quantity) {
        const product = await this.db.findById('products', productId);

        if (!product) {
            throw new Error(`Product ${productId} not found`);
        }

        const newStock = product.stock - quantity;

        if (newStock < 0) {
            throw new Error(`Cannot decrement stock below 0 for product ${productId}`);
        }

        await this.db.update('products', productId, {
            stock: newStock,
            updatedAt: new Date().toISOString()
        });

        logger.info(`Stock decremented: ${productId} (${product.stock} → ${newStock})`);
    }

    /**
     * Incrémente le stock d'un produit
     */
    async incrementStock(productId, quantity) {
        const product = await this.db.findById('products', productId);

        if (!product) {
            logger.warn(`Product ${productId} not found for stock increment`);
            return;
        }

        const newStock = product.stock + quantity;

        await this.db.update('products', productId, {
            stock: newStock,
            updatedAt: new Date().toISOString()
        });

        logger.info(`Stock incremented: ${productId} (${product.stock} → ${newStock})`);
    }

    /**
     * Récupère un produit
     */
    async getProduct(productId) {
        return await this.db.findById('products', productId);
    }

    /**
     * Liste tous les produits
     */
    async getAllProducts() {
        return await this.db.getAll('products');
    }
}

module.exports = InventoryService;