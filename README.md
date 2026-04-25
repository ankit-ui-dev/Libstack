# LibStack: The Modular & Portable SaaS Management Framework

LibStack is a production-ready, full-stack SaaS management framework engineered for long-term scalability and independence. It is built with a strictly modular architecture, allowing it to adapt to any database, authentication provider, or hosting infrastructure without vendor lock-in.

## 1. Project Overview

*   **Modular Architecture:** Designed with a "plug-and-play" mindset.
*   **Provider Neutral:** No hard dependencies on Firebase, Google Cloud, or third-party proprietary services.
*   **Infrastructure Agnostic:** Run it on a local machine, VPS, AWS, GCP, or within Docker containers.
*   **Future-Proof:** Easily switch databases, auth providers, or deployment environments with minimal configuration changes.

---

## 2. Database Independence (The Abstraction Layer)

LibStack leverages a **Data Access Layer (DAL)**. No logic is coupled directly to a specific database engine. All database interactions occur through a unified service/repository layer.

### How It Works:
Set your database target in the `.env` file:
```env
DB_TYPE=mysql
DB_URL=mysql://user:pass@host:3306/dbname
```

### Architectural Example:
*   **`config/database.js`**: Initializes the adapter.
*   **`services/userService.js`**: Handles user logic using the injected adapter.

```javascript
// Generic Service Layer Pattern
const userService = {
  getUser: async (id) => {
    if (process.env.DB_TYPE === "mysql") {
      return await mysqlDB.query("SELECT * FROM users WHERE id = ?", [id]);
    } else if (process.env.DB_TYPE === "mongo") {
      return await MongoDB.users.findOne({ _id: id });
    }
  }
};
```
*Adding a new database simply requires creating a new adapter in the service layer.*

---

## 3. Authentication System (Flexible & Independent)

Authentication is handled as an independent module.

### Core System (Default):
*   **Provider:** Local (Email + Password)
*   **Strategy:** JWT-based authentication
*   **Flow:** Login → Verify Credentials → Issue JWT.

### Optional Providers:
You can swap the `AUTH_PROVIDER` in your `.env`:
```env
AUTH_PROVIDER=local  # Options: local, firebase, google
```

*The system remains operational regardless of the provider by using internal JWT tokens as the source of truth for the session.*

---

## 4. Environment Portability

LibStack assumes zero hardcoded infrastructure dependencies.

### Environment Configuration (.env Sample)
```env
PORT=5000
DB_TYPE=postgres
DB_URL=postgres://user:password@localhost:5432/libstack
JWT_SECRET=super_secret_key_123
AUTH_PROVIDER=local
```

---

## 5. Deployment Guide

### Local Development
```bash
npm install
npm run dev
```

### VPS/Cloud Deployment
1.  **Node.js Runtime:** Ensure Node.js is installed on your server (Ubuntu, CentOS, etc.).
2.  **Environment Variables:** Create a `.env` file on the server.
3.  **Process Management:** Use **PM2** for background process management.
    ```bash
    npm install pm2 -g
    pm2 start server.js --name libstack-saas
    ```
4.  **Containerization:** The project is Docker-compatible, allowing it to run on any orchestrated platform like AWS ECS, Kubernetes, or DigitalOcean App Platform.

---

## 6. Frontend & Backend Integration

*   **Frontend:** Purely decoupled React application. Interacts with the backend exclusively through RESTful APIs.
*   **Backend:** Handles business logic, authentication, and database connectivity.
*   **Database:** Access is completely hidden behind the backend controllers and service layers.

---

## 7. Best Practices

*   **Clean Architecture:** Controllers should never contain DB queries. Logic goes into Services (`/services`).
*   **No Vendor Lock-in:** Treat all external services (database, auth, storage) as interchangeable adapters.
*   **Scalability:** Horizontal scaling is supported by the stateless nature of JWT-based authentication.
*   **Security:** Enforce rate-limiting, use secure JWT signing, and sanitize all inputs before DB insertion.

---

## 8. Goal of This Architecture

The primary goal is to make this project **future-proof, scalable, and fully portable**. It serves as a foundation that can be moved, upgraded, or migrated to any server, database, or cloud environment without requiring major code refactoring.

*Last Updated: 2026-04-20*
