const { AsyncLocalStorage } = require("async_hooks");
const crypto = require("crypto");
const mongoose = require("mongoose");

const tenantStorage = new AsyncLocalStorage();

// Registry of all tenant-scoped Mongoose schemas (populated by createTenantModel)
const TENANT_SCHEMA_REGISTRY = new Map();

// Connection pool cache: schoolId -> { conn, uriHash, lastUsedAt }
const connectionCache = new Map();
const pendingConnections = new Map();

const MAX_CACHED_CONNECTIONS = 35;
const IDLE_TTL_MS = 20 * 60 * 1000; // 20 minutes

const hashUri = (uri) =>
  crypto.createHash("sha256").update(String(uri)).digest("hex");

/**
 * Registers all tenant schemas on a freshly opened connection so .populate() works across any models.
 */
const registerAllSchemasOnConnection = (conn) => {
  for (const [modelName, schema] of TENANT_SCHEMA_REGISTRY.entries()) {
    if (!conn.models[modelName]) {
      conn.model(modelName, schema);
    }
  }
};

/**
 * Evict oldest idle connections if pool cache grows large (saves RAM & Mongo Atlas connection quota).
 */
const cleanupIdleConnections = async () => {
  const now = Date.now();
  for (const [sid, entry] of connectionCache.entries()) {
    if (now - entry.lastUsedAt > IDLE_TTL_MS) {
      connectionCache.delete(sid);
      try {
        await entry.conn.close();
      } catch {
        // Ignore close errors
      }
    }
  }

  if (connectionCache.size > MAX_CACHED_CONNECTIONS) {
    const sorted = [...connectionCache.entries()].sort(
      (a, b) => a[1].lastUsedAt - b[1].lastUsedAt
    );
    const excess = connectionCache.size - MAX_CACHED_CONNECTIONS;
    for (let i = 0; i < excess; i++) {
      const [sid, entry] = sorted[i];
      connectionCache.delete(sid);
      try {
        await entry.conn.close();
      } catch {
        // Ignore close errors
      }
    }
  }
};

/**
 * Ensures a valid, open Mongoose connection exists for a dedicated school MongoDB URI.
 */
const getTenantConnection = async (schoolId, plainMongoUri) => {
  if (!plainMongoUri || !String(plainMongoUri).trim()) {
    throw new Error("School MongoDB URI is missing");
  }

  const key = String(schoolId);
  const uri = String(plainMongoUri).trim();
  const uriDigest = hashUri(uri);

  const existing = connectionCache.get(key);
  if (existing) {
    if (existing.uriHash === uriDigest && existing.conn.readyState === 1) {
      existing.lastUsedAt = Date.now();
      registerAllSchemasOnConnection(existing.conn);
      return existing.conn;
    }
    // URI changed or connection dropped -> close and recreate
    connectionCache.delete(key);
    try {
      await existing.conn.close();
    } catch {
      // ignore
    }
  }

  const inflightKey = `${key}:${uriDigest}`;
  if (pendingConnections.has(inflightKey)) {
    return pendingConnections.get(inflightKey);
  }

  const connectPromise = (async () => {
    try {
      const conn = mongoose.createConnection(uri, {
        maxPoolSize: 5,
        minPoolSize: 1,
        serverSelectionTimeoutMS: 8000,
        socketTimeoutMS: 20000,
      });

      await conn.asPromise();
      registerAllSchemasOnConnection(conn);

      connectionCache.set(key, {
        conn,
        uriHash: uriDigest,
        lastUsedAt: Date.now(),
      });

      // Fire and forget idle cleanup
      cleanupIdleConnections().catch(() => {});

      return conn;
    } finally {
      pendingConnections.delete(inflightKey);
    }
  })();

  pendingConnections.set(inflightKey, connectPromise);
  return connectPromise;
};

const closeTenantConnection = async (schoolId) => {
  const key = String(schoolId);
  const existing = connectionCache.get(key);
  if (existing) {
    connectionCache.delete(key);
    try {
      await existing.conn.close();
    } catch {
      // ignore
    }
  }
};

/**
 * Tests any MongoDB URI connectivity, latency, and database metadata.
 */
const testMongoConnection = async (plainMongoUri) => {
  const uri = String(plainMongoUri || "").trim();
  if (!uri || (!uri.startsWith("mongodb://") && !uri.startsWith("mongodb+srv://"))) {
    throw new Error("Invalid MongoDB URI format. Must start with mongodb:// or mongodb+srv://");
  }

  const start = Date.now();
  const conn = mongoose.createConnection(uri, {
    maxPoolSize: 2,
    serverSelectionTimeoutMS: 7000,
  });

  try {
    await conn.asPromise();
    const admin = conn.db.admin();
    let pingOk = true;
    try {
      await admin.ping();
    } catch {
      // Fallback command on db directly if Atlas user lacks clusterMonitor
      await conn.db.command({ ping: 1 });
    }
    const collections = await conn.db.listCollections().toArray();
    const latencyMs = Date.now() - start;

    return {
      ok: pingOk,
      latencyMs,
      databaseName: conn.db.databaseName,
      collectionsCount: collections.length,
    };
  } finally {
    try {
      await conn.close();
    } catch {
      // ignore
    }
  }
};

/**
 * Executes a callback inside the AsyncLocalStorage context of a tenant connection.
 */
const runWithTenant = (conn, fn) => {
  if (!conn) return fn();
  return tenantStorage.run(conn, fn);
};

const getActiveConnection = () => tenantStorage.getStore() || null;

/**
 * Wraps a Mongoose model so every query, insert, update, aggregate, or `new Model()`
 * automatically routes to the active tenant connection if inside a dedicated-school request,
 * or to the default Master connection otherwise.
 */
const createTenantModel = (modelName, schema) => {
  TENANT_SCHEMA_REGISTRY.set(modelName, schema);

  const defaultModel =
    mongoose.models[modelName] || mongoose.model(modelName, schema);

  const resolveModel = () => {
    const conn = getActiveConnection();
    if (!conn) return defaultModel;
    return conn.models[modelName] || conn.model(modelName, schema);
  };

  return new Proxy(defaultModel, {
    get(target, prop, receiver) {
      const activeModel = resolveModel();
      const val = Reflect.get(activeModel, prop, activeModel);
      if (typeof val === "function") {
        return val.bind(activeModel);
      }
      return val;
    },
    set(target, prop, value) {
      const activeModel = resolveModel();
      return Reflect.set(activeModel, prop, value, activeModel);
    },
    construct(target, args, newTarget) {
      const activeModel = resolveModel();
      return Reflect.construct(activeModel, args, activeModel);
    },
    getPrototypeOf() {
      return Reflect.getPrototypeOf(resolveModel());
    },
    has(target, prop) {
      return prop in resolveModel();
    },
    ownKeys() {
      return Reflect.ownKeys(resolveModel());
    },
  });
};

module.exports = {
  TENANT_SCHEMA_REGISTRY,
  getTenantConnection,
  closeTenantConnection,
  testMongoConnection,
  runWithTenant,
  getActiveConnection,
  createTenantModel,
};
