import dotenv from "dotenv";

// Load the project-root environment before any module reads process.env.
dotenv.config({ path: new URL("../../../.env", import.meta.url) });

