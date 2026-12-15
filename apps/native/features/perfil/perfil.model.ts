export type UserProfile = {
	name: string;
	email: string;
	initials: string;
};

export const INSTITUTIONAL_DOMAIN = "@ucsal.edu.br";

/** Palavra que o aluno digita para confirmar a exclusão da conta. */
export const DELETE_CONFIRMATION = "EXCLUIR";

export function isInstitutionalEmail(email: string): boolean {
	return email.trim().toLowerCase().endsWith(INSTITUTIONAL_DOMAIN);
}
