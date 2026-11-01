import ReactMarkdown, { defaultUrlTransform, type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

/** Only http(s), mailto and same-site relative links are allowed; everything else is dropped. */
export function safeUrl(url: string): string {
  const u = defaultUrlTransform(url.trim());
  if (!u) return "";
  if (/^(https?:|mailto:)/i.test(u) || u.startsWith("/") || u.startsWith("#")) return u;
  return "";
}

export function isExternal(href: string) {
  return /^https?:\/\//i.test(href);
}

const components: Components = {
  h1: ({ children }) => <h2 className="mt-10 text-2xl font-extrabold">{children}</h2>,
  h2: ({ children }) => <h2 className="mt-10 text-2xl font-extrabold leading-tight">{children}</h2>,
  h3: ({ children }) => <h3 className="mt-6 text-lg font-bold">{children}</h3>,
  h4: ({ children }) => <h4 className="mt-4 font-bold">{children}</h4>,
  p: ({ children }) => <p className="mt-3 leading-relaxed">{children}</p>,
  ul: ({ children }) => <ul className="mt-3 list-disc space-y-1.5 pl-6">{children}</ul>,
  ol: ({ children }) => <ol className="mt-3 list-decimal space-y-1.5 pl-6">{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  hr: () => <hr className="my-8 border-border" />,
  strong: ({ children }) => <strong className="font-bold">{children}</strong>,
  a: ({ href, children }) => {
    const h = href ?? "";
    if (!h) return <span>{children}</span>;
    return isExternal(h) ? (
      <a href={h} target="_blank" rel="noopener noreferrer nofollow" className="break-words font-semibold text-primary underline">{children}</a>
    ) : (
      <a href={h} className="break-words font-semibold text-primary underline">{children}</a>
    );
  },
  img: () => null,
};

/** Renders untrusted Markdown safely: raw HTML is never rendered, images are ignored, unsafe URLs are removed. */
export function SafeMarkdown({ children }: { children: string }) {
  return (
    <div className="break-words text-base text-foreground">
      <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml urlTransform={safeUrl} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
