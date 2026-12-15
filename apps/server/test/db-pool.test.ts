import { expect, it, vi } from "vitest";
import { pool } from "../src/db/index.js";

it("uma conexão que cai não derruba o servidor, e nenhuma consulta espera para sempre", () => {
	const log = vi.spyOn(console, "error").mockImplementation(() => {});
	// Sem ouvinte de "error", o Node encerraria o processo aqui.
	expect(() => pool.emit("error", new Error("ECONNRESET"), {} as never)).not.toThrow();
	expect(log).toHaveBeenCalledWith("[db] conexão perdida:", "ECONNRESET");
	expect(pool.options.query_timeout).toBeLessThanOrEqual(30_000);
	log.mockRestore();
});
