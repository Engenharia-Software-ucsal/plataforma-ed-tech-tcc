import {
	ArrowDown as LucideArrowDown,
	ArrowRight as LucideArrowRight,
	ArrowUp as LucideArrowUp,
	Ban as LucideBan,
	Bell as LucideBell,
	Bold as LucideBold,
	BookOpen as LucideBookOpen,
	Brackets as LucideBrackets,
	Brain as LucideBrain,
	Check as LucideCheck,
	CheckSquare as LucideCheckSquare,
	ChevronDown as LucideChevronDown,
	ChevronLeft as LucideChevronLeft,
	ChevronRight as LucideChevronRight,
	ChevronUp as LucideChevronUp,
	CircleCheck as LucideCircleCheck,
	CircleCheckBig as LucideCircleCheckBig,
	CircleHelp as LucideCircleHelp,
	CircleX as LucideCircleX,
	ClipboardList as LucideClipboardList,
	Clock3 as LucideClock3,
	Code as LucideCode,
	Download as LucideDownload,
	Edit3 as LucideEdit3,
	Eye as LucideEye,
	FilePlus as LucideFilePlus,
	FileText as LucideFileText,
	Flame as LucideFlame,
	Folder as LucideFolder,
	FolderInput as LucideFolderInput,
	FolderPlus as LucideFolderPlus,
	Gauge as LucideGauge,
	GraduationCap as LucideGraduationCap,
	Heading2 as LucideHeading2,
	HeartHandshake as LucideHeartHandshake,
	Home as LucideHome,
	type LucideIcon,
	Italic as LucideItalic,
	Lightbulb as LucideLightbulb,
	Link2 as LucideLink2,
	List as LucideList,
	ListTodo as LucideListTodo,
	Lock as LucideLock,
	LogIn as LucideLogIn,
	LogOut as LucideLogOut,
	MapPin as LucideMapPin,
	Mic as LucideMic,
	Monitor as LucideMonitor,
	Moon as LucideMoon,
	MoreHorizontal as LucideMoreHorizontal,
	Pencil as LucidePencil,
	PenLine as LucidePenLine,
	Play as LucidePlay,
	Plus as LucidePlus,
	type LucideProps,
	RefreshCw as LucideRefreshCw,
	RotateCcw as LucideRotateCcw,
	RotateCw as LucideRotateCw,
	Search as LucideSearch,
	ShieldCheck as LucideShieldCheck,
	Sparkles as LucideSparkles,
	Square as LucideSquare,
	Sun as LucideSun,
	Table2 as LucideTable2,
	Trash2 as LucideTrash2,
	TriangleAlert as LucideTriangleAlert,
	Trophy as LucideTrophy,
	User as LucideUser,
	Volume2 as LucideVolume2,
	X as LucideX,
} from "lucide-react-native";
import { useCSSVariable } from "uniwind";

/** Cores de ícone. Cada uma aponta para um token do `global.css` e muda com o tema. */
const COLOR_VARIABLE = {
	foreground: "--color-foreground-primary",
	muted: "--color-foreground-muted",
	accent: "--color-accent-primary",
	onAccent: "--color-accent-foreground",
	info: "--color-info",
	success: "--color-success",
	warning: "--color-warning",
	danger: "--color-danger",
} as const;

export type IconColor = keyof typeof COLOR_VARIABLE;

export type IconProps = Omit<LucideProps, "color" | "fill"> & {
	color?: IconColor;
	fill?: IconColor;
};

/** Faz um ícone do Lucide receber o nome da cor do tema em vez de um valor fixo. */
function themed(Icon: LucideIcon) {
	function ThemedIcon({ color = "foreground", fill, ...props }: IconProps) {
		const stroke = useCSSVariable(COLOR_VARIABLE[color]) as string | undefined;
		const fillColor = useCSSVariable(COLOR_VARIABLE[fill ?? color]) as
			| string
			| undefined;
		return <Icon color={stroke} fill={fill ? fillColor : "none"} {...props} />;
	}
	ThemedIcon.displayName = Icon.displayName;
	return ThemedIcon;
}

export const ArrowDown = themed(LucideArrowDown);
export const ArrowRight = themed(LucideArrowRight);
export const ArrowUp = themed(LucideArrowUp);
export const Ban = themed(LucideBan);
export const Bell = themed(LucideBell);
export const Bold = themed(LucideBold);
export const BookOpen = themed(LucideBookOpen);
export const Brackets = themed(LucideBrackets);
export const Brain = themed(LucideBrain);
export const Check = themed(LucideCheck);
export const CheckSquare = themed(LucideCheckSquare);
export const ChevronDown = themed(LucideChevronDown);
export const ChevronLeft = themed(LucideChevronLeft);
export const ChevronRight = themed(LucideChevronRight);
export const ChevronUp = themed(LucideChevronUp);
export const CircleCheck = themed(LucideCircleCheck);
export const CircleCheckBig = themed(LucideCircleCheckBig);
export const CircleHelp = themed(LucideCircleHelp);
export const CircleX = themed(LucideCircleX);
export const ClipboardList = themed(LucideClipboardList);
export const Clock3 = themed(LucideClock3);
export const Code = themed(LucideCode);
export const Download = themed(LucideDownload);
export const Edit3 = themed(LucideEdit3);
export const Eye = themed(LucideEye);
export const FilePlus = themed(LucideFilePlus);
export const FileText = themed(LucideFileText);
export const Flame = themed(LucideFlame);
export const Folder = themed(LucideFolder);
export const FolderInput = themed(LucideFolderInput);
export const FolderPlus = themed(LucideFolderPlus);
export const Gauge = themed(LucideGauge);
export const GraduationCap = themed(LucideGraduationCap);
export const Heading2 = themed(LucideHeading2);
export const HeartHandshake = themed(LucideHeartHandshake);
export const Home = themed(LucideHome);
export const Italic = themed(LucideItalic);
export const Lightbulb = themed(LucideLightbulb);
export const Link2 = themed(LucideLink2);
export const List = themed(LucideList);
export const ListTodo = themed(LucideListTodo);
export const Lock = themed(LucideLock);
export const LogIn = themed(LucideLogIn);
export const LogOut = themed(LucideLogOut);
export const MapPin = themed(LucideMapPin);
export const Mic = themed(LucideMic);
export const Monitor = themed(LucideMonitor);
export const Moon = themed(LucideMoon);
export const MoreHorizontal = themed(LucideMoreHorizontal);
export const PenLine = themed(LucidePenLine);
export const Pencil = themed(LucidePencil);
export const Play = themed(LucidePlay);
export const Plus = themed(LucidePlus);
export const RefreshCw = themed(LucideRefreshCw);
export const RotateCcw = themed(LucideRotateCcw);
export const RotateCw = themed(LucideRotateCw);
export const Search = themed(LucideSearch);
export const ShieldCheck = themed(LucideShieldCheck);
export const Sparkles = themed(LucideSparkles);
export const Square = themed(LucideSquare);
export const Sun = themed(LucideSun);
export const Table2 = themed(LucideTable2);
export const Trash2 = themed(LucideTrash2);
export const TriangleAlert = themed(LucideTriangleAlert);
export const Trophy = themed(LucideTrophy);
export const User = themed(LucideUser);
export const Volume2 = themed(LucideVolume2);
export const X = themed(LucideX);
