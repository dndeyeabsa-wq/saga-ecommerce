// src/services/PaymentService.js

const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');

class PaymentService {
    constructor(database) {
        this.db = database;
        this.failureRate = 0.1; // 10% de taux d'échec pour simulation
    }

    /**
     * Traite un paiement
     */
    async processPayment({ orderId, customerId, amount, paymentMethod, sagaId }) {
        const paymentId = uuidv4();

        // Validation
        if (amount <= 0) {
            throw new Error('Invalid payment amount');
        }

        if (amount > 5000000) {
            throw new Error('Amount exceeds maximum limit (5,000,000 FCFA)');
        }

        // Simulation de validation du moyen de paiement
        await this.validatePaymentMethod(paymentMethod, amount);

        // Simulation d'appel à un gateway externe
        await this.callPaymentGateway(paymentMethod, amount);

        const payment = {
            id: paymentId,
            orderId,
            customerId,
            amount,
            paymentMethod,
            status: 'COMPLETED',
            transactionId: `TXN-${Date.now()}`,
            sagaId,
            processedAt: new Date().toISOString(),
            createdAt: new Date().toISOString()
        };

        await this.db.insert('payments', payment);

        logger.success(`💳 Payment processed: ${paymentId}`, {
            orderId,
            amount,
            method: paymentMethod
        });

        return payment;
    }

    /**
     * Rembourse un paiement (compensation)
     */
    async refundPayment(paymentId) {
        const payment = await this.db.findById('payments', paymentId);

        if (!payment) {
            logger.warn(`Payment ${paymentId} not found for refund`);
            return;
        }

        if (payment.status === 'REFUNDED') {
            logger.warn(`Payment ${paymentId} already refunded`);
            return;
        }

        // Simulation d'appel au gateway pour remboursement
        await this.simulateDelay(300);

        await this.db.update('payments', paymentId, {
            status: 'REFUNDED',
            refundedAt: new Date().toISOString(),
            refundTransactionId: `REFUND-${Date.now()}`
        });

        logger.warn(`↩️  Payment refunded: ${paymentId}`, {
            amount: payment.amount
        });

        return { paymentId, status: 'REFUNDED', amount: payment.amount };
    }

    /**
     * Valide le moyen de paiement
     */
    async validatePaymentMethod(method, amount) {
        const validMethods = ['WAVE', 'ORANGE_MONEY', 'CREDIT_CARD', 'BANK_TRANSFER'];

        if (!validMethods.includes(method)) {
            throw new Error(`Invalid payment method: ${method}`);
        }

        // Simulation de vérification
        await this.simulateDelay(100);

        logger.info(`✓ Payment method validated: ${method}`);
    }

    /**
     * Simule l'appel à un gateway de paiement
     */
    async callPaymentGateway(method, amount) {
        // Simulation de latence réseau
        await this.simulateDelay(500);

        // Simulation d'échec aléatoire
        if (Math.random() < this.failureRate) {
            throw new Error('Payment gateway timeout - Please retry');
        }

        // Simulation de vérification de fonds
        if (method === 'WAVE' || method === 'ORANGE_MONEY') {
            await this.checkAccountBalance(amount);
        }

        logger.info(`✓ Payment gateway response OK`, { method, amount });
    }

    /**
     * Vérifie le solde du compte
     */
    async checkAccountBalance(amount) {
        // Simulation
        await this.simulateDelay(100);

        // 5% de chance de solde insuffisant
        if (Math.random() < 0.05) {
            throw new Error('Insufficient balance');
        }
    }

    /**
     * Simule un délai
     */
    async simulateDelay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Configure le taux d'échec (pour tests)
     */
    setFailureRate(rate) {
        this.failureRate = rate;
    }
}

module.exports = PaymentService;