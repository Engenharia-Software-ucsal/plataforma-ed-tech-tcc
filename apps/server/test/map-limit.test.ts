import { expect, it } from "vitest";
import { mapLimit } from "../src/utils/map-limit.js";

it("respeita o limite, mantém a ordem e repassa o erro", async () => {
	let running = 0;
	let peak = 0;
	const result = await mapLimit([5, 1, 3, 2, 4], 2, async (n) => {
		peak = Math.max(peak, ++running);
		await new Promise((resolve) => setTimeout(resolve, n));
		running--;
		return n * 10;
	});
	expect(result).toEqual([50, 10, 30, 20, 40]);
	expect(peak).toBe(2);
	expect(await mapLimit([], 3, async () => 1)).toEqual([]);
	await expect(
		mapLimit([1], 1, async () => {
			throw new Error("falhou");
		}),
	).rejects.toThrow("falhou");
});
