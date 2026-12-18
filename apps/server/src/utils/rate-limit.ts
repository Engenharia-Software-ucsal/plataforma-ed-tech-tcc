/**
 * Limitador de taxa em memória (janela deslizante) por chave (ex.: userId).
 * Em ambiente de teste (`NODE_ENV === "test"`) não bloqueia chamadas, salvo se `enforceInTest` for true.
 */
export function createRateLimiter(options: {
	maxRequests: number;
	windowMs: number;
	enforceInTest?: boolean;
}) {
	const hits = new Map<string, number[]>();

	return {
		check(key: string, now = Date.now()): boolean {
			if (process.env.NODE_ENV === "test" && !options.enforceInTest) {
				return true;
			}
			const cutoff = now - options.windowMs;
			// Sem isto, cada IP ou aluno que já passou por aqui ficaria na memória para sempre.
			if (hits.size > 1000) {
				for (const [other, times] of hits) {
					if ((times.at(-1) ?? 0) <= cutoff) hits.delete(other);
				}
			}
			const recent = (hits.get(key) ?? []).filter((ts) => ts > cutoff);
			if (recent.length >= options.maxRequests) {
				hits.set(key, recent);
				return false;
			}
			recent.push(now);
			hits.set(key, recent);
			return true;
		},
		reset() {
			hits.clear();
		},
	};
}
