import mongoose from 'mongoose';

let supportsTransactions = false;

export const connectDB = async () => {
  const uri =
    process.env.MONGODB_URI ||
    process.env.MONGO_URI ||
    'mongodb://127.0.0.1:27017/fee_management';

  const conn = await mongoose.connect(uri);
  console.log(`MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);

  try {
    const adminDb = conn.connection.db.admin();
    const status = await adminDb.command({ replSetGetStatus: 1 });
    if (status && status.ok === 1) {
      supportsTransactions = true;
      console.log('MongoDB Replica Set detected: Multi-document transactions enabled.');
    }
  } catch {
    supportsTransactions = false;
    console.log('MongoDB Standalone detected: Using atomic conditional operations.');
  }

  return conn;
};

/**
 * Executes a callback inside a MongoDB transaction when running on a replica set,
 * or executes directly with session=null on standalone MongoDB.
 */
export const runWithTransaction = async (work) => {
  if (!supportsTransactions) {
    return work(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};

export const isTransactionSupported = () => supportsTransactions;
