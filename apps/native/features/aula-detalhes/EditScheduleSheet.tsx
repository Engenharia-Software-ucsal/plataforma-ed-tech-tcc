import { useState } from "react";
import { TextInput, View } from "react-native";
import { AppButton } from "@/components/atoms/AppButton";
import { AppText } from "@/components/atoms/AppText";
import { BottomSheet, SheetButton } from "@/components/molecules/BottomSheet";
import { WeekdayPicker } from "@/components/molecules/WeekdayPicker";
import type { AulaDetalhesData } from "@/features/aula-detalhes/aulaDetalhes.model";
import { isClockTime, roomLabel } from "@/features/aulas/schedule";

function Field({
	label,
	...input
}: {
	label: string;
	testID: string;
	value: string;
	onChangeText: (text: string) => void;
	placeholder: string;
}) {
	return (
		<View className="min-w-0 flex-1 gap-1.5">
			<AppText
				variant="body"
				tone="primary"
				className="font-semibold text-[13px]"
			>
				{label}
			</AppText>
			<TextInput
				{...input}
				accessibilityLabel={label}
				placeholderTextColorClassName="accent-foreground-muted"
				className="min-h-12 min-w-0 rounded-sm-card border border-border-subtle bg-surface-secondary px-3 text-[15px] text-foreground-primary"
			/>
		</View>
	);
}

/** Montada só enquanto está aberta: cada abertura começa com o que está salvo. */
export function EditScheduleSheet({
	data,
	onSave,
	onClose,
}: {
	data: AulaDetalhesData;
	onSave: (input: {
		id: string;
		startTime: string;
		endTime: string;
		room: string;
		weekdays: number[];
	}) => Promise<void>;
	onClose: () => void;
}) {
	const [savedStart = "", savedEnd = ""] = data.schedule.split(" - ");
	const [start, setStart] = useState(savedStart);
	const [end, setEnd] = useState(savedEnd);
	const [room, setRoom] = useState(roomLabel(data.room) ?? "");
	const [weekdays, setWeekdays] = useState(data.weekdays ?? []);
	const [error, setError] = useState<string | null>(null);
	const [saving, setSaving] = useState(false);

	async function save() {
		const startTime = start.trim();
		const endTime = end.trim();
		if (!isClockTime(startTime) || !isClockTime(endTime)) {
			setError("Escreva os horários assim: 19:00");
			return;
		}
		setError(null);
		setSaving(true);
		try {
			await onSave({
				id: data.id,
				startTime,
				endTime,
				room: room.trim() || data.room,
				weekdays,
			});
			onClose();
		} catch {
			setError("Não deu para salvar. Verifique a conexão e tente.");
			setSaving(false);
		}
	}

	return (
		<BottomSheet visible onClose={onClose}>
			<View testID="schedule-edit-modal" className="gap-4">
				<View className="gap-1">
					<AppText
						variant="heading"
						tone="primary"
						className="font-semibold text-xl"
					>
						Horário da aula
					</AppText>
					<AppText variant="body" tone="muted" className="text-sm">
						A mudança vale para todos desta turma.
					</AppText>
				</View>
				<WeekdayPicker value={weekdays} onChange={setWeekdays} />
				<View className="flex-row gap-3">
					<Field
						testID="input-start-time"
						label="Começa"
						value={start}
						onChangeText={setStart}
						placeholder="19:00"
					/>
					<Field
						testID="input-end-time"
						label="Termina"
						value={end}
						onChangeText={setEnd}
						placeholder="20:40"
					/>
				</View>
				<View className="flex-row">
					<Field
						testID="input-room"
						label="Sala"
						value={room}
						onChangeText={setRoom}
						placeholder="Sala ou laboratório"
					/>
				</View>
				{error ? (
					<AppText variant="body" tone="danger" className="text-sm">
						{error}
					</AppText>
				) : null}
				<AppButton
					testID="save-schedule-button"
					label={saving ? "Salvando..." : "Salvar horário"}
					onPress={save}
					disabled={saving}
				/>
				<SheetButton label="Cancelar" tone="ghost" onPress={onClose} />
			</View>
		</BottomSheet>
	);
}
