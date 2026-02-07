import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { forwardRef, useEffect, useRef } from "react";

interface HTMLRendererProps {
  content: string;
  className?: string;
}

export const HTMLRenderer = forwardRef<HTMLDivElement, HTMLRendererProps>(
  ({ content, className }, ref) => {
    const iframeRef = useRef<HTMLIFrameElement>(null);

    useEffect(() => {
      const iframe = iframeRef.current;
      if (!iframe) return;

      const iframeDoc =
        iframe.contentDocument || iframe.contentWindow?.document;
      if (!iframeDoc) return;

      // Write the HTML content to the iframe
      iframeDoc.open();
      iframeDoc.write(content);
      iframeDoc.close();

      // Auto-resize iframe to content height
      const resizeIframe = () => {
        if (iframeDoc.body) {
          const height = iframeDoc.body.scrollHeight;
          iframe.style.height = `${height}px`;
        }
      };

      // Initial resize
      resizeIframe();

      // Watch for content changes
      const observer = new MutationObserver(resizeIframe);
      if (iframeDoc.body) {
        observer.observe(iframeDoc.body, {
          childList: true,
          subtree: true,
          attributes: true,
        });
      }

      return () => {
        observer.disconnect();
      };
    }, [content]);

    return (
      <ScrollArea
        className={cn("w-full h-full rounded-md relative", className)}
      >
        <div ref={ref} className="w-full">
          <iframe
            ref={iframeRef}
            title="HTML Preview"
            sandbox="allow-scripts allow-same-origin"
            className="w-full border-0 rounded-md bg-white dark:bg-gray-900 min-h-[400px]"
          />
        </div>
      </ScrollArea>
    );
  }
);

HTMLRenderer.displayName = "HTMLRenderer";
