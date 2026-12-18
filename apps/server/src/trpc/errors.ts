import { TRPCError } from "@trpc/server";
import { ZodError } from "zod";

/**
 * Erro que ninguém previu: o tRPC o embrulha e guarda o original em `cause`. A mensagem de
 * um erro do banco traz o SQL e os valores enviados, então não pode ir para o aluno.
 */
function isUnexpected(error: TRPCError): boolean {
	return (
		error.code === "INTERNAL_SERVER_ERROR" &&
		error.cause !== undefined &&
		!(error.cause instanceof TRPCError)
	);
}

export function publicErrorMessage(error: TRPCError): string {
	if (isUnexpected(error)) return "Algo deu errado. Tente de novo.";
	if (error.cause instanceof ZodError) {
		return "Algum campo está vazio, grande demais ou em formato inválido.";
	}
	return error.message;
}

/**
 * O que vai para o registro do servidor. No erro do Drizzle, só o motivo dado pelo Postgres:
 * a mensagem externa repete os valores (texto de notas, e-mail).
 */
export function loggableError(error: TRPCError): string {
	if (!isUnexpected(error)) return error.message;
	const { cause } = error;
	const inner = cause?.cause;
	return inner instanceof Error
		? inner.message
		: (cause?.message ?? error.message).split("\nparams:")[0] ?? "";
}
