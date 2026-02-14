// src/services/NotificationService.js

const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');

class NotificationService {
    constructor(database) {
        this.db = database;
    }

    /**
     * Envoie une confirmation de commande
     */
    async sendOrderConfirmation({ orderId, customerId, email }) {
        const notificationId = uuidv4();

        // Simulation d'envoi d'email
        await this.sendEmail({
            to: email,
            subject: `Commande ${orderId} confirmée`,
            body: `Votre commande a été confirmée et sera bientôt expédiée.`
        });

        const notification = {
            id: notificationId,
            type: 'ORDER_CONFIRMATION',
            orderId,
            customerId,
            channel: 'EMAIL',
            recipient: email,
            status: 'SENT',
            sentAt: new Date().toISOString()
        };

        await this.db.insert('notifications', notification);

        logger.info(`📧 Notification sent: ${notificationId}`, {
            type: 'ORDER_CONFIRMATION',
            recipient: email
        });

        return notification;
    }

    /**
     * Envoie un email (simulation)
     */
    async sendEmail({ to, subject, body }) {
        // Simulation de latence d'envoi
        await new Promise(resolve => setTimeout(resolve, 200));

        logger.info(`📨 Email sent to ${to}`, { subject });

        return { sent: true, to, subject };
    }

    /**
     * Envoie une notification d'annulation
     */
    async sendOrderCancellation({ orderId, customerId, email, reason }) {
        const notificationId = uuidv4();

        await this.sendEmail({
            to: email,
            subject: `Commande ${orderId} annulée`,
            body: `Votre commande a été annulée. Raison: ${reason}`
        });

        const notification = {
            id: notificationId,
            type: 'ORDER_CANCELLATION',
            orderId,
            customerId,
            channel: 'EMAIL',
            recipient: email,
            status: 'SENT',
            sentAt: new Date().toISOString()
        };

        await this.db.insert('notifications', notification);

        logger.info(`📧 Cancellation notification sent: ${notificationId}`);

        return notification;
    }
}

module.exports = NotificationService;