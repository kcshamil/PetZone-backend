const mongoose = require("mongoose");

let cached = global._mongoose;
if (!cached) cached = global._mongoose = { conn: null, promise: null };

async function connectDB() {
  if (cached.conn) return cached.conn;
  if (!cached.promise) {
    cached.promise = mongoose
      .connect(process.env.ATLASDBCONNECTION)
      .then((m) => {
        console.log("MongoDB Connection Successful");
        return m;
      });
  }
  cached.conn = await cached.promise;
  return cached.conn;
}

connectDB().catch((err) => console.error("MongoDB connection error:", err));

module.exports = connectDB;