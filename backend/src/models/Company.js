import { getDB } from "../config/database.js";

export function Company() {
  return getDB().collection("companies");
}