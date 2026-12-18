/**
 * Avisos e atividades ficam na mesma tabela dos documentos, mas falam de prazo, sala e entrega.
 * Só documentos e mídias da aula servem de fonte para o quiz.
 */
const NOT_STUDY_TYPES = new Set(["announcement", "assignment"]);

export const isStudyMaterial = (material: { materialType: string }) =>
	!NOT_STUDY_TYPES.has(material.materialType);
