import { useSyncExternalStore } from "react";
import { db, type DBData } from "./db";

export function useDB(): DBData {
  useSyncExternalStore(db.subscribe, db.getVersion, db.getVersion);
  return db.get();
}
