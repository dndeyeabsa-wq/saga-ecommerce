// src/orchestrator/SagaDefinition.js

const EventTypes = require('../events/EventTypes');

/**
 * Définition des étapes de la Saga de création de commande
 */
class OrderSagaDefinition {
    constructor(services) {
        this.services = services;
        this.steps = this.defineSteps();
    }

    /**
     * Définit les étapes de la saga avec leurs compensations
     */
    defineSteps() {
        return [
            {
                name: 'CREATE_ORDER',
                execute: async (sagaState) => {
                    const order = await this.services.orderService.createOrder({
                        customerId: sagaState.orderData.customerId,
                        items: sagaState.orderData.items,
                        totalAmount: sagaState.orderData.totalAmount,
                        sagaId: sagaState.sagaId
                    });
                    sagaState.results.orderId = order.id;
                    return { orderId: order.id };
                },
                compensate: async (sagaState) => {
                    await this.services.orderService.cancelOrder(sagaState.results.orderId);
                    return { action: 'ORDER_CANCELLED' };
                }
            },

            {
                name: 'RESERVE_INVENTORY',
                execute: async (sagaState) => {
                    const reservation = await this.services.inventoryService.reserveItems({
                        orderId: sagaState.results.orderId,
                        items: sagaState.orderData.items,
                        sagaId: sagaState.sagaId
                    });
                    sagaState.results.reservationId = reservation.id;
                    return { reservationId: reservation.id };
                },
                compensate: async (sagaState) => {
                    await this.services.inventoryService.releaseReservation(
                        sagaState.results.reservationId
                    );
                    return { action: 'INVENTORY_RELEASED' };
                }
            },

            {
                name: 'PROCESS_PAYMENT',
                execute: async (sagaState) => {
                    const payment = await this.services.paymentService.processPayment({
                        orderId: sagaState.results.orderId,
                        customerId: sagaState.orderData.customerId,
                        amount: sagaState.orderData.totalAmount,
                        paymentMethod: sagaState.orderData.paymentMethod,
                        sagaId: sagaState.sagaId
                    });
                    sagaState.results.paymentId = payment.id;
                    return { paymentId: payment.id };
                },
                compensate: async (sagaState) => {
                    await this.services.paymentService.refundPayment(
                        sagaState.results.paymentId
                    );
                    return { action: 'PAYMENT_REFUNDED' };
                }
            },

            {
                name: 'SCHEDULE_SHIPPING',
                execute: async (sagaState) => {
                    const shipping = await this.services.shippingService.scheduleShipping({
                        orderId: sagaState.results.orderId,
                        customerId: sagaState.orderData.customerId,
                        address: sagaState.orderData.shippingAddress,
                        sagaId: sagaState.sagaId
                    });
                    sagaState.results.shippingId = shipping.id;
                    return { shippingId: shipping.id };
                },
                compensate: async (sagaState) => {
                    await this.services.shippingService.cancelShipping(
                        sagaState.results.shippingId
                    );
                    return { action: 'SHIPPING_CANCELLED' };
                }
            },

            {
                name: 'CONFIRM_ORDER',
                execute: async (sagaState) => {
                    await this.services.orderService.confirmOrder(sagaState.results.orderId);
                    return { status: 'CONFIRMED' };
                },
                compensate: async (sagaState) => {
                    // Pas de compensation nécessaire, la commande sera annulée
                    return { action: 'NO_COMPENSATION_NEEDED' };
                }
            },

            {
                name: 'SEND_NOTIFICATION',
                execute: async (sagaState) => {
                    await this.services.notificationService.sendOrderConfirmation({
                        orderId: sagaState.results.orderId,
                        customerId: sagaState.orderData.customerId,
                        email: sagaState.orderData.customerEmail
                    });
                    return { notificationSent: true };
                },
                compensate: async (sagaState) => {
                    // Notification ne nécessite pas de compensation
                    return { action: 'NO_COMPENSATION_NEEDED' };
                }
            }
        ];
    }

    /**
     * Retourne toutes les étapes
     */
    getSteps() {
        return this.steps;
    }

    /**
     * Retourne une étape spécifique
     */
    getStep(index) {
        return this.steps[index];
    }

    /**
     * Retourne le nombre total d'étapes
     */
    getTotalSteps() {
        return this.steps.length;
    }
}

module.exports = OrderSagaDefinition;