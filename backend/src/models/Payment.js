import { getDB } from "../config/database.js";

export function Payment() {
  return getDB().collection("payments");
}