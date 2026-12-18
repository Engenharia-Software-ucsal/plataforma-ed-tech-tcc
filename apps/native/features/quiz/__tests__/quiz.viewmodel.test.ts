import { act, renderHook, waitFor } from "@testing-library/react-native";
import { Provider } from "jotai";
import { useQuizViewModel } from "@/features/quiz/quiz.viewmodel";
import { trpc } from "@/utils/trpc";

// Em ambiente de teste, trpc.quiz.getById devolve um quiz fixo com 2 perguntas
// (ver MOCK_QUIZ_FOR_TESTS em utils/trpc.ts) sem bater na rede.
async function renderQuizViewModel() {
	return renderHook(() => useQuizViewModel({ quizId: "mock-quiz-1" }), {
		wrapper: Provider,
	});
}

describe("useQuizViewModel", () => {
	it("carrega o quiz e começa na primeira pergunta sem seleção", async () => {
		const { result } = await renderQuizViewModel();
		await waitFor(() => expect(result.current.status).toBe("ready"));
		expect(result.current.index).toBe(0);
		expect(result.current.selectedOptionId).toBeNull();
	});

	it("seleciona uma opção", async () => {
		const { result } = await renderQuizViewModel();
		await waitFor(() => expect(result.current.status).toBe("ready"));
		const optionId = result.current.question?.options[1]?.id as string;
		await act(async () => result.current.selectOption(optionId));
		expect(result.current.selectedOptionId).toBe(optionId);
	});

	type Hook = Awaited<ReturnType<typeof renderQuizViewModel>>["result"];
	const answer = async (result: Hook, certainty: "chute" | "certeza") => {
		await act(async () => {
			result.current.selectOption(
				result.current.question?.options[0]?.id as string,
			);
			result.current.setCertainty(certainty);
		});
		await act(async () => result.current.check());
	};
	const next = async (result: Hook) => {
		let outcome: string | undefined;
		await act(async () => {
			outcome = await result.current.goNext();
		});
		return outcome;
	};

	it("não avança sem conferir e limpa a resposta na próxima pergunta", async () => {
		const { result } = await renderQuizViewModel();
		await waitFor(() => expect(result.current.status).toBe("ready"));
		expect(await next(result)).toBe("noop");

		await answer(result, "certeza");
		expect(result.current.phase).toBe("feedback");
		expect(await next(result)).toBe("next");
		expect(result.current).toMatchObject({
			index: 1,
			phase: "answer",
			selectedOptionId: null,
			certainty: null,
		});
	});

	it("envia as respostas com a certeza; a que travou vai sem resposta", async () => {
		const submit = jest.spyOn(trpc.quiz.submitAttempt, "mutate");
		const { result } = await renderQuizViewModel();
		await waitFor(() => expect(result.current.status).toBe("ready"));

		await act(async () => result.current.reveal());
		await next(result);
		expect(result.current.isLast).toBe(true);
		await answer(result, "chute");
		expect(await next(result)).toBe("submitted");
		expect(submit.mock.calls[0]?.[0].answers).toEqual([
			{ questionId: "q2", optionId: "q2-a", certainty: "chute" },
		]);
		submit.mockRestore();
	});

	it("se o envio falhar, guarda as respostas e deixa tentar de novo", async () => {
		const submit = jest
			.spyOn(trpc.quiz.submitAttempt, "mutate")
			.mockRejectedValueOnce(new Error("Sem conexão."));
		const { result } = await renderQuizViewModel();
		await waitFor(() => expect(result.current.status).toBe("ready"));
		await answer(result, "certeza");
		await next(result);
		await answer(result, "certeza");

		expect(await next(result)).toBe("error");
		expect(result.current.status).toBe("ready");
		expect(result.current.submitError).toBe("Sem conexão.");

		expect(await next(result)).toBe("submitted");
		expect(submit.mock.calls[1]?.[0].answers).toHaveLength(2);
		submit.mockRestore();
	});

	it("gera o quiz da aula inteira quando não há arquivo escolhido", async () => {
		const spy = jest.spyOn(trpc.quiz.requestGeneration, "mutate");
		const { result } = await renderHook(
			() => useQuizViewModel({ classSessionId: "aula-1" }),
			{ wrapper: Provider },
		);
		await waitFor(() => expect(result.current.status).toBe("ready"));
		expect(spy).toHaveBeenCalledWith({
			classSessionId: "aula-1",
			materialId: undefined,
			questionCount: 5,
		});
	});

	it("gera o quiz de um único arquivo quando ele é escolhido", async () => {
		const spy = jest.spyOn(trpc.quiz.requestGeneration, "mutate");
		const { result } = await renderHook(
			() =>
				useQuizViewModel({
					classSessionId: "aula-1",
					materialId: "material-9",
				}),
			{ wrapper: Provider },
		);
		await waitFor(() => expect(result.current.status).toBe("ready"));
		expect(spy).toHaveBeenCalledWith({
			classSessionId: "aula-1",
			materialId: "material-9",
			questionCount: 5,
		});
	});
});
