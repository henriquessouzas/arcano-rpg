import { OpeningBook, type Chapter } from "@/features/home/OpeningBook";

const chapters: readonly Chapter[] = [
  {
    href: "/criar-personagem",
    title: "Criar personagem",
    hint: "Passo a passo guiado pelas regras da mesa, com a aparência desenhada na hora.",
  },
  {
    href: "/campanhas",
    title: "Campanhas",
    hint: "Mesa, conversa, fichas para revisar e a sala onde o grupo se encontra.",
  },
  {
    href: "/biblioteca",
    title: "Biblioteca",
    hint: "Os livros da campanha, lidos e escritos no próprio site.",
  },
  {
    href: "/tecnicas",
    title: "Técnicas",
    hint: "Monte habilidades com custo e efeitos calculados pelo motor de regras.",
  },
];

const notes = [
  {
    title: "Fichas que se conferem",
    text: "Pontos, limites e afinidades são checados enquanto o jogador cria, antes de chegar ao mestre.",
  },
  {
    title: "Cada um vê o que deve",
    text: "Mestre, jogador e observador têm papéis diferentes, e quem guarda isso é o banco.",
  },
  {
    title: "As regras são da mesa",
    text: "Atributos, energias e fórmulas vêm de um conjunto de regras editável, não do código.",
  },
];

export default function Home() {
  return (
    <div>
      <header className="max-w-2xl pt-6 sm:pt-12">
        <h1 className="font-display text-4xl leading-[1.05] tracking-tight sm:text-6xl">
          Um livro aberto para a sua mesa.
        </h1>
        <p className="mt-5 max-w-lg text-lg text-pergaminho/70">
          Personagens, campanhas e regras no mesmo lugar, do rascunho à ficha aprovada pelo mestre.
        </p>
      </header>

      <section className="mt-14 sm:mt-20">
        <OpeningBook chapters={chapters} />
      </section>

      <div data-reveal className="rule mt-20 sm:mt-28" aria-hidden>
        ◆
      </div>

      <section className="mt-10 grid gap-10 sm:grid-cols-3 sm:gap-8">
        {notes.map((n, i) => (
          <article
            key={n.title}
            data-reveal
            style={{ "--reveal-delay": `${i * 80}ms` } as React.CSSProperties}
          >
            <h2 className="font-display text-lg">{n.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-pergaminho/60">{n.text}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
