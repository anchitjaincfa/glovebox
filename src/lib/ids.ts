import { v7 as uuidv7 } from "uuid";

/** Time-ordered id for every table's primary key. */
export function newId(): string {
  return uuidv7();
}
