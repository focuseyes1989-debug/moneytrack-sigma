import { prepareTestDatabase, resetTestDatabase } from "../../scripts/test-db";
export default async function setup() {
  await prepareTestDatabase();
  await resetTestDatabase();
}
