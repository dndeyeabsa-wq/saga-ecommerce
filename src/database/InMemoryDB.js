// src/database/InMemoryDB.js

const logger = require('../utils/logger');

/**
 * Base de données en mémoire pour la démo
 */
class InMemoryDB {
    constructor() {
        this.collections = {
            orders: new Map(),
            payments: new Map(),
            reservations: new Map(),
            shippings: new Map(),
            notifications: new Map(),
            products: new Map(),

        };

        this.initializeProducts();
    }

    /**
     * Initialise des produits de démo
     */
    initializeProducts() {
        const products = [
            { id: 'PROD-001', name: 'Laptop Dell XPS', price: 850000, stock: 10 },
            { id: 'PROD-002', name: 'iPhone 14 Pro', price: 750000, stock: 15 },
            { id: 'PROD-003', name: 'Samsung Galaxy S23', price: 650000, stock: 20 },
            { id: 'PROD-004', name: 'MacBook Air M2', price: 1200000, stock: 8 },
            { id: 'PROD-005', name: 'iPad Pro', price: 550000, stock: 12 },
            { id: 'PROD-006', name: 'AirPods Pro', price: 85000, stock: 50 },
            { id: 'PROD-007', name: 'Sony WH-1000XM5', price: 120000, stock: 25 },
            { id: 'PROD-008', name: 'Apple Watch Series 9', price: 280000, stock: 18 }
        ];

        products.forEach(product => {
            this.collections.products.set(product.id, {
                ...product,
                createdAt: new Date().toISOString()
            });
        });

        logger.info(`✓ Database initialized with ${products.length} products`);
    }

    /**
     * Insère un document
     */
    async insert(collection, document) {
        if (!this.collections[collection]) {
            throw new Error(`Collection ${collection} does not exist`);
        }

        this.collections[collection].set(document.id, document);
        return document;
    }

    /**
     * Trouve un document par ID
     */
    async findById(collection, id) {
        if (!this.collections[collection]) {
            throw new Error(`Collection ${collection} does not exist`);
        }

        return this.collections[collection].get(id) || null;
    }

    /**
     * Met à jour un document
     */
    async update(collection, id, updates) {
        if (!this.collections[collection]) {
            throw new Error(`Collection ${collection} does not exist`);
        }

        const existing = this.collections[collection].get(id);

        if (!existing) {
            throw new Error(`Document ${id} not found in ${collection}`);
        }

        const updated = { ...existing, ...updates };
        this.collections[collection].set(id, updated);

        return updated;
    }

    /**
     * Récupère tous les documents d'une collection
     */
    async getAll(collection) {
        if (!this.collections[collection]) {
            throw new Error(`Collection ${collection} does not exist`);
        }

        return Array.from(this.collections[collection].values());
    }

    /**
     * Supprime un document
     */
    async delete(collection, id) {
        if (!this.collections[collection]) {
            throw new Error(`Collection ${collection} does not exist`);
        }

        return this.collections[collection].delete(id);
    }

    /**
     * Réinitialise la base de données
     */
    async reset() {
        this.collections.orders.clear();
        this.collections.payments.clear();
        this.collections.reservations.clear();
        this.collections.shippings.clear();
        this.collections.notifications.clear();
        this.initializeProducts();

        logger.info('✓ Database reset');
    }

    /**
     * Récupère les statistiques
     */
    getStats() {
        return {
            orders: this.collections.orders.size,
            payments: this.collections.payments.size,
            reservations: this.collections.reservations.size,
            shippings: this.collections.shippings.size,
            notifications: this.collections.notifications.size,
            products: this.collections.products.size
        };
    }
}

module.exports = InMemoryDB;