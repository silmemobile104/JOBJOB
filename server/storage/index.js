const { MONGODB_URI, DATA_FILE } = require('../config/env');
const JsonAdapter = require('./jsonAdapter');
const MongoAdapter = require('./mongoAdapter');

let activeAdapter = null;

/**
 * Initializes the database adapter.
 * Uses MongoDB when MONGODB_URI is set and reachable; otherwise falls back to local JSON DB.
 */
async function initStorage() {
  if (activeAdapter) return activeAdapter;

  if (MONGODB_URI) {
    try {
      const mongo = new MongoAdapter(MONGODB_URI);
      await mongo.init();
      activeAdapter = mongo;
      console.log(`[JOBJOB] Connected to MongoDB successfully (database: ${mongo.dbName}).`);
      return activeAdapter;
    } catch (err) {
      console.warn(
        `[JOBJOB] MongoDB unavailable (${err.message}). Falling back to local JSON database: ${DATA_FILE}`
      );
    }
  } else {
    console.log(`[JOBJOB] MONGODB_URI not configured. Using local JSON database: ${DATA_FILE}`);
  }

  const jsonAdapter = new JsonAdapter(DATA_FILE);
  await jsonAdapter.init();
  activeAdapter = jsonAdapter;
  return activeAdapter;
}

function getStorage() {
  if (!activeAdapter) {
    throw new Error('Storage has not been initialized yet. Call initStorage() first.');
  }
  return activeAdapter;
}

module.exports = {
  initStorage,
  getStorage
};
