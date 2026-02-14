# 🚀 Saga Orchestrator - E-Commerce

Implementation du pattern Saga Orchestral pour un système e-commerce distribué.

## 🏗️ Architecture
```
Saga Orchestrator (Coordinateur Central)
    ↓
    ├── Order Service (Gestion des commandes)
    ├── Payment Service (Traitement des paiements)
    ├── Inventory Service (Gestion du stock)
    ├── Shipping Service (Expédition)
    └── Notification Service (Notifications)
```

## 🚀 Installation
```bash
npm install
```

## 🏃 Démarrage
```bash
# Mode production
npm start

# Mode développement (auto-reload)
npm run dev
```

## 📖 API Endpoints

### Créer une commande
```bash
POST http://localhost:3000/orders
Content-Type: application/json

{
  "customerId": "CUST-001",
  "customerEmail": "client@example.com",
  "items": [
    {
      "productId": "PROD-001",
      "quantity": 2
    }
  ],
  "totalAmount": 1700000,
  "paymentMethod": "WAVE",
  "shippingAddress": {
    "street": "123 Rue Example",
    "city": "Dakar",
    "country": "Sénégal"
  }
}
```

### Récupérer l'état d'une saga
```bash
GET http://localhost:3000/sagas/:sagaId
```

### Statistiques des sagas
```bash
GET http://localhost:3000/sagas/stats
```

## 🧪 Tests
```bash
npm test
```

## 📊 Flux de la Saga

1. **CREATE_ORDER** - Création de la commande
2. **RESERVE_INVENTORY** - Réservation du stock
3. **PROCESS_PAYMENT** - Traitement du paiement
4. **SCHEDULE_SHIPPING** - Programmation de la livraison
5. **CONFIRM_ORDER** - Confirmation de la commande
6. **SEND_NOTIFICATION** - Envoi de la notification

En cas d'échec à n'importe quelle étape, les compensations sont exécutées dans l'ordre inverse.

## 🔄 Compensations

- `CREATE_ORDER` → `cancelOrder()`
- `RESERVE_INVENTORY` → `releaseReservation()`
- `PROCESS_PAYMENT` → `refundPayment()`
- `SCHEDULE_SHIPPING` → `cancelShipping()`

