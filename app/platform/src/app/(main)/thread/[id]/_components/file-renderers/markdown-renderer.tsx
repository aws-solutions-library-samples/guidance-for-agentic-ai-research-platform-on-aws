import { Response } from "@/components/ai-elements/response";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { Download, Maximize2 } from "lucide-react";
import { forwardRef, useRef, useState } from "react";

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

export const MarkdownRenderer = forwardRef<
  HTMLDivElement,
  MarkdownRendererProps
>((props, ref) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  const handleDownloadPDF = () => {
    const printContent = printRef.current;
    if (!printContent) return;

    // Create a new window for printing
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    // Get all stylesheets from the current document
    const styles = Array.from(document.styleSheets)
      .map((styleSheet) => {
        try {
          return Array.from(styleSheet.cssRules)
            .map((rule) => rule.cssText)
            .join("\n");
        } catch (e) {
          // Handle CORS errors for external stylesheets
          return "";
        }
      })
      .join("\n");

    // Write the HTML content
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Download Markdown as PDF</title>
          <style>
            ${styles}
            @media print {
              body {
                margin: 0;
                padding: 20px;
              }
              @page {
                margin: 1cm;
              }
            }
          </style>
        </head>
        <body>
          ${printContent.innerHTML}
        </body>
      </html>
    `);
    printWindow.document.close();

    // Wait for content to load then trigger print
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  return (
    <>
      <div className="relative w-full h-full">
        <ScrollArea
          className={cn("w-full h-full rounded-md relative", props.className)}
        >
          <div ref={ref}>
            <Response>{props.content}</Response>
          </div>
        </ScrollArea>

        {/* Fullscreen Button */}
        <Button
          variant="outline"
          size="icon"
          className="absolute top-2 right-2 z-10"
          onClick={() => setIsFullscreen(true)}
          title="View fullscreen"
        >
          <Maximize2 className="h-4 w-4" />
        </Button>
      </div>

      {/* Fullscreen Dialog */}
      <Dialog open={isFullscreen} onOpenChange={setIsFullscreen}>
        <DialogContent className="max-w-7xl w-full h-[90vh] flex flex-col">
          <DialogHeader className="flex-shrink-0">
            <div className="flex items-center justify-between">
              <DialogTitle>Markdown Preview</DialogTitle>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadPDF}
                className="ml-auto mr-8"
              >
                <Download className="h-4 w-4 mr-2" />
                Download PDF
              </Button>
            </div>
          </DialogHeader>

          <ScrollArea className="flex-1 w-full rounded-md border p-4">
            <div ref={printRef}>
              <Response>{props.content}</Response>
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </>
  );
});
