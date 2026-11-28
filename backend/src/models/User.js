import { getDB } from "../config/database.js";

export function User() {
  return getDB().collection("users");
}