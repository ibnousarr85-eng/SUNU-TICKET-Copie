import { getDB } from "../config/database.js";

export function Booking() {
  return getDB().collection("bookings");
}