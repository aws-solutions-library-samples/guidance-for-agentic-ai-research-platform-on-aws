import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { forwardRef, useEffect, useState } from "react";

interface PDFRendererProps {
  content: string;
  className?: string;
}

export const PDFRenderer = forwardRef<HTMLDivElement, PDFRendererProps>(
  ({ content, className }, ref) => {
    const [pdfUrl, setPdfUrl] = useState<string>("");

    useEffect(() => {
      // Check if content exists
      if (!content) {
        setPdfUrl("");
        return;
      }

      // Check if content is already a URL
      if (content.startsWith("http://") || content.startsWith("https://")) {
        setPdfUrl(content);
        return;
      }

      // Check if content is a data URL
      if (content.startsWith("data:")) {
        setPdfUrl(content);
        return;
      }

      // Assume content is base64 encoded
      let base64Content = content;

      // Remove data URL prefix if present
      if (content.includes("base64,")) {
        base64Content = content.split("base64,")[1];
      }

      // Create data URL from base64
      const dataUrl = `data:application/pdf;base64,${base64Content}`;
      setPdfUrl(dataUrl);

      // Cleanup function
      return () => {
        // If we created a blob URL, revoke it
        if (pdfUrl.startsWith("blob:")) {
          URL.revokeObjectURL(pdfUrl);
        }
      };
    }, [content]);

    return (
      <ScrollArea
        className={cn("w-full h-full rounded-md relative", className)}
      >
        <div ref={ref} className="w-full h-full">
          {pdfUrl ? (
            <object
              data={pdfUrl}
              type="application/pdf"
              className="w-full h-full min-h-[600px] rounded-md"
            >
              <iframe
                src={pdfUrl}
                title="PDF Preview"
                className="w-full h-full min-h-[600px] border-0 rounded-md"
              />
            </object>
          ) : (
            <div className="flex items-center justify-center h-[600px] text-muted-foreground">
              Loading PDF...
            </div>
          )}
        </div>
      </ScrollArea>
    );
  }
);

PDFRenderer.displayName = "PDFRenderer";
