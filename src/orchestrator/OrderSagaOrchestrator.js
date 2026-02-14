// src/orchestrator/OrderSagaOrchestrator.js - VERSION CORRIGÉE

const { v4: uuidv4 } = require('uuid');
const SagaState = require('../models/SagaState');
const OrderSagaDefinition = require('./SagaDefinition');
const EventTypes = require('../events/EventTypes');
const eventBus = require('../events/EventBus');
const logger = require('../utils/logger');

/**
 * Orchestrateur principal de la Saga
 */
class OrderSagaOrchestrator {
    constructor(services) {
        this.services = services;
        this.sagaDefinition = new OrderSagaDefinition(services);
        this.activeSagas = new Map();
        this.completedSagas = [];
        this.failedSagas = [];
        this.maxSagasInMemory = 1000;
    }

    /**
     * Démarre une nouvelle saga
     */
    async startSaga(orderData) {
        const sagaId = uuidv4();
        const sagaState = new SagaState(sagaId, orderData);

        this.activeSagas.set(sagaId, sagaState);
        this.cleanupOldSagas();

        logger.info(`🚀 SAGA STARTED`, {
            sagaId,
            customerId: orderData.customerId,
            amount: orderData.totalAmount
        });

        eventBus.publish(EventTypes.SAGA_STARTED, {
            sagaId,
            orderData,
            timestamp: new Date().toISOString()
        });

        try {
            sagaState.status = 'IN_PROGRESS';
            const steps = this.sagaDefinition.getSteps();

            for (let i = 0; i < steps.length; i++) {
                const step = steps[i];
                await this.executeStep(sagaState, step, i + 1, steps.length);
            }

            return await this.completeSaga(sagaState);

        } catch (error) {
            return await this.compensateSaga(sagaState, error);
        }
    }

    /**
     * Exécute une étape
     */
    async executeStep(sagaState, step, stepNumber, totalSteps) {
        logger.info(`⚙️ Step ${stepNumber}/${totalSteps}: ${step.name}`, {
            sagaId: sagaState.sagaId
        });

        const startTime = Date.now();

        try {
            const result = await step.execute(sagaState);
            const duration = Date.now() - startTime;

            sagaState.completeStep(step.name, result);

            logger.info(`✓ ${step.name} completed (${duration}ms)`, {
                sagaId: sagaState.sagaId,
                result: result
            });

            eventBus.publish(`${step.name}_COMPLETED`, {
                sagaId: sagaState.sagaId,
                result,
                duration
            });

            return result;

        } catch (error) {
            const duration = Date.now() - startTime;

            logger.error(`✗ ${step.name} failed (${duration}ms)`, {
                sagaId: sagaState.sagaId,
                error: error.message
            });

            sagaState.failStep(step.name, error);
            throw error;
        }
    }

    /**
     * Compense la saga en cas d'échec
     */
    async compensateSaga(sagaState, originalError) {
        logger.warn(`🔄 SAGA COMPENSATING`, {
            sagaId: sagaState.sagaId,
            error: originalError.message
        });

        // ✅ Utilisation correcte de startCompensation
        sagaState.startCompensation();

        eventBus.publish(EventTypes.SAGA_COMPENSATING, {
            sagaId: sagaState.sagaId,
            error: originalError.message
        });

        // Récupérer les étapes complétées en ordre inverse
        const completedSteps = sagaState.steps
            .filter(s => s.status === 'COMPLETED')
            .reverse();

        const steps = this.sagaDefinition.getSteps();

        for (const completedStep of completedSteps) {
            const stepDefinition = steps.find(s => s.name === completedStep.name);

            if (stepDefinition && stepDefinition.compensate) {
                try {
                    logger.warn(`↩️ Compensating: ${completedStep.name}`, {
                        sagaId: sagaState.sagaId
                    });

                    const result = await stepDefinition.compensate(sagaState);
                    sagaState.addCompensation(completedStep.name);

                    logger.warn(`✓ ${completedStep.name} compensated`, {
                        sagaId: sagaState.sagaId,
                        result
                    });

                    eventBus.publish(`${completedStep.name}_COMPENSATED`, {
                        sagaId: sagaState.sagaId,
                        result
                    });

                } catch (compensationError) {
                    logger.error(`✗ Compensation failed for ${completedStep.name}`, {
                        sagaId: sagaState.sagaId,
                        error: compensationError.message
                    });
                }
            }
        }

        sagaState.compensate();

        logger.warn(`🔄 SAGA COMPENSATED`, {
            sagaId: sagaState.sagaId,
            compensations: sagaState.compensations.length,
            duration: sagaState.getDuration()
        });

        eventBus.publish(EventTypes.SAGA_COMPENSATED, {
            sagaId: sagaState.sagaId,
            compensations: sagaState.compensations,
            duration: sagaState.getDuration()
        });

        this.activeSagas.delete(sagaState.sagaId);
        this.failedSagas.push(sagaState);

        if (this.failedSagas.length > this.maxSagasInMemory) {
            this.failedSagas.shift();
        }

        return {
            success: false,
            sagaId: sagaState.sagaId,
            error: originalError.message,
            summary: sagaState.getSummary()
        };
    }

    /**
     * Complète la saga avec succès
     */
    async completeSaga(sagaState) {
        sagaState.complete();

        logger.info(`✅ SAGA COMPLETED`, {
            sagaId: sagaState.sagaId,
            duration: `${sagaState.getDuration()}ms`,
            orderId: sagaState.results.orderId
        });

        eventBus.publish(EventTypes.SAGA_COMPLETED, {
            sagaId: sagaState.sagaId,
            orderId: sagaState.results.orderId,
            summary: sagaState.getSummary()
        });

        this.activeSagas.delete(sagaState.sagaId);
        this.completedSagas.push(sagaState);

        if (this.completedSagas.length > this.maxSagasInMemory) {
            this.completedSagas.shift();
        }

        return {
            success: true,
            sagaId: sagaState.sagaId,
            orderId: sagaState.results.orderId,
            summary: sagaState.getSummary()
        };
    }

    /**
     * Récupère l'état d'une saga
     */
    getSagaState(sagaId) {
        if (this.activeSagas.has(sagaId)) {
            return this.activeSagas.get(sagaId);
        }

        const completed = this.completedSagas.find(s => s.sagaId === sagaId);
        if (completed) {
            return completed;
        }

        const failed = this.failedSagas.find(s => s.sagaId === sagaId);
        if (failed) {
            return failed;
        }

        return null;
    }

    /**
     * Récupère les sagas actives
     */
    getActiveSagas() {
        return Array.from(this.activeSagas.values()).map(s => s.getSummary());
    }

    /**
     * Récupère les sagas complétées
     */
    getCompletedSagas() {
        return this.completedSagas.map(s => s.getSummary());
    }

    /**
     * Récupère les sagas échouées
     */
    getFailedSagas() {
        return this.failedSagas.map(s => s.getSummary());
    }

    /**
     * Retourne les statistiques
     */
    getStatistics() {
        const totalCompleted = this.completedSagas.length;
        const totalFailed = this.failedSagas.length;
        const totalActive = this.activeSagas.size;
        const total = totalCompleted + totalFailed + totalActive;

        const successRate = total === 0 ? 0 : ((totalCompleted / total) * 100).toFixed(2);

        const allSagas = [...this.completedSagas, ...this.failedSagas];
        const avgDuration = allSagas.length === 0 ? 0 :
            Math.round(allSagas.reduce((sum, saga) => sum + saga.getDuration(), 0) / allSagas.length);

        return {
            active: totalActive,
            completed: totalCompleted,
            failed: totalFailed,
            total,
            successRate: parseFloat(successRate),
            averageDuration: avgDuration
        };
    }

    /**
     * Nettoie les vieilles sagas
     */
    cleanupOldSagas() {
        if (this.activeSagas.size > this.maxSagasInMemory) {
            const oldestKeys = Array.from(this.activeSagas.keys())
                .slice(0, this.activeSagas.size - this.maxSagasInMemory);
            oldestKeys.forEach(key => this.activeSagas.delete(key));
        }
    }

    /**
     * Réessaie une saga échouée
     */
    async retrySaga(sagaId) {
        const saga = this.failedSagas.find(s => s.sagaId === sagaId);
        if (saga) {
            this.failedSagas = this.failedSagas.filter(s => s.sagaId !== sagaId);
            return await this.startSaga(saga.orderData);
        }
        throw new Error(`Saga ${sagaId} not found for retry`);
    }
}

module.exports = OrderSagaOrchestrator;