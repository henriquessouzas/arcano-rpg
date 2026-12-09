import { Children, isValidElement, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { headingIds, plainText } from "./text";

/** Texto de um nó React (para gerar o id do título). */
function textOf(node: ReactNode): string {
  return Children.toArray(node)
    .map((child) => {
      if (typeof child === "string" || typeof child === "number") return String(child);
      if (isValidElement<{ children?: ReactNode }>(child)) return textOf(child.props.children);
      return "";
    })
    .join("");
}

/**
 * Capítulo em Markdown (com tabelas, listas de tarefa e tachado). HTML cru não é
 * interpretado: o texto vem do banco e é desenhado só como Markdown.
 */
export function Markdown({ source }: { source: string }) {
  const ids = headingIds();
  const heading =
    (Tag: "h2" | "h3", className: string) =>
    ({ children }: { children?: ReactNode }) => {
      const id = ids(plainText(textOf(children)));
      return (
        <Tag id={id} className={`group scroll-mt-24 ${className}`}>
          {children}
          <a
            href={`#${id}`}
            aria-label="Link para esta seção"
            className="ml-2 text-pergaminho/20 opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
          >
            #
          </a>
        </Tag>
      );
    };

  const components: Components = {
    h1: ({ children }) => <h2 className="mt-10 font-display text-3xl">{children}</h2>,
    h2: heading("h2", "mt-10 font-display text-2xl text-arcano-300"),
    h3: heading("h3", "mt-8 font-display text-xl"),
    h4: ({ children }) => <h4 className="mt-6 font-semibold">{children}</h4>,
    p: ({ children }) => <p className="mt-4 leading-relaxed text-pergaminho/85">{children}</p>,
    a: ({ href, children }) => {
      const external = href?.startsWith("http");
      return (
        <a
          href={href}
          className="text-arcano-300 underline decoration-arcano-300/40 underline-offset-2 hover:text-pergaminho"
          {...(external ? { target: "_blank", rel: "noreferrer noopener" } : {})}
        >
          {children}
        </a>
      );
    },
    ul: ({ children }) => (
      <ul className="mt-4 list-disc space-y-1 pl-6 text-pergaminho/85">{children}</ul>
    ),
    ol: ({ children }) => (
      <ol className="mt-4 list-decimal space-y-1 pl-6 text-pergaminho/85">{children}</ol>
    ),
    blockquote: ({ children }) => (
      <blockquote className="mt-4 rounded-r-xl border-l-4 border-ouro-400/60 bg-ouro-400/5 px-4 py-1 text-pergaminho/80">
        {children}
      </blockquote>
    ),
    hr: () => <hr className="my-8 border-pergaminho/10" />,
    code: ({ children, className }) =>
      className ? (
        <code className={className}>{children}</code>
      ) : (
        <code className="rounded bg-pergaminho/10 px-1.5 py-0.5 text-[0.9em]">{children}</code>
      ),
    pre: ({ children }) => (
      <pre className="mt-4 overflow-x-auto rounded-xl border border-pergaminho/10 bg-breu-950 p-4 text-sm">
        {children}
      </pre>
    ),
    table: ({ children }) => (
      <div className="mt-4 overflow-x-auto rounded-xl border border-pergaminho/10">
        <table className="w-full border-collapse text-sm">{children}</table>
      </div>
    ),
    thead: ({ children }) => <thead className="bg-pergaminho/5 text-left">{children}</thead>,
    th: ({ children }) => <th className="border-b border-pergaminho/10 px-3 py-2">{children}</th>,
    td: ({ children }) => <td className="border-b border-pergaminho/5 px-3 py-2">{children}</td>,
    img: ({ alt }) => <span className="text-pergaminho/50">[imagem: {alt}]</span>,
  };

  return (
    <div className="max-w-none">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components} skipHtml>
        {source}
      </ReactMarkdown>
    </div>
  );
}
