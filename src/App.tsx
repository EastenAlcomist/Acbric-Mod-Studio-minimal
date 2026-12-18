import { startTransition, useEffect, useRef, useState } from "react";
import { AlertTriangle, BookOpen, Boxes, Check, CircleAlert, Database, FlaskConical, FolderOpen, Gift, Image, Languages, LayoutDashboard, Library, LoaderCircle, Maximize2, Minus, PackagePlus, Palette, RefreshCw, Save, Search, ShieldCheck, Ship, Swords, X, ZoomIn } from "lucide-react";
import AssetsPage from "./components/AssetsPage";
import BonusPage from "./components/BonusPage";
import ContentPage from "./components/ContentPage";
import FleetPage from "./components/FleetPage";
import HelpCenter from "./components/HelpCenter";
import MergePage from "./components/MergePage";
import ModuleCatalogPage from "./components/ModuleCatalogPage";
import OverviewPage from "./components/OverviewPage";
import ShipStudioPage from "./components/ShipStudioPage";
import TechPage from "./components/TechPage";
import TextsPage from "./components/TextsPage";
import ValidationPage from "./components/ValidationPage";
import { applyMonokaiTheme, MONOKAI_THEME_OPTIONS, readStoredMonokaiTheme } from "./lib/monokaiThemes";
import type { MonokaiThemeVariant } from "./lib/monokaiThemes";
import appIconUrl from "./assets/app-icon.png";
import type { AppPage, BonusReference, JsonDocumentState, ProjectSummary, Selection } from "./types";
import { formatCount } from "./lib/format";
import { APP_LANGUAGE_OPTIONS, useI18n } from "./lib/i18n";
const NAVIGATION_ITEMS: Array<{
    id: AppPage;
    label: string;
    icon: typeof LayoutDashboard;
    shortcut?: string;
}> = [
    { id: "overview", label: "总览", icon: LayoutDashboard, shortcut: "Ctrl+1" },
    { id: "content", label: "内容", icon: Library, shortcut: "Ctrl+2" },
    { id: "modules", label: "模块", icon: Boxes, shortcut: "Ctrl+9" },
    { id: "ships", label: "舰船", icon: Ship, shortcut: "Ctrl+3" },
    { id: "tech", label: "科技", icon: FlaskConical, shortcut: "Ctrl+4" },
    { id: "bonuses", label: "奖励", icon: Gift },
    { id: "fleets", label: "AI 舰队", icon: Swords },
    { id: "assets", label: "资源", icon: Image, shortcut: "Ctrl+5" },
    { id: "texts", label: "文本", icon: Languages, shortcut: "Ctrl+6" },
    { id: "validation", label: "校验", icon: ShieldCheck, shortcut: "Ctrl+7" },
    { id: "merge", label: "整合", icon: PackagePlus, shortcut: "Ctrl+8" }
];
const PAGE_SHORTCUTS: Record<string, AppPage> = {
    "1": "overview",
    "2": "content",
    "3": "ships",
    "4": "tech",
    "5": "assets",
    "6": "texts",
    "7": "validation",
    "8": "merge",
    "9": "modules"
};
const DISPLAY_SCALE_OPTIONS = [0.75, 0.85, 1, 1.1, 1.25, 1.5];
const SHORTCUT_HINT = "Ctrl+1…9 切换页面 · Ctrl+S 保存 · Ctrl+W 关闭标签页 · Ctrl+Shift+P 命令面板 · Ctrl+0 / Ctrl+= / Ctrl+- 缩放显示比例";
interface ToastState {
    message: string;
    tone: "success" | "error" | "info";
}
type MenuEntry = {
    type: "separator";
} | {
    type: "header";
    label: string;
} | {
    type: "item";
    label: string;
    shortcut?: string;
    checked?: boolean;
    disabled?: boolean;
    run: () => void;
};
interface PaletteCommand {
    id: string;
    group: string;
    label: string;
    shortcut?: string;
    keywords?: string;
    disabled?: boolean;
    run: () => void;
}
function App() {
    const { language, setLanguage, t } = useI18n();
    const [project, setProject] = useState<ProjectSummary | null>(null);
    const [workspaceProjects, setWorkspaceProjects] = useState<ProjectSummary[]>([]);
    const [currentPage, setCurrentPage] = useState<AppPage>("overview");
    const [openPages, setOpenPages] = useState<AppPage[]>(["overview"]);
    const [selection, setSelection] = useState<Selection | null>(null);
    const [jsonDocument, setJsonDocument] = useState<JsonDocumentState | null>(null);
    const [focusBonusName, setFocusBonusName] = useState("");
    const [isLoading, setIsLoading] = useState(true);
    const [isReloading, setIsReloading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [toast, setToast] = useState<ToastState | null>(null);
    const [displayScale, setDisplayScale] = useState(1);
    const [monokaiTheme, setMonokaiTheme] = useState<MonokaiThemeVariant>(readStoredMonokaiTheme);
    const [dataRevision, setDataRevision] = useState(0);
    const [openMenu, setOpenMenu] = useState<string | null>(null);
    const [paletteOpen, setPaletteOpen] = useState(false);
    const [paletteQuery, setPaletteQuery] = useState("");
    const [paletteIndex, setPaletteIndex] = useState(0);
    const [helpCenterOpen, setHelpCenterOpen] = useState(false);
    const [helpChapterId, setHelpChapterId] = useState("getting-started");
    const [helpEntityType, setHelpEntityType] = useState("");
    const [aboutOpen, setAboutOpen] = useState(false);
    const menuBarRef = useRef<HTMLDivElement | null>(null);
    function openAbout() {
        setAboutOpen(true);
        setOpenMenu(null);
        setPaletteOpen(false);
        setPaletteQuery("");
        setPaletteIndex(0);
    }
    function openHelpCenter(chapterId = "getting-started", entityType = "") {
        setHelpChapterId(chapterId);
        setHelpEntityType(entityType);
        setHelpCenterOpen(true);
        setOpenMenu(null);
        setPaletteOpen(false);
        setPaletteQuery("");
        setPaletteIndex(0);
    }
    function navigateToPage(page: AppPage) {
        setOpenPages((currentPages) => currentPages.includes(page)
            ? currentPages
            : [...currentPages, page]);
        setCurrentPage(page);
    }
    function closePage(page: AppPage) {
        if (page === "content" &&
            jsonDocument?.dirty &&
            !window.confirm(t("当前内容尚未保存。仍要关闭“内容”标签页吗？"))) {
            return;
        }
        const closedIndex = openPages.indexOf(page);
        const remainingPages = openPages.filter((openPage) => openPage !== page);
        const nextPages: AppPage[] = remainingPages.length > 0 ? remainingPages : ["overview"];
        setOpenPages(nextPages);
        if (page === currentPage) {
            setCurrentPage(nextPages[Math.min(Math.max(closedIndex, 0), nextPages.length - 1)]);
        }
        if (page === "content") {
            setJsonDocument(null);
            setSelection(null);
        }
    }
    useEffect(() => {
        let isMounted = true;
        window.acbricStudio
            .getWorkspace()
            .then(async (workspace) => {
            if (!isMounted) {
                return;
            }
            let activeProject = workspace.projects.find((candidate) => candidate.rootPath === workspace.activeProjectPath) ||
                workspace.projects[0] ||
                null;
            let nextProjects = workspace.projects;
            if (language === "en" && activeProject) {
                try {
                    await window.acbricStudio.setAppLanguage(language);
                    const refreshed = await window.acbricStudio.rescanWorkspace();
                    if (refreshed.projects.length > 0) {
                        nextProjects = refreshed.projects;
                        activeProject =
                            refreshed.projects.find((candidate) => candidate.rootPath === activeProject?.rootPath) ||
                                refreshed.projects[0] ||
                                null;
                    }
                }
                catch {
                }
            }
            if (!isMounted) {
                return;
            }
            setWorkspaceProjects(nextProjects);
            setProject(activeProject);
        })
            .catch((error: Error) => {
            if (isMounted) {
                setToast({ message: error.message, tone: "error" });
            }
        })
            .finally(() => {
            if (isMounted) {
                setIsLoading(false);
            }
        });
        return () => {
            isMounted = false;
        };
    }, []);
    useEffect(() => {
        window.acbricStudio
            .getDisplayScale()
            .then(setDisplayScale)
            .catch(() => setDisplayScale(1));
    }, []);
    useEffect(() => {
        applyMonokaiTheme(monokaiTheme);
    }, [monokaiTheme]);
    useEffect(() => {
        if (!openMenu) {
            return;
        }
        function handlePointerDown(event: PointerEvent) {
            if (menuBarRef.current &&
                !menuBarRef.current.contains(event.target as Node)) {
                setOpenMenu(null);
            }
        }
        window.addEventListener("pointerdown", handlePointerDown, true);
        return () => window.removeEventListener("pointerdown", handlePointerDown, true);
    }, [openMenu]);
    useEffect(() => {
        document
            .querySelector<HTMLElement>(".workspace-tab.active")
            ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }, [currentPage, openPages.length]);
    function openCommandPalette() {
        setOpenMenu(null);
        setPaletteOpen(true);
        setPaletteQuery("");
        setPaletteIndex(0);
    }
    function closeCommandPalette() {
        setPaletteOpen(false);
        setPaletteQuery("");
        setPaletteIndex(0);
    }
    function runPaletteCommand(command: PaletteCommand) {
        closeCommandPalette();
        command.run();
    }
    useEffect(() => {
        if (!toast) {
            return;
        }
        const timeoutId = window.setTimeout(() => setToast(null), 4200);
        return () => window.clearTimeout(timeoutId);
    }, [toast]);
    useEffect(() => {
        if (!jsonDocument) {
            return;
        }
        const formattedData = JSON.stringify(jsonDocument.data, null, 2);
        if (jsonDocument.rawText === formattedData) {
            return;
        }
        const timeoutId = window.setTimeout(() => {
            try {
                const parsedData = JSON.parse(jsonDocument.rawText);
                setJsonDocument((currentDocument) => currentDocument &&
                    currentDocument.rawText === jsonDocument.rawText
                    ? {
                        ...currentDocument,
                        data: parsedData,
                        rawError: ""
                    }
                    : currentDocument);
            }
            catch (error) {
                setJsonDocument((currentDocument) => currentDocument &&
                    currentDocument.rawText === jsonDocument.rawText
                    ? {
                        ...currentDocument,
                        rawError: (error as Error).message
                    }
                    : currentDocument);
            }
        }, 280);
        return () => window.clearTimeout(timeoutId);
    }, [jsonDocument?.rawText, jsonDocument?.relativePath]);
    async function chooseProject() {
        if (jsonDocument?.dirty &&
            !window.confirm(t("当前内容尚未保存。仍要切换 Mod 工程吗？"))) {
            return;
        }
        try {
            const nextProject = await window.acbricStudio.openProject();
            if (!nextProject) {
                return;
            }
            setProject(nextProject);
            setWorkspaceProjects([nextProject]);
            setJsonDocument(null);
            setSelection(null);
            setOpenPages(["overview"]);
            setCurrentPage("overview");
            setToast({ message: t("Mod 工程已载入。"), tone: "success" });
        }
        catch (error) {
            setToast({ message: (error as Error).message, tone: "error" });
        }
    }
    async function reloadCurrentProject() {
        if (!project || isReloading) {
            return;
        }
        if (jsonDocument?.dirty &&
            !window.confirm(t("当前文件尚未保存。重载会丢弃未保存修改，仍要继续吗？"))) {
            return;
        }
        setIsReloading(true);
        try {
            const reloadedProject = await window.acbricStudio.rescanProject();
            if (!reloadedProject) {
                throw new Error(t("当前没有可重载的 Mod 工程。"));
            }
            applyProjectSummary(reloadedProject);
            setJsonDocument(null);
            setSelection(null);
            setDataRevision((currentRevision) => currentRevision + 1);
            setToast({
                message: t("已从 Mod 文件夹重新载入 JSON 和贴图资源。"),
                tone: "success"
            });
        }
        catch (error) {
            setToast({ message: (error as Error).message, tone: "error" });
        }
        finally {
            setIsReloading(false);
        }
    }
    async function chooseGameData() {
        try {
            const nextProject = await window.acbricStudio.chooseGameData();
            if (nextProject) {
                applyProjectSummary(nextProject);
                setToast({ message: t("游戏数据目录已关联，可用于补充原版贴图与模块信息。"), tone: "success" });
            }
        }
        catch (error) {
            setToast({ message: (error as Error).message, tone: "error" });
        }
    }
    function applyProjectSummary(nextProject: ProjectSummary) {
        setProject(nextProject);
        setWorkspaceProjects((currentProjects) => {
            const existingIndex = currentProjects.findIndex((candidate) => candidate.rootPath === nextProject.rootPath);
            if (existingIndex === -1) {
                return [...currentProjects, nextProject];
            }
            const nextProjects = [...currentProjects];
            nextProjects[existingIndex] = nextProject;
            return nextProjects;
        });
    }
    const initialLanguageRef = useRef(language);
    useEffect(() => {
        if (initialLanguageRef.current === language) {
            return;
        }
        initialLanguageRef.current = language;
        if (!project) {
            return;
        }
        let isCancelled = false;
        window.acbricStudio
            .setAppLanguage(language)
            .then(() => window.acbricStudio.rescanWorkspace())
            .then((workspace) => {
            if (isCancelled || workspace.projects.length === 0) {
                return;
            }
            setWorkspaceProjects(workspace.projects);
            setProject(workspace.projects.find((candidate) => candidate.rootPath === project.rootPath) ||
                workspace.projects[0] ||
                null);
        })
            .catch(() => undefined);
        return () => {
            isCancelled = true;
        };
    }, [language]);
    async function openWorkspace() {
        if (jsonDocument?.dirty &&
            !window.confirm(t("当前文件尚未保存。仍要打开另一个 Mod 工作区吗？"))) {
            return;
        }
        try {
            const workspace = await window.acbricStudio.openWorkspace();
            if (!workspace) {
                return;
            }
            setWorkspaceProjects(workspace.projects);
            setProject(workspace.projects.find((candidate) => candidate.rootPath === workspace.activeProjectPath) ||
                workspace.projects[0] ||
                null);
            setJsonDocument(null);
            setSelection(null);
            navigateToPage("merge");
            setToast({
                message: t("已载入 {count} 个 Mod 工作区。", {
                    count: workspace.projects.length
                }),
                tone: "success"
            });
        }
        catch (error) {
            setToast({ message: (error as Error).message, tone: "error" });
        }
    }
    async function addWorkspaceProject() {
        try {
            const workspace = await window.acbricStudio.addWorkspaceProject();
            if (!workspace) {
                return;
            }
            setWorkspaceProjects(workspace.projects);
            const active = workspace.projects.find((candidate) => candidate.rootPath === workspace.activeProjectPath) ||
                workspace.projects[0] ||
                null;
            setProject(active);
            setToast({ message: t("Mod 已添加到工作区。"), tone: "success" });
        }
        catch (error) {
            setToast({ message: (error as Error).message, tone: "error" });
        }
    }
    async function activateWorkspaceProject(rootPath: string) {
        if (rootPath !== project?.rootPath &&
            jsonDocument?.dirty &&
            !window.confirm(t("当前文件尚未保存。仍要切换到另一个 Mod 吗？"))) {
            return;
        }
        try {
            const active = await window.acbricStudio.activateWorkspaceProject(rootPath);
            if (active) {
                setProject(active);
                setJsonDocument(null);
                setSelection(null);
                navigateToPage("content");
            }
        }
        catch (error) {
            setToast({ message: (error as Error).message, tone: "error" });
        }
    }
    async function removeWorkspaceProject(rootPath: string) {
        if (jsonDocument?.dirty &&
            jsonDocument.relativePath &&
            workspaceProjects.length > 1 &&
            !window.confirm(t("当前文件尚未保存。仍要从工作区移除这个 Mod 吗？"))) {
            return;
        }
        try {
            const workspace = await window.acbricStudio.removeWorkspaceProject(rootPath);
            setWorkspaceProjects(workspace.projects);
            const active = workspace.projects.find((candidate) => candidate.rootPath === workspace.activeProjectPath) ||
                workspace.projects[0] ||
                null;
            setProject(active);
        }
        catch (error) {
            setToast({ message: (error as Error).message, tone: "error" });
        }
    }
    async function openJsonDocument(filePath: string, itemIndex = 0) {
        if (jsonDocument?.dirty &&
            jsonDocument.relativePath !== filePath &&
            !window.confirm(t("当前文件尚未保存。仍要打开另一个文件吗？"))) {
            return;
        }
        try {
            const loadedFile = await window.acbricStudio.loadJsonFile(filePath);
            setJsonDocument({
                relativePath: filePath,
                itemIndex,
                data: loadedFile.data,
                rawText: loadedFile.rawText,
                rawError: "",
                hash: loadedFile.hash,
                compatibleSyntax: loadedFile.compatibleSyntax,
                dirty: false
            });
            setSelection({ filePath, itemIndex });
            navigateToPage("content");
        }
        catch (error) {
            setToast({ message: (error as Error).message, tone: "error" });
        }
    }
    async function openBonusReference(reference: BonusReference) {
        if (reference.source === "game") {
            try {
                await window.acbricStudio.revealReferenceFile({
                    source: "game",
                    projectRoot: reference.projectRoot,
                    relativePath: reference.filePath
                });
                setToast({
                    message: t("已在文件管理器中定位原版引用：{path}", {
                        path: reference.filePath
                    }),
                    tone: "info"
                });
            }
            catch (error) {
                setToast({ message: (error as Error).message, tone: "error" });
            }
            return;
        }
        if (jsonDocument?.dirty &&
            (project?.rootPath !== reference.projectRoot ||
                jsonDocument.relativePath !== reference.filePath) &&
            !window.confirm(t("当前文件尚未保存。仍要跳转到引用位置吗？"))) {
            return;
        }
        try {
            let referenceProject = project;
            if (!referenceProject ||
                referenceProject.rootPath !== reference.projectRoot) {
                const activatedProject = await window.acbricStudio.activateWorkspaceProject(reference.projectRoot);
                if (!activatedProject) {
                    throw new Error(t("无法切换到引用所属的 Mod。"));
                }
                referenceProject = activatedProject;
                setProject(activatedProject);
                setWorkspaceProjects((currentProjects) => currentProjects.map((candidate) => candidate.rootPath === reference.projectRoot
                    ? activatedProject
                    : candidate));
            }
            if (!referenceProject) {
                throw new Error(t("无法确定引用所属的 Mod。"));
            }
            const loadedFile = await window.acbricStudio.loadJsonFile(reference.filePath);
            setJsonDocument({
                relativePath: reference.filePath,
                itemIndex: reference.itemIndex,
                data: loadedFile.data,
                rawText: loadedFile.rawText,
                rawError: "",
                hash: loadedFile.hash,
                compatibleSyntax: loadedFile.compatibleSyntax,
                dirty: false
            });
            setSelection({
                filePath: reference.filePath,
                itemIndex: reference.itemIndex
            });
            navigateToPage("content");
            setToast({
                message: t("已跳转到 {name} 的引用位置。", {
                    name: referenceProject.displayName
                }),
                tone: "success"
            });
        }
        catch (error) {
            setToast({ message: (error as Error).message, tone: "error" });
        }
    }
    function updateJsonDraft(nextData: unknown) {
        setJsonDocument((currentDocument) => {
            if (!currentDocument) {
                return currentDocument;
            }
            return {
                ...currentDocument,
                data: nextData,
                rawText: JSON.stringify(nextData, null, 2),
                rawError: "",
                dirty: true
            };
        });
    }
    function updateJsonRawText(nextRawText: string) {
        setJsonDocument((currentDocument) => {
            if (!currentDocument) {
                return currentDocument;
            }
            return {
                ...currentDocument,
                rawText: nextRawText,
                rawError: "",
                dirty: true
            };
        });
    }
    async function saveCurrentJson() {
        if (!jsonDocument || !jsonDocument.dirty || isSaving) {
            return;
        }
        let dataToSave = jsonDocument.data;
        const formattedData = JSON.stringify(jsonDocument.data, null, 2);
        if (jsonDocument.rawText !== formattedData) {
            try {
                dataToSave = JSON.parse(jsonDocument.rawText);
            }
            catch (error) {
                setJsonDocument((currentDocument) => currentDocument
                    ? {
                        ...currentDocument,
                        rawError: (error as Error).message
                    }
                    : currentDocument);
                setToast({
                    message: t("原始 JSON 还有语法错误，修正后才能保存。"),
                    tone: "error"
                });
                return;
            }
        }
        setIsSaving(true);
        try {
            const result = await window.acbricStudio.saveJsonFile({
                relativePath: jsonDocument.relativePath,
                data: dataToSave,
                expectedHash: jsonDocument.hash
            });
            if (result.conflict) {
                setToast({
                    message: result.message || t("文件发生外部修改，未保存。"),
                    tone: "error"
                });
                return;
            }
            if (result.project) {
                applyProjectSummary(result.project);
            }
            const reloaded = await window.acbricStudio.loadJsonFile(jsonDocument.relativePath);
            setJsonDocument((currentDocument) => currentDocument
                ? {
                    ...currentDocument,
                    data: reloaded.data,
                    rawText: reloaded.rawText,
                    rawError: "",
                    hash: reloaded.hash,
                    compatibleSyntax: reloaded.compatibleSyntax,
                    dirty: false
                }
                : currentDocument);
            setToast({
                message: result.backupPath
                    ? t("已保存，并在 {path} 留下备份。", { path: result.backupPath })
                    : t("已保存。"),
                tone: "success"
            });
        }
        catch (error) {
            setToast({ message: (error as Error).message, tone: "error" });
        }
        finally {
            setIsSaving(false);
        }
    }
    async function changeDisplayScale(nextScale: number) {
        const roundedScale = Math.round(nextScale * 100) / 100;
        const clampedScale = Math.min(1.5, Math.max(0.75, roundedScale));
        setDisplayScale(clampedScale);
        try {
            const appliedScale = await window.acbricStudio.setDisplayScale(clampedScale);
            setDisplayScale(appliedScale);
        }
        catch (error) {
            setToast({ message: (error as Error).message, tone: "error" });
        }
    }
    useEffect(() => {
        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") {
                setOpenMenu(null);
                if (aboutOpen) {
                    setAboutOpen(false);
                    return;
                }
                if (helpCenterOpen) {
                    setHelpCenterOpen(false);
                    return;
                }
                if (paletteOpen) {
                    closeCommandPalette();
                }
                return;
            }
            if (helpCenterOpen || aboutOpen) {
                return;
            }
            if (event.key === "F1" ||
                ((event.ctrlKey || event.metaKey) &&
                    event.shiftKey &&
                    event.key.toLowerCase() === "p")) {
                event.preventDefault();
                openCommandPalette();
                return;
            }
            if ((event.ctrlKey || event.metaKey) &&
                !event.shiftKey &&
                event.key.toLowerCase() === "k") {
                event.preventDefault();
                openCommandPalette();
                return;
            }
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
                event.preventDefault();
                if (currentPage === "content") {
                    void saveCurrentJson();
                }
                return;
            }
            if ((event.ctrlKey || event.metaKey) &&
                !event.shiftKey &&
                event.key.toLowerCase() === "w") {
                event.preventDefault();
                if (openPages.length > 1) {
                    closePage(currentPage);
                }
                return;
            }
            if ((event.ctrlKey || event.metaKey) &&
                !event.shiftKey &&
                !event.altKey &&
                PAGE_SHORTCUTS[event.key]) {
                event.preventDefault();
                startTransition(() => navigateToPage(PAGE_SHORTCUTS[event.key]));
                return;
            }
            if ((event.ctrlKey || event.metaKey) && event.key === "0") {
                event.preventDefault();
                void changeDisplayScale(1);
            }
            else if ((event.ctrlKey || event.metaKey) &&
                (event.key === "+" || event.key === "=")) {
                event.preventDefault();
                void changeDisplayScale(displayScale + 0.1);
            }
            else if ((event.ctrlKey || event.metaKey) && event.key === "-") {
                event.preventDefault();
                void changeDisplayScale(displayScale - 0.1);
            }
        }
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    });
    function renderPage(page: AppPage) {
        if (!project) {
            return null;
        }
        if (page === "overview") {
            return (<OverviewPage project={project} onNavigate={navigateToPage} onOpenFolder={() => void window.acbricStudio.openProjectFolder()}/>);
        }
        if (page === "content") {
            return (<ContentPage project={project} selection={selection} document={jsonDocument} onOpenDocument={openJsonDocument} onSelectItem={(filePath, itemIndex) => {
                    if (filePath === jsonDocument?.relativePath) {
                        setSelection({ filePath, itemIndex });
                        setJsonDocument((currentDocument) => currentDocument ? { ...currentDocument, itemIndex } : currentDocument);
                        return;
                    }
                    void openJsonDocument(filePath, itemIndex);
                }} onDraftChange={updateJsonDraft} onRawTextChange={updateJsonRawText} onSave={() => void saveCurrentJson()} isSaving={isSaving} onOpenHelp={(chapterId, entityType) => openHelpCenter(chapterId || "getting-started", entityType)}/>);
        }
        if (page === "ships") {
            return (<ShipStudioPage project={project} onEditDocument={(filePath, itemIndex) => void openJsonDocument(filePath, itemIndex)}/>);
        }
        if (page === "modules") {
            return (<ModuleCatalogPage project={project} onProjectUpdated={applyProjectSummary} onEditDocument={(filePath, itemIndex) => void openJsonDocument(filePath, itemIndex)} onNotify={setToast}/>);
        }
        if (page === "tech") {
            return (<TechPage project={project} onProjectUpdated={applyProjectSummary} onEditDocument={(filePath, itemIndex) => void openJsonDocument(filePath, itemIndex)} onOpenBonus={(bonusName) => {
                    setFocusBonusName(bonusName);
                    navigateToPage("bonuses");
                }}/>);
        }
        if (page === "bonuses") {
            return (<BonusPage project={project} focusBonusName={focusBonusName} onOpenReference={openBonusReference}/>);
        }
        if (page === "fleets") {
            return (<FleetPage project={project} onProjectUpdated={applyProjectSummary} onNotify={setToast}/>);
        }
        if (page === "assets") {
            return <AssetsPage project={project}/>;
        }
        if (page === "texts") {
            return (<TextsPage project={project} onProjectUpdated={applyProjectSummary} onNotify={setToast}/>);
        }
        if (page === "validation") {
            return (<ValidationPage project={project} onOpenFile={(filePath) => void openJsonDocument(filePath, 0)}/>);
        }
        return (<MergePage workspaceProjects={workspaceProjects.length > 0 ? workspaceProjects : [project]} activeRootPath={project.rootPath} onActivateProject={activateWorkspaceProject} onAddProject={addWorkspaceProject} onOpenWorkspace={openWorkspace} onRemoveProject={removeWorkspaceProject} onNotify={setToast}/>);
    }
    const currentPageItem = NAVIGATION_ITEMS.find((item) => item.id === currentPage);
    const currentThemeOption = MONOKAI_THEME_OPTIONS.find((option) => option.id === monokaiTheme);
    const canSaveJson = currentPage === "content" && Boolean(jsonDocument?.dirty);
    function buildPaletteCommands(): PaletteCommand[] {
        const commands: PaletteCommand[] = [];
        if (project) {
            for (const item of NAVIGATION_ITEMS) {
                commands.push({
                    id: `page:${item.id}`,
                    group: t("页面"),
                    label: t("转到 {label}", { label: t(item.label) }),
                    shortcut: item.shortcut,
                    keywords: `page goto ${item.id}`,
                    run: () => startTransition(() => navigateToPage(item.id))
                });
            }
            if (openPages.length > 1) {
                commands.push({
                    id: "tab:close",
                    group: t("页面"),
                    label: t("关闭 {label} 标签页", {
                        label: t(currentPageItem?.label || "")
                    }),
                    shortcut: "Ctrl+W",
                    keywords: "close tab",
                    run: () => closePage(currentPage)
                });
            }
        }
        commands.push({
            id: "file:open-mod",
            group: t("文件"),
            label: t("打开 Mod 文件夹…"),
            keywords: "open mod folder",
            run: () => void chooseProject()
        });
        commands.push({
            id: "file:open-workspace",
            group: t("文件"),
            label: t("打开 Mod 集合…"),
            keywords: "open workspace merge collection",
            run: () => void openWorkspace()
        });
        if (project) {
            commands.push({
                id: "file:reload",
                group: t("文件"),
                label: t("从磁盘重新载入工程"),
                keywords: "reload rescan refresh",
                disabled: isReloading,
                run: () => void reloadCurrentProject()
            });
        }
        if (canSaveJson) {
            commands.push({
                id: "file:save",
                group: t("文件"),
                label: t("保存当前文件"),
                shortcut: "Ctrl+S",
                keywords: "save",
                disabled: isSaving,
                run: () => void saveCurrentJson()
            });
        }
        commands.push({
            id: "file:game-data",
            group: t("文件"),
            label: t("选择游戏数据目录…"),
            keywords: "game data path",
            run: () => void chooseGameData()
        });
        commands.push({
            id: "view:zoom-in",
            group: t("视图"),
            label: t("放大显示比例"),
            shortcut: "Ctrl+=",
            keywords: "zoom in scale",
            run: () => void changeDisplayScale(displayScale + 0.1)
        });
        commands.push({
            id: "view:zoom-out",
            group: t("视图"),
            label: t("缩小显示比例"),
            shortcut: "Ctrl+-",
            keywords: "zoom out scale",
            run: () => void changeDisplayScale(displayScale - 0.1)
        });
        commands.push({
            id: "view:zoom-reset",
            group: t("视图"),
            label: t("重置显示比例为 100%"),
            shortcut: "Ctrl+0",
            keywords: "zoom reset scale",
            run: () => void changeDisplayScale(1)
        });
        for (const scale of DISPLAY_SCALE_OPTIONS) {
            commands.push({
                id: `scale:${scale}`,
                group: t("视图"),
                label: t("显示比例: {value}", { value: `${Math.round(scale * 100)}%` }),
                keywords: "zoom scale display",
                run: () => void changeDisplayScale(scale)
            });
        }
        for (const option of MONOKAI_THEME_OPTIONS) {
            commands.push({
                id: `theme:${option.id}`,
                group: t("首选项"),
                label: t("颜色主题: {name}", { name: option.label }),
                keywords: `theme color ${option.id}`,
                run: () => setMonokaiTheme(option.id)
            });
        }
        for (const option of APP_LANGUAGE_OPTIONS) {
            commands.push({
                id: `language:${option.id}`,
                group: t("首选项"),
                label: t("界面语言: {name}", { name: option.label }),
                keywords: `language locale english chinese ${option.id}`,
                run: () => setLanguage(option.id)
            });
        }
        commands.push({
            id: "help:guide",
            group: t("帮助"),
            label: t("打开模组制作指南"),
            keywords: "help modding guide documentation docs 帮助 文档 指南",
            run: () => openHelpCenter("getting-started")
        });
        commands.push({
            id: "help:entity-properties",
            group: t("帮助"),
            label: t("实体属性参考"),
            keywords: "help entity module crew properties reference docs 属性 提示 指南",
            run: () => openHelpCenter("entity-properties")
        });
        commands.push({
            id: "help:shortcuts",
            group: t("帮助"),
            label: t("查看快捷键"),
            run: () => setToast({ message: t(SHORTCUT_HINT), tone: "info" })
        });
        commands.push({
            id: "help:about",
            group: t("帮助"),
            label: t("关于 Acbric Mod Studio"),
            run: () => openAbout()
        });
        return commands;
    }
    const paletteCommands = buildPaletteCommands();
    const normalizedPaletteQuery = paletteQuery
        .trim()
        .toLocaleLowerCase("zh-CN");
    const filteredPaletteCommands = normalizedPaletteQuery === ""
        ? paletteCommands
        : paletteCommands.filter((command) => `${command.group} ${command.label} ${command.keywords || ""}`
            .toLocaleLowerCase("zh-CN")
            .includes(normalizedPaletteQuery));
    const activePaletteIndex = filteredPaletteCommands.length === 0
        ? -1
        : Math.min(paletteIndex, filteredPaletteCommands.length - 1);
    function movePaletteSelection(step: number) {
        if (filteredPaletteCommands.length === 0) {
            return;
        }
        setPaletteIndex((activePaletteIndex + step + filteredPaletteCommands.length) %
            filteredPaletteCommands.length);
    }
    const fileMenuEntries: MenuEntry[] = [
        { type: "item", label: t("打开 Mod 文件夹…"), run: () => void chooseProject() },
        { type: "item", label: t("打开 Mod 集合…"), run: () => void openWorkspace() },
        { type: "separator" },
        {
            type: "item",
            label: t("保存当前文件"),
            shortcut: "Ctrl+S",
            disabled: !canSaveJson || isSaving,
            run: () => void saveCurrentJson()
        },
        {
            type: "item",
            label: t("从磁盘重新载入"),
            disabled: !project || isReloading,
            run: () => void reloadCurrentProject()
        },
        { type: "separator" },
        {
            type: "item",
            label: t("关闭标签页"),
            shortcut: "Ctrl+W",
            disabled: openPages.length <= 1,
            run: () => closePage(currentPage)
        },
        { type: "separator" },
        {
            type: "item",
            label: t("退出"),
            run: () => void window.acbricStudio.controlWindow("close")
        }
    ];
    const viewMenuEntries: MenuEntry[] = [
        {
            type: "item",
            label: t("命令面板…"),
            shortcut: "Ctrl+Shift+P",
            run: openCommandPalette
        },
        { type: "separator" },
        { type: "header", label: t("显示比例") },
        {
            type: "item",
            label: t("放大"),
            shortcut: "Ctrl+=",
            run: () => void changeDisplayScale(displayScale + 0.1)
        },
        {
            type: "item",
            label: t("缩小"),
            shortcut: "Ctrl+-",
            run: () => void changeDisplayScale(displayScale - 0.1)
        },
        {
            type: "item",
            label: t("重置显示比例"),
            shortcut: "Ctrl+0",
            checked: displayScale === 1,
            run: () => void changeDisplayScale(1)
        },
        { type: "separator" },
        { type: "header", label: t("颜色主题") },
        ...MONOKAI_THEME_OPTIONS.map((option): MenuEntry => ({
            type: "item",
            label: option.label,
            checked: monokaiTheme === option.id,
            run: () => setMonokaiTheme(option.id)
        })),
        { type: "separator" },
        { type: "header", label: t("界面语言") },
        ...APP_LANGUAGE_OPTIONS.map((option): MenuEntry => ({
            type: "item",
            label: option.label,
            checked: language === option.id,
            run: () => setLanguage(option.id)
        }))
    ];
    const helpMenuEntries: MenuEntry[] = [
        {
            type: "item",
            label: t("模组制作指南"),
            run: () => openHelpCenter("getting-started")
        },
        {
            type: "item",
            label: t("实体属性参考"),
            run: () => openHelpCenter("entity-properties")
        },
        { type: "separator" },
        {
            type: "item",
            label: t("快捷键参考"),
            run: () => setToast({ message: t(SHORTCUT_HINT), tone: "info" })
        },
        {
            type: "item",
            label: t("关于 Acbric Mod Studio"),
            run: () => openAbout()
        }
    ];
    const menuDefinitions = [
        { id: "file", label: t("文件"), entries: fileMenuEntries },
        { id: "view", label: t("查看"), entries: viewMenuEntries },
        { id: "help", label: t("帮助"), entries: helpMenuEntries }
    ];
    return (<div className="app-frame">
      <header className="titlebar">
        <div className="titlebar-left">
          <img className="titlebar-logo" src={appIconUrl} alt="" aria-hidden="true" draggable={false}/>
          <div className="titlebar-menus" ref={menuBarRef}>
            {menuDefinitions.map((menu) => (<div className="titlebar-menu" key={menu.id}>
                <button className={`titlebar-menu-button ${openMenu === menu.id ? "active" : ""}`} aria-haspopup="menu" aria-expanded={openMenu === menu.id} onClick={() => setOpenMenu((currentMenu) => currentMenu === menu.id ? null : menu.id)} onMouseEnter={() => {
                if (openMenu && openMenu !== menu.id) {
                    setOpenMenu(menu.id);
                }
            }}>
                  {menu.label}
                </button>
                {openMenu === menu.id && (<div className="menu-popup" role="menu">
                    {menu.entries.map((entry, index) => {
                    if (entry.type === "separator") {
                        return (<div className="menu-separator" role="separator" key={`separator-${index}`}/>);
                    }
                    if (entry.type === "header") {
                        return (<div className="menu-header" key={`header-${index}`}>
                            {entry.label}
                          </div>);
                    }
                    return (<button className="menu-item" role="menuitem" disabled={entry.disabled} key={`${entry.label}-${index}`} onClick={() => {
                            setOpenMenu(null);
                            entry.run();
                        }}>
                          <span className="menu-check">
                            {entry.checked && <Check size={13}/>}
                          </span>
                          <span className="menu-label">{entry.label}</span>
                          {entry.shortcut && (<span className="menu-shortcut">
                              {entry.shortcut}
                            </span>)}
                        </button>);
                })}
                  </div>)}
              </div>))}
          </div>
        </div>
        <div className="titlebar-center">
          <button className="command-center" title={t("打开命令面板 (Ctrl+Shift+P)")} onClick={openCommandPalette}>
            <Search size={13}/>
            <span>{project ? project.displayName : "Acbric Mod Studio"}</span>
            <kbd>Ctrl+K</kbd>
          </button>
        </div>
        <div className="window-controls">
          <button className="window-control" aria-label={t("最小化")} onClick={() => void window.acbricStudio.controlWindow("minimize")}>
            <Minus size={15}/>
          </button>
          <button className="window-control" aria-label={t("最大化")} onClick={() => void window.acbricStudio.controlWindow("maximize")}>
            <Maximize2 size={13}/>
          </button>
          <button className="window-control window-control-close" aria-label={t("关闭")} onClick={() => void window.acbricStudio.controlWindow("close")}>
            <X size={15}/>
          </button>
        </div>
      </header>

      <div className="app-body">
        <aside className="nav-rail">
          <nav className="navigation" aria-label={t("主导航")}>
            {NAVIGATION_ITEMS.map((item) => {
            const Icon = item.icon;
            return (<button key={item.id} className={`nav-button ${currentPage === item.id ? "active" : ""}`} title={`${t(item.label)}${item.shortcut ? ` (${item.shortcut})` : ""}`} aria-label={t(item.label)} aria-current={currentPage === item.id ? "page" : undefined} onClick={() => startTransition(() => navigateToPage(item.id))}>
                  <Icon size={22} strokeWidth={1.6}/>
                </button>);
        })}
          </nav>
          <div className="nav-bottom">
            <button className="nav-button" title={t("帮助与模组制作指南")} aria-label={t("帮助与模组制作指南")} onClick={() => openHelpCenter("getting-started")}>
              <BookOpen size={21} strokeWidth={1.6}/>
            </button>
            <button className={`nav-button game-data-button ${project?.gameDataPath ? "is-ready" : ""}`} title={project?.gameDataPath
            ? `${t("游戏数据已自动载入（只读）")}\n${project.gameDataPath}`
            : t("未找到游戏数据，点击手动选择")} aria-label={t("游戏数据")} onClick={() => void chooseGameData()}>
              <Database size={22} strokeWidth={1.6}/>
            </button>
          </div>
        </aside>

        <main className="workspace">
          <div className="workspace-tabs">
            <div className="workspace-tab-list" role="tablist" aria-label={t("已打开的页面")}>
              {project ? (openPages.map((page) => {
            const pageItem = NAVIGATION_ITEMS.find((item) => item.id === page);
            if (!pageItem) {
                return null;
            }
            const PageIcon = pageItem.icon;
            const isActive = page === currentPage;
            return (<div className={`workspace-tab ${isActive ? "active" : ""}`} key={page}>
                      <button className="workspace-tab-main" role="tab" aria-selected={isActive} onClick={() => startTransition(() => navigateToPage(page))}>
                        <PageIcon size={14}/>
                        <span>{t(pageItem.label)}</span>
                        {page === "content" &&
                    jsonDocument?.dirty && (<i className="workspace-tab-dirty" title={t("有未保存修改")}/>)}
                      </button>
                      {openPages.length > 1 && (<button className="workspace-tab-close" title={t("关闭{label}标签页 (Ctrl+W)", {
                        label: t(pageItem.label)
                    })} aria-label={t("关闭{label}标签页", {
                        label: t(pageItem.label)
                    })} onClick={() => closePage(page)}>
                          <X size={13}/>
                        </button>)}
                    </div>);
        })) : (<span className="workspace-tabs-placeholder">
                  {t("无打开的编辑器")}
                </span>)}
            </div>

            <div className="workspace-tab-actions">
              {currentPage === "content" && jsonDocument?.dirty && (<button className="tab-action-save" disabled={isSaving} title={t("保存当前文件 (Ctrl+S)")} onClick={() => void saveCurrentJson()}>
                  {isSaving ? (<LoaderCircle className="spin" size={13}/>) : (<Save size={13}/>)}
                  {t("保存")}
                </button>)}
              <button className="tab-action-icon" disabled={!project || isReloading} title={t("从磁盘重新载入工程")} aria-label={t("从磁盘重新载入工程")} onClick={() => void reloadCurrentProject()}>
                {isReloading ? (<LoaderCircle className="spin" size={14}/>) : (<RefreshCw size={14}/>)}
              </button>
              <button className="tab-action-button" title={t("打开 Mod 文件夹")} onClick={() => void chooseProject()}>
                <FolderOpen size={14}/>
                {t("打开 Mod")}
              </button>
              <span className="tab-action-divider" aria-hidden="true"/>
              <label className="tab-action-select" title={t("颜色主题")}>
                <Palette size={13}/>
                <select value={monokaiTheme} onChange={(event) => setMonokaiTheme(event.target.value as MonokaiThemeVariant)}>
                  {MONOKAI_THEME_OPTIONS.map((option) => (<option value={option.id} key={option.id}>
                      {option.label}
                    </option>))}
                </select>
              </label>
              <label className="tab-action-select" title={t("显示比例")}>
                <ZoomIn size={13}/>
                <select value={displayScale} onChange={(event) => void changeDisplayScale(Number(event.target.value))}>
                  {DISPLAY_SCALE_OPTIONS.map((scale) => (<option value={scale} key={scale}>
                      {Math.round(scale * 100)}%
                    </option>))}
                </select>
              </label>
            </div>
          </div>

          <section className="page-surface">
            {isLoading ? (<div className="center-state">
                <LoaderCircle className="spin" size={28}/>
                <p>{t("正在读取 Mod 工程…")}</p>
              </div>) : project ? (openPages.map((page) => (<div className="workspace-page" key={`${page}:${dataRevision}`} hidden={page !== currentPage}>
                  {renderPage(page)}
                </div>))) : (<div className="welcome-state">
                <div className="welcome-mark">
                  <img src={appIconUrl} alt="" aria-hidden="true"/>
                </div>
                <span className="eyebrow">ACBRIC MOD STUDIO</span>
                <h2>{t("从一个 Mod 文件夹开始")}</h2>
                <p>
                  {t("编辑器直接读取现有 JSON、PNG 与文本资源，不建立会覆盖原目录的第二套工程。")}
                </p>
                <button className="button button-primary button-large" onClick={() => void chooseProject()}>
                  <FolderOpen size={17}/>
                  {t("选择 Mod 文件夹")}
                </button>
                <button className="button" onClick={() => void openWorkspace()}>
                  <PackagePlus size={17}/>
                  {t("打开 Mod 集合")}
                </button>
                <p className="welcome-credits">
                  {t("作者：@AlchemistCat · 图标鸣谢：@飞天大鱿鱼")}
                </p>
              </div>)}
          </section>
        </main>
      </div>

      <footer className="statusbar">
        <div className="statusbar-group">
          <button className="statusbar-item" title={t("当前 Mod 工程")} onClick={() => startTransition(() => navigateToPage("overview"))}>
            <Boxes size={13}/>
            <span>
              {project
            ? workspaceProjects.length > 1
                ? `${workspaceProjects.length} ${t("个 MOD")} · ${project.displayName}`
                : project.displayName
            : t("未打开工程")}
            </span>
          </button>
          {project && (<button className="statusbar-item" title={t("查看工程校验结果")} onClick={() => startTransition(() => navigateToPage("validation"))}>
              <CircleAlert size={13}/>
              <span>{project.counts.errors}</span>
              <AlertTriangle size={13}/>
              <span>{project.counts.warnings}</span>
            </button>)}
          {project && (<span className="statusbar-item" title={t("内容条目与 JSON 文件数量")}>
              {t("{entities} 条目 · {files} 文件", {
                entities: formatCount(project.counts.entityRecords),
                files: project.counts.jsonFiles
            })}
            </span>)}
          {jsonDocument?.dirty && (<span className="statusbar-item statusbar-dirty" title={t("当前文件有未保存修改")}>
              <i className="statusbar-dot"/>
              {t("未保存")}
            </span>)}
        </div>
        <div className="statusbar-group statusbar-right">
          <span className="statusbar-item" title={t("当前页面")}>
            {t(currentPageItem?.label || "")}
          </span>
          <span className="statusbar-item" title={t("文件编码")}>
            UTF-8
          </span>
          <span className="statusbar-item" title={t("当前颜色主题")}>
            {currentThemeOption?.label || monokaiTheme}
          </span>
          <span className="statusbar-item" title={t("显示比例")}>
            {Math.round(displayScale * 100)}%
          </span>
          <button className="statusbar-item" title={t("切换界面语言")} onClick={() => setLanguage(language === "zh" ? "en" : "zh")}>
            {language === "zh" ? "English" : "简体中文"}
          </button>
        </div>
      </footer>

      {paletteOpen && (<div className="command-palette-backdrop" onMouseDown={closeCommandPalette}>
          <section className="command-palette" role="dialog" aria-label={t("命令面板")} onMouseDown={(event) => event.stopPropagation()}>
            <div className="command-palette-input-row">
              <Search size={15}/>
              <input autoFocus value={paletteQuery} placeholder={t("输入命令或搜索页面")} aria-label={t("命令面板输入")} onChange={(event) => {
                setPaletteQuery(event.target.value);
                setPaletteIndex(0);
            }} onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                    event.preventDefault();
                    movePaletteSelection(1);
                }
                else if (event.key === "ArrowUp") {
                    event.preventDefault();
                    movePaletteSelection(-1);
                }
                else if (event.key === "Enter") {
                    event.preventDefault();
                    const command = filteredPaletteCommands[activePaletteIndex];
                    if (command && !command.disabled) {
                        runPaletteCommand(command);
                    }
                }
                else if (event.key === "Escape") {
                    event.preventDefault();
                    closeCommandPalette();
                }
            }}/>
            </div>
            <div className="command-palette-list" role="listbox">
              {filteredPaletteCommands.map((command, index) => (<button className={`command-palette-item ${index === activePaletteIndex ? "active" : ""}`} key={command.id} role="option" aria-selected={index === activePaletteIndex} disabled={command.disabled} onMouseEnter={() => setPaletteIndex(index)} onClick={() => {
                    if (!command.disabled) {
                        runPaletteCommand(command);
                    }
                }}>
                  <span className="command-palette-group">
                    {command.group}
                  </span>
                  <span className="command-palette-label">
                    {command.label}
                  </span>
                  {command.shortcut && <kbd>{command.shortcut}</kbd>}
                </button>))}
              {filteredPaletteCommands.length === 0 && (<div className="command-palette-empty">{t("没有匹配的命令")}</div>)}
            </div>
          </section>
        </div>)}

      {helpCenterOpen && (<HelpCenter initialChapterId={helpChapterId} initialEntityType={helpEntityType} onClose={() => setHelpCenterOpen(false)} onOpenExternal={(url) => void window.acbricStudio.openExternal(url)}/>)}

      {aboutOpen && (<div className="about-backdrop" onMouseDown={() => setAboutOpen(false)}>
          <section className="about-dialog" role="dialog" aria-modal="true" aria-label={t("关于 Acbric Mod Studio")} onMouseDown={(event) => event.stopPropagation()}>
            <button className="icon-button about-close" title={t("关闭")} aria-label={t("关闭")} onClick={() => setAboutOpen(false)}>
              <X size={16}/>
            </button>
            <div className="about-mark">
              <img src={appIconUrl} alt="" aria-hidden="true"/>
            </div>
            <span className="eyebrow">ACBRIC MOD STUDIO</span>
            <h2>{t("关于 Acbric Mod Studio")}</h2>
            <p className="about-version">
              v0.1.0 · {t("面向《Airships: Conquer the Skies》的 Mod 内容编辑器")}
            </p>
            <div className="about-credits">
              <div>
                <small>{t("作者")}</small>
                <strong>@AlchemistCat</strong>
              </div>
              <div>
                <small>{t("图标作者鸣谢")}</small>
                <strong>@飞天大鱿鱼</strong>
              </div>
            </div>
            <p className="about-note">
              {t("感谢所有为本项目提供建议、测试与素材的创作者。")}
            </p>
            <button className="button button-primary" onClick={() => setAboutOpen(false)}>
              {t("关闭")}
            </button>
          </section>
        </div>)}

      {toast && (<div className={`toast toast-${toast.tone}`}>
          <span>{toast.message}</span>
          <button aria-label={t("关闭提示")} onClick={() => setToast(null)}>
            <X size={14}/>
          </button>
        </div>)}
    </div>);
}
export default App;
