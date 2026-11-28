import { getDB } from "../config/database.js";

export function Trip() {
  return getDB().collection("trips");
}