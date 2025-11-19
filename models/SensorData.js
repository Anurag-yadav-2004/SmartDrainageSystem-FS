// models/SensorData.js
const { db } = require("./firebase");

// Base path in Firebase
const LIVE_PATH = "SmartDrainage";

const getLiveData = async () => {
  // Fetch last timestamp node (latest reading)
  const snapshot = await db.ref(LIVE_PATH).limitToLast(1).once("value");
  const data = snapshot.val();
  if (!data) return null;

  // Extract latest key and readings
  const latestKey = Object.keys(data)[0];
  const readings = data[latestKey];

  // readings is expected to be: { timestamp: "...", tributary1: {...}, tributary2: {...}, ... }
  return readings || null;
};

// (optional) For history endpoint - return object of last N readings
const getHistoryData = async () => {
  const snapshot = await db.ref(LIVE_PATH).limitToLast(50).once("value");
  return snapshot.val();
};

module.exports = { getLiveData, getHistoryData };
