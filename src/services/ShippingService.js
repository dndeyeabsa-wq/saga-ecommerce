// src/services/ShippingService.js

const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');

class ShippingService {
    constructor(database) {
        this.db = database;
    }

    /**
     * Programme une livraison
     */
    async scheduleShipping({ orderId, customerId, address, sagaId }) {
        const shippingId = uuidv4();

        // Validation de l'adresse
        if (!address || !address.street || !address.city) {
            throw new Error('Invalid shipping address');
        }

        // Calcul de la date de livraison estimée (3-5 jours)
        const deliveryDays = Math.floor(Math.random() * 3) + 3;
        const estimatedDelivery = new Date();
        estimatedDelivery.setDate(estimatedDelivery.getDate() + deliveryDays);

        const shipping = {
            id: shippingId,
            orderId,
            customerId,
            address,
            status: 'SCHEDULED',
            estimatedDelivery: estimatedDelivery.toISOString(),
            trackingNumber: `TRACK-${Date.now()}`,
            carrier: this.selectCarrier(),
            sagaId,
            scheduledAt: new Date().toISOString()
        };

        await this.db.insert('shippings', shipping);

        logger.success(`🚚 Shipping scheduled: ${shippingId}`, {
            orderId,
            carrier: shipping.carrier,
            estimatedDelivery: deliveryDays + ' days'
        });

        return shipping;
    }

    /**
     * Annule une livraison (compensation)
     */
    async cancelShipping(shippingId) {
        const shipping = await this.db.findById('shippings', shippingId);

        if (!shipping) {
            logger.warn(`Shipping ${shippingId} not found`);
            return;
        }

        if (shipping.status === 'CANCELLED') {
            logger.warn(`Shipping ${shippingId} already cancelled`);
            return;
        }

        await this.db.update('shippings', shippingId, {
            status: 'CANCELLED',
            cancelledAt: new Date().toISOString()
        });

        logger.warn(`↩️  Shipping cancelled: ${shippingId}`);

        return { shippingId, status: 'CANCELLED' };
    }

    /**
     * Sélectionne un transporteur
     */
    selectCarrier() {
        const carriers = ['DHL', 'FedEx', 'UPS', 'La Poste'];
        return carriers[Math.floor(Math.random() * carriers.length)];
    }

    /**
     * Récupère une livraison
     */
    async getShipping(shippingId) {
        return await this.db.findById('shippings', shippingId);
    }
}

module.exports = ShippingService;