import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { $api } from "@/lib/orpc";
import { cn } from "@/lib/utils";
import { convertMarkdownToDocx } from "@mohtasham/md-to-docx";
import {
  ArrowClockwiseIcon,
  DownloadIcon,
  FileIcon,
  FolderIcon,
  SpinnerIcon,
  UploadIcon,
} from "@phosphor-icons/react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ChevronDownIcon, FileTextIcon, Loader } from "lucide-react";
import { useParams } from "next/navigation";
import { Fragment, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

// Helper to determine if a file should be treated as binary
const isBinaryFile = (mimeType: string): boolean => {
  // Text-based MIME types that should use text encoding
  const textTypes = [
    "text/",
    "application/json",
    "application/xml",
    "application/javascript",
    "application/typescript",
    "application/x-yaml",
    "application/x-sh",
  ];

  return !textTypes.some((type) => mimeType.startsWith(type));
};

// Helper to convert ArrayBuffer to base64
const arrayBufferToBase64 = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
};

import { HTMLRenderer } from "./file-renderers/html-renderer";
import { MarkdownRenderer } from "./file-renderers/markdown-renderer";
import { PDFRenderer } from "./file-renderers/pdf-renderer";

interface FileExplorerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function FileExplorerModal({
  open,
  onOpenChange,
}: FileExplorerModalProps) {
  const params = useParams();
  const threadId = params.id as string;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [modalView, setModalView] = useState<"file-explorer" | "file-view">(
    "file-explorer"
  );
  const [currentPath, setCurrentPath] = useState("");
  const [selectedFile, setSelectedFile] = useState<{
    content: string;
    mimetype?: string;
    name?: string;
    path?: string;
  } | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);
  const [uploading, setUploading] = useState(false);
  const printContentRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, refetch, isRefetching } = useQuery(
    $api.files.listFiles.queryOptions({
      input: { threadId: threadId, directoryPath: currentPath },
    })
  );

  const loadFile = useMutation($api.files.viewFile.mutationOptions({}));
  const uploadFiles = useMutation($api.files.uploadFiles.mutationOptions({}));

  const breadcrumbSegments = useMemo(() => {
    if (!currentPath) {
      return [] as Array<{ label: string; path: string }>;
    }

    const normalizedPath = currentPath.replace(/\\/g, "/");
    const segments = normalizedPath.split("/").filter(Boolean);
    const isAbsolute = normalizedPath.startsWith("/");

    let accumulated = isAbsolute ? "/" : "";

    return segments.map((segment) => {
      if (accumulated === "/") {
        accumulated = `/${segment}`;
      } else if (accumulated) {
        accumulated = `${accumulated}/${segment}`;
      } else {
        accumulated = segment;
      }

      return {
        label: decodeURIComponent(segment),
        path: accumulated,
      };
    });
  }, [currentPath]);

  const handleFileClick = async (file: any) => {
    const sanitizedPath = (file?.uri as string | undefined)?.replace(
      /^file:\/\/\//,
      ""
    );

    if (file?.description === "Directory" && sanitizedPath) {
      setModalView("file-explorer");
      setCurrentPath(sanitizedPath);
      return;
    }

    if (file?.description === "File" && sanitizedPath) {
      setLoadingFile(true);
      setModalView("file-view");

      try {
        const response = await loadFile.mutateAsync({
          filePath: sanitizedPath,
          threadId: threadId,
        });

        setSelectedFile({
          content: response?.content?.text as string,
          mimetype: file?.mimetype || file?.mimeType || file?.mediaType,
          name: file?.name,
          path: sanitizedPath,
        });
      } finally {
        setLoadingFile(false);
      }
    }
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files;
    if (!selectedFiles || selectedFiles.length === 0) return;

    setUploading(true);

    try {
      // Read file contents with appropriate encoding
      const filesToUpload = await Promise.all(
        Array.from(selectedFiles).map(async (file) => {
          // Construct the destination path
          const destinationPath = currentPath
            ? `${currentPath}/${file.name}`
            : file.name;

          // Determine if file is binary based on MIME type
          const mimeType = file.type || "application/octet-stream";
          const isBinary = isBinaryFile(mimeType);

          let content: string;
          if (isBinary) {
            // Read binary files as base64
            const arrayBuffer = await file.arrayBuffer();
            content = arrayBufferToBase64(arrayBuffer);
          } else {
            // Read text files as text
            content = await file.text();
          }

          return {
            content: content,
            name: file.name,
            path: destinationPath,
            isBase64: isBinary,
          };
        })
      );

      await uploadFiles.mutateAsync({
        threadId: threadId,
        files: filesToUpload,
      });

      toast.success(`${filesToUpload.length} file(s) uploaded successfully`);

      // Refresh the file list
      refetch();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to upload files"
      );
    } finally {
      setUploading(false);
      // Reset the input
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleDownload = () => {
    if (!selectedFile) return;

    // Get the filename from the selected file
    const fileName = selectedFile.name || "download.txt";

    // Create a blob from the content
    const blob = new Blob([selectedFile.content], {
      type: selectedFile.mimetype || "text/plain",
    });

    // Create a temporary URL and trigger download
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();

    // Cleanup
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadAsDocx = async () => {
    if (!selectedFile) return;

    try {
      // Configure professional styling options with Calibri font
      const options = {
        documentType: "document" as const,
        style: {
          // Font sizes (in half-points, so 24 = 12pt)
          titleSize: 32, // 16pt for titles
          heading1Size: 28, // 14pt for H1
          heading2Size: 26, // 13pt for H2
          heading3Size: 24, // 12pt for H3
          heading4Size: 22, // 11pt for H4
          heading5Size: 20, // 10pt for H5
          paragraphSize: 22, // 11pt for paragraphs
          listItemSize: 22, // 11pt for list items
          codeBlockSize: 20, // 10pt for code blocks
          blockquoteSize: 22, // 11pt for blockquotes

          // Spacing (in twips: 1/20th of a point)
          headingSpacing: 240, // 12pt spacing
          paragraphSpacing: 120, // 6pt spacing
          lineSpacing: 1.15, // 115% line spacing for better readability

          // Alignment
          paragraphAlignment: "JUSTIFIED" as const,
          heading1Alignment: "LEFT" as const,
          heading2Alignment: "LEFT" as const,
          heading3Alignment: "LEFT" as const,
          heading4Alignment: "LEFT" as const,
          heading5Alignment: "LEFT" as const,
          blockquoteAlignment: "LEFT" as const,

          // Table of Contents styling
          tocFontSize: 24, // 12pt for TOC
          tocHeading1FontSize: 26, // 13pt for TOC H1
          tocHeading1Bold: true,
          tocHeading1Italic: false,
          tocHeading2FontSize: 24, // 12pt for TOC H2
          tocHeading2Bold: true,
          tocHeading2Italic: false,
          tocHeading3FontSize: 22, // 11pt for TOC H3
          tocHeading3Bold: false,
          tocHeading3Italic: false,
          tocHeading4FontSize: 20, // 10pt for TOC H4
          tocHeading4Bold: false,
          tocHeading4Italic: false,
          tocHeading5FontSize: 18, // 9pt for TOC H5
          tocHeading5Bold: false,
          tocHeading5Italic: false,

          // Direction
          direction: "LTR" as const,
        },
      };

      // Convert markdown to DOCX with styling
      const docxBlob = await convertMarkdownToDocx(
        selectedFile.content,
        options
      );

      // Get the filename and replace extension with .docx
      const fileName = selectedFile.name || "download.md";
      const docxFileName = fileName.replace(/\.[^/.]+$/, "") + ".docx";

      // Create a temporary URL and trigger download
      const url = URL.createObjectURL(docxBlob);
      const link = document.createElement("a");
      link.href = url;
      link.download = docxFileName;
      document.body.appendChild(link);
      link.click();

      // Cleanup
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success("Converted to Word document successfully");
    } catch (error) {
      console.error("Error converting to DOCX:", error);
      toast.error("Failed to convert to Word document");
    }
  };

  const handleDownloadAsPDF = async () => {
    if (!selectedFile || !printContentRef.current) return;

    try {
      // Create a new window for printing
      const printWindow = window.open("", "_blank");
      if (!printWindow) {
        toast.error("Please allow popups to download PDF");
        return;
      }

      const content = printContentRef.current.innerHTML;
      const fileName =
        selectedFile.name?.replace(/\.[^/.]+$/, "") || "document";

      // Write the HTML content with proper styling
      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>${fileName}</title>
            <style>
              @media print {
                body {
                  margin: 0;
                  padding: 20px;
                  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                }
                @page {
                  margin: 20mm;
                  size: letter;
                }
              }
              body {
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                line-height: 1.6;
                color: #000;
                padding: 20px;
                max-width: 800px;
                margin: 0 auto;
              }
              h1, h2, h3, h4, h5, h6 {
                margin-top: 24px;
                margin-bottom: 16px;
                font-weight: 600;
                line-height: 1.25;
                color: #000;
              }
              h1 { font-size: 2em; border-bottom: 1px solid #eee; padding-bottom: 8px; }
              h2 { font-size: 1.5em; border-bottom: 1px solid #eee; padding-bottom: 8px; }
              h3 { font-size: 1.25em; }
              h4 { font-size: 1em; }
              h5 { font-size: 0.875em; }
              h6 { font-size: 0.85em; color: #666; }
              p { margin-bottom: 16px; }
              code {
                background-color: #f6f8fa;
                padding: 2px 6px;
                border-radius: 3px;
                font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
                font-size: 85%;
              }
              pre {
                background-color: #f6f8fa;
                padding: 16px;
                border-radius: 6px;
                overflow-x: auto;
                margin-bottom: 16px;
              }
              pre code {
                background-color: transparent;
                padding: 0;
              }
              blockquote {
                border-left: 4px solid #ddd;
                padding-left: 16px;
                margin-left: 0;
                color: #666;
              }
              ul, ol {
                margin-bottom: 16px;
                padding-left: 2em;
              }
              li {
                margin-bottom: 4px;
              }
              table {
                border-collapse: collapse;
                width: 100%;
                margin-bottom: 16px;
              }
              table th, table td {
                border: 1px solid #ddd;
                padding: 8px;
                text-align: left;
              }
              table th {
                background-color: #f6f8fa;
                font-weight: 600;
              }
              a {
                color: #0366d6;
                text-decoration: none;
              }
              img {
                max-width: 100%;
                height: auto;
              }
            </style>
          </head>
          <body>
            ${content}
          </body>
        </html>
      `);

      printWindow.document.close();

      // Wait for content to load, then trigger print
      printWindow.onload = () => {
        setTimeout(() => {
          printWindow.print();
          // Don't close the window automatically, let user see the preview
        }, 250);
      };

      toast.success("Opening print dialog - select 'Save as PDF'");
    } catch (error) {
      console.error("Error preparing PDF:", error);
      toast.error("Failed to prepare PDF");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="min-w-[90%] min-h-[90%] max-h-[90%] p-0">
        <div className="mb-2 flex flex-col">
          <DialogHeader className="contents space-y-0 text-left">
            <DialogTitle className="border-b px-6 py-4 text-base">
              Workspace Files
            </DialogTitle>
          </DialogHeader>
          <div className="border-b w-full flex items-center justify-between py-2 px-6">
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink
                    className="flex items-center gap-1 cursor-pointer"
                    onClick={() => {
                      setCurrentPath("");
                      setModalView("file-explorer");
                    }}
                  >
                    <FolderIcon size={16} />
                    <span className="text-sm">Home</span>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                {breadcrumbSegments.map((segment, index) => (
                  <Fragment key={segment.path}>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                      <BreadcrumbLink
                        className="max-w-[12ch] truncate cursor-pointer"
                        onClick={() => {
                          setCurrentPath(segment.path);
                          setModalView("file-explorer");
                        }}
                      >
                        {segment.label}
                      </BreadcrumbLink>
                    </BreadcrumbItem>
                  </Fragment>
                ))}
                {modalView === "file-view" && selectedFile?.name && (
                  <Fragment>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                      <BreadcrumbPage className="max-w-[40ch] truncate">
                        {selectedFile.name}
                      </BreadcrumbPage>
                    </BreadcrumbItem>
                  </Fragment>
                )}
              </BreadcrumbList>
            </Breadcrumb>
            <div className="flex items-center gap-2">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                multiple
                className="hidden"
              />
              {modalView === "file-explorer" ? (
                <Button
                  variant={"outline"}
                  onClick={handleUploadClick}
                  disabled={uploading}
                >
                  {uploading ? (
                    <SpinnerIcon className="animate-spin" />
                  ) : (
                    <UploadIcon />
                  )}
                  Upload
                </Button>
              ) : selectedFile?.mimetype === "text/markdown" ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" disabled={!selectedFile}>
                      <DownloadIcon />
                      Download
                      <ChevronDownIcon
                        className="-me-1 opacity-60"
                        size={16}
                        aria-hidden="true"
                      />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    <DropdownMenuItem onClick={handleDownload}>
                      <FileTextIcon
                        size={16}
                        className="opacity-60"
                        aria-hidden="true"
                      />
                      Download as Markdown
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleDownloadAsDocx}>
                      <FileTextIcon
                        size={16}
                        className="opacity-60"
                        aria-hidden="true"
                      />
                      Download as Word
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={handleDownloadAsPDF}>
                      <FileTextIcon
                        size={16}
                        className="opacity-60"
                        aria-hidden="true"
                      />
                      Download as PDF
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <Button
                  variant={"outline"}
                  onClick={handleDownload}
                  disabled={!selectedFile}
                >
                  <DownloadIcon />
                  Download
                </Button>
              )}
              <Button variant={"outline"} onClick={() => refetch()}>
                <ArrowClockwiseIcon
                  className={cn([isRefetching ? "animate-spin" : ""])}
                />
                Reload
              </Button>
            </div>
          </div>
          {modalView === "file-explorer" ? (
            <div className="flex-1 overflow-hidden">
              {isLoading ? (
                <div className="h-full w-full flex items-center justify-center">
                  <Loader className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : data?.files && data.files.length > 0 ? (
                <ScrollArea className="h-full">
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 p-6">
                    {data.files.map((file) => (
                      <button
                        key={file.uri}
                        onClick={() => {
                          handleFileClick(file);
                        }}
                        className="flex flex-col items-center p-4 rounded-lg border border-border bg-background hover:bg-muted/30 transition-colors group"
                      >
                        <div className="w-14 h-14 flex items-center justify-center mb-2">
                          {file.description === "Directory" ? (
                            <FolderIcon className="h-10 w-10 text-blue-500" />
                          ) : (
                            <FileIcon className="h-8 w-8 text-muted-foreground group-hover:text-foreground transition-colors" />
                          )}
                        </div>
                        <span className="text-xs text-center font-medium truncate w-full px-1">
                          {file.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </ScrollArea>
              ) : (
                <div className="h-full w-full flex flex-col items-center justify-center text-muted-foreground">
                  <FolderIcon className="h-16 w-16 mb-3 opacity-20" />
                  <p className="text-sm">No files found</p>
                </div>
              )}
            </div>
          ) : (
            <div>
              {loadingFile ? (
                <div className="flex w-full h-full items-center justify-center mt-6 gap-2">
                  <SpinnerIcon className="animate-spin" />
                  <div>Loading File</div>
                </div>
              ) : selectedFile ? (
                <div className="p-4">
                  {selectedFile.mimetype === "text/html" ? (
                    <HTMLRenderer content={selectedFile.content} />
                  ) : selectedFile.mimetype === "application/pdf" ? (
                    <PDFRenderer
                      ref={printContentRef}
                      content={selectedFile.content}
                    />
                  ) : selectedFile.mimetype === "text/markdown" ? (
                    <MarkdownRenderer
                      ref={printContentRef}
                      content={selectedFile.content}
                    />
                  ) : (
                    <MarkdownRenderer
                      ref={printContentRef}
                      content={selectedFile.content}
                    />
                  )}
                </div>
              ) : null}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
