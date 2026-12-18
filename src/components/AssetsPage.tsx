import { useMemo, useState } from "react";
import { FolderOpen, Image as ImageIcon, Maximize2, Search, X } from "lucide-react";
import type { ImageSummary, ProjectSummary } from "../types";
import { formatBytes, formatDate } from "../lib/format";
import { useI18n } from "../lib/i18n";
interface AssetsPageProps {
    project: ProjectSummary;
}
export default function AssetsPage({ project }: AssetsPageProps) {
    const { t } = useI18n();
    const [searchText, setSearchText] = useState("");
    const [selectedFolder, setSelectedFolder] = useState("all");
    const [selectedImage, setSelectedImage] = useState<ImageSummary | null>(null);
    const [imageDimensions, setImageDimensions] = useState("");
    const folders = useMemo(() => {
        const counts = new Map<string, number>();
        for (const image of project.images) {
            counts.set(image.directory, (counts.get(image.directory) || 0) + 1);
        }
        return [...counts.entries()]
            .map(([name, count]) => ({ name, count }))
            .sort((left, right) => right.count - left.count);
    }, [project.images]);
    const filteredImages = useMemo(() => {
        const normalizedSearch = searchText.trim().toLocaleLowerCase("zh-CN");
        return project.images.filter((image) => {
            if (selectedFolder !== "all" && image.directory !== selectedFolder) {
                return false;
            }
            return (normalizedSearch === "" ||
                image.fileName.toLocaleLowerCase("zh-CN").includes(normalizedSearch) ||
                image.relativePath.toLocaleLowerCase("zh-CN").includes(normalizedSearch));
        });
    }, [project.images, searchText, selectedFolder]);
    function showImage(image: ImageSummary) {
        setSelectedImage(image);
        setImageDimensions("");
    }
    return (<div className="assets-page page-scroll">
      <div className="asset-page-heading">
        <div>
          <span className="eyebrow">IMAGE LIBRARY</span>
          <h2>{t("图片与图集")}</h2>
          <p>{t("只列出 Mod 自身资源，游戏生成目录 generated 不参与扫描。")}</p>
        </div>
        <div className="entity-search wide">
          <Search size={16}/>
          <input value={searchText} placeholder={t("搜索图片名称或路径")} onChange={(event) => setSearchText(event.target.value)}/>
        </div>
      </div>

      <div className="asset-filter-row">
        <button className={selectedFolder === "all" ? "active" : ""} onClick={() => setSelectedFolder("all")}>
          {t("全部")} <span>{project.images.length}</span>
        </button>
        {folders.map((folder) => (<button key={folder.name} className={selectedFolder === folder.name ? "active" : ""} onClick={() => setSelectedFolder(folder.name)}>
            {t(folder.name)} <span>{folder.count}</span>
          </button>))}
      </div>

      <div className="asset-grid">
        {filteredImages.map((image) => (<button className="asset-card" key={image.relativePath} onClick={() => showImage(image)}>
            <span className="asset-thumbnail checkerboard">
              <img src={image.url} alt={image.fileName} loading="lazy"/>
              <span className="asset-open-icon">
                <Maximize2 size={15}/>
              </span>
            </span>
            <span className="asset-info">
              <strong>{image.fileName}</strong>
              <small>
                {t(image.directory)} · {formatBytes(image.byteSize)}
              </small>
            </span>
          </button>))}
      </div>

      {filteredImages.length === 0 && (<div className="empty-editor-state">
          <ImageIcon size={28}/>
          <p>{t("没有符合条件的图片。")}</p>
        </div>)}

      {selectedImage && (<div className="modal-backdrop" onMouseDown={() => setSelectedImage(null)}>
          <section className="asset-modal" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="eyebrow">IMAGE PREVIEW</span>
                <h3>{selectedImage.fileName}</h3>
              </div>
              <button className="icon-button" onClick={() => setSelectedImage(null)} aria-label={t("关闭")}>
                <X size={17}/>
              </button>
            </div>
            <div className="asset-preview checkerboard">
              <img src={selectedImage.url} alt={selectedImage.fileName} onLoad={(event) => setImageDimensions(`${event.currentTarget.naturalWidth} × ${event.currentTarget.naturalHeight}`)}/>
            </div>
            <div className="asset-detail-strip">
              <span>
                <small>{t("尺寸")}</small>
                <strong>{imageDimensions || t("读取中")}</strong>
              </span>
              <span>
                <small>{t("文件大小")}</small>
                <strong>{formatBytes(selectedImage.byteSize)}</strong>
              </span>
              <span>
                <small>{t("修改时间")}</small>
                <strong>{formatDate(selectedImage.modifiedAt)}</strong>
              </span>
            </div>
            <div className="modal-path">
              <code>{selectedImage.relativePath}</code>
              <button className="mini-button" onClick={() => void window.acbricStudio.openProjectFolder(selectedImage.relativePath)}>
                <FolderOpen size={14}/>
                {t("在目录中显示")}
              </button>
            </div>
          </section>
        </div>)}
    </div>);
}
