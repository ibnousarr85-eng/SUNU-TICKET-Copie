import { getDB } from "../config/database.js";

export function Ticket() {
  return getDB().collection("tickets");
}