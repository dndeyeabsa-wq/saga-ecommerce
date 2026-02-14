// src/events/EventBus.js

const EventEmitter = require('events');
const logger = require('../utils/logger');

/**
 * Event Bus central pour la communication entre services
 */
class EventBus extends EventEmitter {
    constructor() {
        super();
        this.eventHistory = [];
        this.maxHistorySize = 1000;
    }

    /**
     * Publie un événement
     */
    publish(eventType, data) {
        const event = {
            id: require('uuid').v4(),
            type: eventType,
            data,
            timestamp: new Date().toISOString()
        };

        // Stocker dans l'historique
        this.eventHistory.push(event);
        if (this.eventHistory.length > this.maxHistorySize) {
            this.eventHistory.shift();
        }

        logger.event(`📡 Event: ${eventType}`, data);

        // Émettre l'événement
        this.emit(eventType, event);

        return event;
    }

    /**
     * S'abonne à un événement
     */
    subscribe(eventType, handler) {
        this.on(eventType, handler);
        logger.info(`✓ Subscriber registered for ${eventType}`);
    }

    /**
     * Récupère l'historique des événements
     */
    getEventHistory(filter = {}) {
        let history = this.eventHistory;

        if (filter.type) {
            history = history.filter(e => e.type === filter.type);
        }

        if (filter.sagaId) {
            history = history.filter(e => e.data.sagaId === filter.sagaId);
        }

        return history;
    }

    /**
     * Nettoie l'historique
     */
    clearHistory() {
        this.eventHistory = [];
    }
}

// Singleton
const eventBus = new EventBus();

module.exports = eventBus;