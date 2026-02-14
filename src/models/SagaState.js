// src/models/SagaState.js - VERSION CORRIGÉE

/**
 * Modèle de l'état d'une Saga
 */
class SagaState {
    constructor(sagaId, orderData) {
        this.sagaId = sagaId;
        this.status = 'INITIATED'; // INITIATED, IN_PROGRESS, COMPLETED, FAILED, COMPENSATING, COMPENSATED
        this.orderData = orderData;
        this.steps = [];
        this.currentStepIndex = 0;
        this.results = {
            orderId: null,
            paymentId: null,
            reservationId: null,
            shippingId: null
        };
        this.error = null;
        this.startTime = Date.now();
        this.endTime = null;
        this.compensations = [];
    }

    /**
     * Marque une étape comme complétée
     */
    completeStep(stepName, result) {
        this.steps.push({
            name: stepName,
            status: 'COMPLETED',
            result,
            timestamp: Date.now()
        });
        this.currentStepIndex++;
    }

    /**
     * Marque une étape comme échouée
     */
    failStep(stepName, error) {
        this.steps.push({
            name: stepName,
            status: 'FAILED',
            error: error.message || error,
            timestamp: Date.now()
        });
        this.error = error.message || error;
        this.status = 'FAILED';
    }

    /**
     * Ajoute une compensation
     */
    addCompensation(stepName) {
        this.compensations.push({
            step: stepName,
            timestamp: Date.now()
        });
    }

    /**
     * ✅ Méthode ajoutée - Marque la saga comme en cours de compensation
     */
    startCompensation() {
        this.status = 'COMPENSATING';
        return this;
    }

    /**
     * Marque la saga comme complétée
     */
    complete() {
        this.status = 'COMPLETED';
        this.endTime = Date.now();
    }

    /**
     * Marque la saga comme compensée
     */
    compensate() {
        this.status = 'COMPENSATED';
        this.endTime = Date.now();
    }

    /**
     * Retourne la durée d'exécution
     */
    getDuration() {
        return this.endTime ? this.endTime - this.startTime : Date.now() - this.startTime;
    }

    /**
     * Retourne un résumé de la saga
     */
    getSummary() {
        return {
            sagaId: this.sagaId,
            status: this.status,
            duration: this.getDuration(),
            stepsCompleted: this.steps.filter(s => s.status === 'COMPLETED').length,
            totalSteps: this.steps.length,
            compensations: this.compensations.length,
            error: this.error,
            orderData: this.orderData,
            results: this.results,
            steps: this.steps
        };
    }

    /**
     * Vérifie si la saga est terminée
     */
    isCompleted() {
        return ['COMPLETED', 'FAILED', 'COMPENSATED'].includes(this.status);
    }

    /**
     * Vérifie si la saga a réussi
     */
    isSuccessful() {
        return this.status === 'COMPLETED';
    }

    /**
     * Vérifie si la saga a été compensée
     */
    isCompensated() {
        return this.status === 'COMPENSATED';
    }
}

module.exports = SagaState;